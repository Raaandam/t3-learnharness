import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { PATHS } from "../../config.ts";
import { chatStore } from "../../src/store/chats.ts";
import { writeFileAtomicSync } from "../../src/store/atomic-write.ts";
import { newUserMessage } from "../../src/core/native-messages.ts";
import { requireState, revision, view } from "./domain.mjs";
import { workQueue } from "./queue.mjs";

export function lessonStore() {
  mkdirSync(PATHS.data, { recursive: true });
  const db = new DatabaseSync(join(PATHS.data, "t3-v1.sqlite"));
  db.exec(`PRAGMA busy_timeout=4000;
    CREATE TABLE IF NOT EXISTS bindings (lesson TEXT PRIMARY KEY, owner TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS receipts (lesson TEXT, request TEXT, digest TEXT, result TEXT,
      PRIMARY KEY(lesson, request));`);
  const owner = randomUUID();
  let queue = Promise.resolve();
  function transaction(run) {
    const task = queue.then(async () => {
      db.exec("BEGIN IMMEDIATE");
      try {
        const result = await run();
        db.exec("COMMIT");
        return result;
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
    });
    queue = task.catch(() => {});
    return task;
  }
  function read(lesson) {
    const r = chatStore.getChat(lesson);
    requireState(r && r.id === lesson, "No such lesson in the isolated T3 profile.");
    return r;
  }
  function bound(lesson) {
    const row = db.prepare("SELECT owner FROM bindings WHERE lesson = ?").get(lesson);
    requireState(row?.owner === owner, "The lesson is not active here. Ask T3 to resume it explicitly.");
    return read(lesson);
  }
  function bind(lesson) {
    db.prepare("INSERT OR REPLACE INTO bindings VALUES (?, ?)").run(lesson, owner);
  }
  return {
    queue: workQueue(db, transaction, read),
    exclusive: transaction,
    list: () => chatStore.listChats().map(({ id, title, updatedAt, kind }) => ({ id, title, updatedAt, kind })),
    read: bound,
    open: ({ topic, lesson, mode }) => transaction(() => {
      requireState(!!topic !== !!lesson, "Supply either a new topic or a saved lesson ID.");
      const r = lesson ? read(lesson) : chatStore.createChat(topic, mode === "practice" ? "practice" : undefined);
      if (!lesson) {
        r.messages.push(newUserMessage(topic));
        chatStore.saveMessages(r.id, r.messages, { nativeSettlement: true });
      }
      bind(r.id);
      return r;
    }),
    close: lesson => transaction(() => {
      bound(lesson);
      db.prepare("DELETE FROM bindings WHERE lesson = ?").run(lesson);
    }),
    change: (request, apply) => transaction(async () => {
      const { lesson, expected, key } = request;
      const r = bound(lesson);
      const digest = createHash("sha256").update(JSON.stringify(request)).digest("hex");
      const prior = db.prepare("SELECT digest, result FROM receipts WHERE lesson=? AND request=?").get(lesson, key);
      if (prior) {
        requireState(prior.digest === digest, "This request ID belongs to a different action.");
        return { ...JSON.parse(prior.result), repeated: true };
      }
      requireState(revision(r) === expected, "Stale lesson. Read the current revision before continuing.");
      await apply(r);
      const result = view(r);
      requireState(result.revision > expected, "No new lesson event.");
      requireState(Buffer.byteLength(JSON.stringify(result)) < 100000, "The card is too large. Shorten this turn.");
      r.updatedAt = new Date().toISOString();
      db.prepare("INSERT INTO receipts VALUES (?, ?, ?, ?)").run(lesson, key, digest, JSON.stringify(result));
      // A single rename publishes the native messages, plan and side threads together.
      // If the process exits before SQLite commits, the new revision prevents replay.
      writeFileAtomicSync(join(PATHS.chats, lesson + ".json"), JSON.stringify(r, null, "\t"), { allowInPlaceFallback: false });
      return result;
    }),
  };
}
