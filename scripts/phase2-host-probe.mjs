// Offline Phase 2 test only. No installed T3 settings or provider sessions.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import puppeteer from "puppeteer-core";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const revision = "ebfba7879195ab4d3e75bec0995c851ce61c3e08";
const [repo, chrome, deps] = process.argv.slice(2);
assert(repo && chrome && deps, "Expected T3 source clone, headless Chrome executable, Effect node_modules");
const source = (path) => execFileSync("git", ["-C", repo, "show", revision + ":" + path], { encoding: "utf8" });
const shared = "@t3tools/shared/mcpApp";
const hostBundle = await build({
  stdin: {
    contents: source("packages/client-runtime/src/mcpApps/host.ts") + '\nexport * from "@t3tools/shared/mcpApp";',
    loader: "ts", resolveDir: process.cwd(),
  },
  plugins: [{
    name: "read-pinned-t3",
    setup(builder) {
      builder.onResolve({ filter: /^@t3tools\/shared\/mcpApp$/ }, () => ({ path: shared, namespace: "pinned" }));
      builder.onLoad({ filter: /.*/, namespace: "pinned" }, () => ({
        contents: source("packages/shared/src/mcpApp.ts"), loader: "ts", resolveDir: process.cwd(),
      }));
    },
  }],
  nodePaths: [resolve(deps)], bundle: true, write: false, format: "esm", platform: "node",
});
const t3 = await import("data:text/javascript;base64," + Buffer.from(hostBundle.outputFiles[0].contents).toString("base64"));
const adapter = (name) => source("apps/server/src/orchestration-v2/Adapters/" + name + "Adapter.ts");
// Static checks are separate from live provider probes and the common frame test.
for (const name of ["Codex", "Claude"]) {
  assert.match(adapter(name), /snapshotMcpApp\(/);
  assert.match(adapter(name), /\bmcpApps:/);
}
assert.match(adapter("Antigravity"), /makeAcpAdapter\(/);
for (const ts of [adapter("Antigravity"), source("packages/provider-acp/src/server/adapter.ts")]) {
  assert.doesNotMatch(ts, /\bmcpApps\b|snapshotMcpApp\(/);
}
assert.match(source("apps/web/src/components/chat/McpAppFrame.tsx"), /sandbox="allow-scripts allow-forms"/);
console.log("Source checks passed. App capture present on Codex and Claude, absent on agy.");

if (process.argv.includes("--lesson")) {
  const checks = await import("../integrations/t3/check.mjs");
  const shot = process.argv.find(a => a.startsWith("--screenshot="))?.slice(13);
  const only = process.argv.find(a => a.startsWith("--only="))?.slice(7).split(",");
  await Promise.all(Object.entries(checks).filter(([name]) => /^check[A-Z]/.test(name) && (!only || only.includes(name)))
    .map(([, check]) => check(t3, chrome, shot)));
}

const uri = "ui://fixture/question";
if (!process.argv.includes("--lesson")) await checkFixture();
async function checkFixture() {
const client = new Client({ name: "fixture-client", version: "1" });
try {
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [fileURLToPath(new URL("phase2-mcp.mjs", import.meta.url))],
    cwd: fileURLToPath(new URL("../.phase2-tools/dist", import.meta.url)),
  }));
  const { tools } = await client.listTools();
  assert.equal(t3.mcpAppToolResourceUri(tools.find(t => t.name === "fixture_open")._meta), uri);
  const submit = tools.find(t => t.name === "fixture_submit");
  assert(t3.mcpAppToolCallableByApp(submit._meta));
  assert.deepEqual(submit._meta.ui.visibility, ["app"]);
  const launch = await client.callTool({ name: "fixture_open", arguments: {} });
  assert(!launch.isError);
  const [resource] = (await client.readResource({ uri })).contents;
  assert.equal(resource.mimeType, t3.MCP_APP_MIME_TYPE);
  assert(Buffer.byteLength(resource.text) <= t3.MCP_APP_MAX_HTML_BYTES);
  console.log("MCP App HTML bytes", Buffer.byteLength(resource.text));
  const check = args => client.callTool({ name: "fixture_submit", arguments: args });
  for (const args of [
    { value: "two", confidence: 70, correct: true }, { value: "bad", confidence: 50 },
    { value: null, confidence: 50 }, { value: "four" }, { value: "four", confidence: 110 },
  ]) assert.equal((await check(args)).isError, true, JSON.stringify(args));
  assert.deepEqual((await check({ value: "two", confidence: 0 })).structuredContent,
    { correct: false, dontKnow: false, confidence: 0 });
  assert.deepEqual((await check({ value: null })).structuredContent, { correct: false, dontKnow: true });
  console.log("Stdio discovery, metadata, grading and input checks passed.");
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
  try {
    await exerciseCard(await browser.newPage(), resource.text, launch, client);
  } finally {
    await browser.close();
  }
} finally {
  await client.close();
}

}

async function exerciseCard(page, html, launch, client) {
  const errors = [], replies = [], received = [], submissions = [], sizes = [];
  let mode = "inline", permitted = false;
  const host = t3.makeMcpAppHost({
    app: { attachmentId: "fixture", server: "learnharness", tool: "fixture_open", resourceUri: uri },
    hostVersion: "offline",
    post(message) {
      replies.push(message);
      page.evaluate(m => document.querySelector("iframe").contentWindow.postMessage(m, "*"), message)
        .catch(err => errors.push(err.message));
    },
    hostContext: () => ({ theme: "light", displayMode: mode, availableDisplayModes: ["inline", "fullscreen"] }),
    readResource: params => client.readResource(params),
    callTool: params => {
      if (!permitted) return Promise.reject(new Error("Fixture approval declined"));
      assert.equal(params.name, "fixture_submit");
      submissions.push(params.arguments);
      return client.callTool(params);
    },
    onSizeChanged: size => sizes.push(size),
    requestDisplayMode: async next => (mode = next),
  });
  host.setToolCall({ arguments: {}, result: launch });
  page.on("pageerror", err => { errors.push(err.message); console.error(err.message.slice(0, 250)); });
  await page.setRequestInterception(true);
  page.on("request", req => req.abort());
  await page.exposeFunction("relay", msg => {
    received.push(msg);
    host.receive(msg);
  });
  await page.evaluate(doc => {
    const frame = document.createElement("iframe");
    frame.sandbox = "allow-scripts allow-forms";
    frame.width = 720;
    frame.height = 640;
    window.addEventListener("message", event => {
      if (event.source === frame.contentWindow && event.data?.jsonrpc === "2.0") window.relay(event.data);
    });
    frame.srcdoc = doc;
    document.body.append(frame);
  }, t3.injectMcpAppCsp(html));
  const frame = await (await page.$("iframe")).contentFrame();
  await frame.waitForSelector("button[data-kbdrow]", { timeout: 8000 });
  assert.equal(replies.find(m => m.id === 0)?.result.protocolVersion, t3.MCP_APP_PROTOCOL_VERSION);
  assert(replies.some(m => m.method === "ui/notifications/tool-result"));
  host.receive({ jsonrpc: "2.0", id: "fullscreen", method: "ui/request-display-mode", params: { mode: "fullscreen" } });
  host.receive({ jsonrpc: "2.0", id: "large", method: "tools/call",
    params: { name: "fixture_submit", arguments: { text: "x".repeat(256 * 1024) } } });
  await frame.click("button[data-kbdrow]::-p-text(quadruples)");
  await frame.waitForSelector('input[type="range"]:enabled', { timeout: 5000 });
  await frame.evaluate(() => {
    const el = document.querySelector('input[type="range"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, "70");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await frame.focus('[data-testid="thinking-field"] :is(textarea,[contenteditable="true"])');
  await page.keyboard.type("Two rows");
  assert.equal(submissions.length, 0);
  assert.equal(replies.find(m => m.id === "fullscreen").result.mode, "fullscreen");
  assert.match(replies.find(m => m.id === "large").error.message, /too large/);
  const submit = () => frame.click('button[type="submit"]');
  await submit();
  await frame.waitForFunction(() => document.querySelector("#status").textContent.includes("retry"));
  assert.equal(submissions.length, 0);
  assert.match(replies.find(m => m.id === 1).error.message, /declined/);
  permitted = true;
  await submit();
  await frame.waitForFunction(() => document.querySelector("#status").textContent.startsWith("Correct."));
  assert(await frame.$eval("#root", el => el.inert));
  await submit();
  assert(sizes.some(s => s.height > 0));
  await host.teardown();
  const end = replies.at(-1);
  assert.equal(end.method, "ui/resource-teardown");
  assert(received.some(m => m.id === end.id && m.result));
  assert.deepEqual(submissions, [{ value: "four", confidence: 70, thinking: "Two rows" }]);
  host.receive({ jsonrpc: "2.0", id: "closed", method: "ping", params: {} });
  assert(!replies.some(m => m.id === "closed"));
  assert.deepEqual(errors, []);
  console.log("Frame startup, resize, answer, denial, retry, grade, duplicate guard and teardown passed.");
}
