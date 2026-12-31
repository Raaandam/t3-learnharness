import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { microphone } from "./microphone.mjs";
import { recordWindows } from "../../components/windows-microphone.ts";

async function fixture(t) {
  const dir = mkdtempSync(path.join(tmpdir(), "lh-voice-"));
  const workers = [];
  const spawn = () => {
    const child = new EventEmitter();
    child.send = command => child.emit("command", command);
    child.kill = () => { child.killed = true; child.emit("exit"); };
    workers.push(child);
    child.on("command", command => {
      child.first ??= command;
      child.command = command;
      if (command === "stop") child.emit("message", "done");
      else {
        if (command === "ask" && !state.accept) return child.emit("message", "denied");
        if (command === "ask") child.emit("message", "allowed");
        child.emit("message", "ready");
        child.emit("message", Buffer.from([1]));
        setImmediate(() => child.emit("message", Buffer.from([0, 0, 128])));
      }
    });
    return child;
  };
  const state = { accept: true, workers, restart() { state.handle = microphone(dir, spawn); } };
  state.restart();
  const server = http.createServer((req, res) => state.handle(req, res, "test", {}));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const realFetch = globalThis.fetch;
  globalThis.fetch = (url, options) => realFetch("http://127.0.0.1:" + server.address().port + url, options);
  t.after(() => {
    globalThis.fetch = realFetch;
    server.closeAllConnections();
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  return state;
}

test("Windows card requests permission once, streams signed PCM, stops, remembers and revokes", async t => {
  const state = await fixture(t);
  for (const expected of ["ask", "start"]) {
    const audio = [];
    let stop, finished = false;
    const session = {
      connect() {},
      push(frame) { audio.push(...frame); if (audio.length === 2) stop(); },
      finish() { finished = true; },
    };
    await recordWindows(session, AbortSignal.timeout(5000), callback => { stop = callback; }, () => {});
    assert.equal(state.workers.length, expected === "ask" ? 1 : 2);
    assert.equal(state.workers.at(-1).first, expected);
    assert.ok(finished);
    assert.deepEqual(audio, [1, -32768]);
    assert.equal(state.workers.at(-1).killed, true);
    state.restart();
  }
  assert.deepEqual(await (await fetch("/")).json(), { allowed: true });
  await fetch("/", { method: "DELETE" });
  assert.deepEqual(await (await fetch("/")).json(), { allowed: false });
  state.accept = false;
  await assert.rejects(recordWindows({}, AbortSignal.timeout(5000), () => {}, () => {}), /declined/);
  assert.equal(state.workers.at(-1).command, "ask");
  assert.deepEqual(await (await fetch("/")).json(), { allowed: false });
});

test("Windows card rejects a second recorder and a mismatched stop, then closes on disconnect", async t => {
  const state = await fixture(t);
  const signal = new AbortController();
  const headers = { "x-lh-recording": crypto.randomUUID() };
  const response = await fetch("/", { method: "POST", headers, signal: signal.signal });
  assert.equal(response.status, 200);
  assert.equal((await fetch("/", { method: "POST", headers })).status, 409);
  assert.equal((await fetch("/", { method: "PUT", headers: { "x-lh-recording": crypto.randomUUID() } })).status, 404);
  const exited = once(state.workers[0], "exit", { signal: AbortSignal.timeout(3000) });
  signal.abort();
  await exited;
  assert.ok(state.workers[0].killed);
});
