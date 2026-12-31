import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { questionDrafts } from "./drafts.mjs";
import { loadLessonDraft, restoreLessonDraft, saveLessonDraft } from "../../components/lesson-draft.ts";

test("restore text, choices and confidence only for the pending lesson and question", async t => {
  const dir = mkdtempSync(path.join(tmpdir(), "lh-draft-"));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const file = path.join(dir, "t3-drafts.json");
  const question = { key: "q", input: { options: ["A", "B"] } };
  const calls = new Map([["chat_a", question], ["chat_b", question]]);
  const open = () => questionDrafts(file, id => calls.get(id), 6);
  const store = open();
  const draft = { readingThinking: "while reading", form: {
    text: "answer", thinking: "dictated", other: "custom", confidenceIndex: 3,
    selection: { selected: new Set([1]), otherSelected: false, dontKnow: false },
  } };
  const writes = [];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    assert.equal(options.keepalive, true);
    writes.push(JSON.parse(options.body));
    return Response.json({});
  });
  saveLessonDraft("chat_a", "q", { ...draft, clipboard: "private", recording: "private" });
  const entry = writes[0];
  assert.equal(store.save({ ...entry, clipboard: "private", recording: "private" }), true);
  assert.ok(!readFileSync(file, "utf8").includes("private"));
  assert.equal(store.save({ ...entry, edited: entry.edited - 1, readingThinking: "older" }), true);
  assert.equal(store.save({ ...entry, question: "other" }), false);
  assert.equal(store.save({ ...entry, form: { ...entry.form, confidenceIndex: 10 } }), false);
  assert.equal(store.read("chat_b"), undefined);
  loadLessonDraft(open().read("chat_a"));
  assert.deepEqual(restoreLessonDraft("chat_a", "q"), draft);
  assert.equal(restoreLessonDraft("chat_b", "q"), undefined);
  assert.equal(restoreLessonDraft("chat_a", "next"), undefined);
  calls.delete("chat_a");
  assert.equal(store.read("chat_a"), undefined);
  assert.equal(store.save(entry), false);
  assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), {});
});
