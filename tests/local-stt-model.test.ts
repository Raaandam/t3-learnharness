import { sharedModelLookup } from "../src/server/local-stt/unified.ts";
import { localModelRequest, transcribeParakeet } from "../src/server/local-stt/http.ts";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { createLocalSttModel, type LocalSttModelSpec, PARAKEET_V3 } from "../src/server/local-stt/model.ts";

const text = "abc";
const spec: LocalSttModelSpec = { id: "fixture", label: "Fixture", repo: "repo/model", revision: "revision", files: [
	{ name: "tokens.txt", size: text.length, sha256: createHash("sha256").update(text).digest("hex") },
] };

function fixture(t: TestContext, fetchImpl: typeof fetch, stallMs?: number) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "lh-local-stt-"));
	t.after(() => fs.rmSync(root, { recursive: true, force: true }));
	const dir = path.join(root, "model");
	return { dir, model: createLocalSttModel({ spec, dir, fetchImpl, stallMs }) };
}

test("explicit download verifies and atomically publishes model; status alone does not fetch", async (t) => {
	let finish!: (response: Response) => void;
	let calls = 0;
	const { model, dir } = fixture(t, async (url) => {
		assert.equal(url, "https://huggingface.co/repo/model/resolve/revision/tokens.txt");
		calls++;
		return new Promise<Response>((resolve) => { finish = resolve; });
	});
	assert.equal(model.status().state, "missing");
	assert.equal(calls, 0);
	const download = model.download();
	assert.equal(model.download(), download);
	assert.equal(model.status().state, "downloading");
	assert.equal(model.directory(), null);
	assert.ok(!fs.existsSync(dir));
	finish(new Response(text));
	await download;
	assert.equal(model.status().state, "ready");
	assert.equal(fs.readFileSync(path.join(dir, "tokens.txt"), "utf8"), text);
	assert.ok(!fs.existsSync(`${dir}.partial`));
	await model.remove();
	assert.equal(model.status().state, "missing");
});

test("rejects wrong hash, short and oversized downloads and cleans up partial files", async (t) => {
	for (const body of ["bad", "ab", "abcd"]) {
		const { model, dir } = fixture(t, async () => new Response(body));
		await assert.rejects(model.download(), /checksum mismatch|larger than expected|ended early/);
		assert.equal(model.status().state, "missing");
		assert.equal(model.directory(), null);
		assert.ok(!fs.existsSync(dir));
		assert.ok(!fs.existsSync(`${dir}.partial`));
	}
});

test("removal aborts the fetch and waits for cancellation cleanup", async (t) => {
	const { model, dir } = fixture(t, async (_url, init) => new Promise<Response>((_resolve, reject) => {
		init?.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true });
	}));
	const download = model.download();
	const check = assert.rejects(download, /Download cancelled/);
	await model.remove();
	await check;
	assert.deepEqual(model.status(), { state: "missing", totalBytes: text.length });
	assert.ok(!fs.existsSync(`${dir}.partial`));
});

test("stalled download reports a usable error without publishing a model", async (t) => {
	const { model, dir } = fixture(t, async (_url, init) => new Promise<Response>((_resolve, reject) => {
		init?.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true });
	}), 10);
	const hold = setTimeout(() => {}, 1_000);
	try {
		await assert.rejects(model.download(), /stalled/);
		assert.deepEqual(model.status(), { state: "missing", totalBytes: text.length, error: "Model download stalled" });
		assert.ok(!fs.existsSync(`${dir}.partial`));
	} finally { clearTimeout(hold); }
});

test("pinned real model has fixed four artifacts", () => {
	assert.match(PARAKEET_V3.revision, /^[0-9a-f]{40}$/);
	assert.deepEqual(PARAKEET_V3.files.map((file) => file.name), ["tokens.txt", "decoder.int8.onnx", "joiner.int8.onnx", "encoder.int8.onnx"]);
	for (const file of PARAKEET_V3.files) assert.match(file.sha256, /^[0-9a-f]{64}$/);
});

test("Unified verifies T3 read-only, falls back to explicit download, and removes only managed files", async t => {
	let calls = 0;
	const { model, dir } = fixture(t, async () => { calls++; return new Response(text); });
	const shared = sharedModelLookup(path.dirname(dir), spec.files[0]!);
	const file = path.join(path.dirname(dir), spec.files[0]!.name);
	let loaded = "";
	const deps = { model, shared, transcriber: {
		async transcribe(target: string) { loaded = target; return "hello"; },
		async stop() {},
	} };
	const request = async (method: string) => (await (await localModelRequest(
		new Request("http://localhost/api/stt/local/model?engine=parakeet-unified", { method }), deps,
	)).json()).model;
	assert.equal((await request("GET")).state, "missing");
	fs.writeFileSync(file, text);
	for (const method of ["GET", "POST", "DELETE"]) assert.equal((await request(method)).shared, true);
	assert.equal(calls, 0);
	assert.equal(fs.readFileSync(file, "utf8"), text);
	const run = () => transcribeParakeet(new Uint8Array(2), new AbortController().signal, deps);
	await run();
	assert.equal(loaded, file);
	fs.writeFileSync(file, "bad");
	fs.utimesSync(file, 1, 1);
	assert.equal((await request("GET")).state, "missing");
	await assert.rejects(run(), /not downloaded/);
	assert.equal(calls, 0);
	await request("POST");
	await model.download();
	assert.equal(calls, 1);
	await run();
	assert.equal(loaded, path.join(dir, spec.files[0]!.name));
	await request("DELETE");
	assert.equal(fs.existsSync(dir), false);
	assert.equal(fs.readFileSync(file, "utf8"), "bad");
});
