// Offline Phase 2 test only. No installed T3 settings or provider sessions.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";
import puppeteer from "puppeteer-core";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { z } from "zod";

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

const card = await build({
  stdin: {
    contents: `
      import { createRoot } from "react-dom/client";
      import { QuestionDock } from "./components/question-dock";
      const input = {
        question: "A square's side doubles. What happens to the area?",
        nodeId: "synthetic", type: "check",
        options: [{label:"It doubles",value:"two"}, {label:"It quadruples",value:"four"}],
        correctAnswer: "four", explanation: "Two rows of two."
      };
      createRoot(document.getElementById("root")).render(
        <QuestionDock toolName="quiz" toolCallId="fixture" input={input} expanded
          onExpand={() => {}} onSubmit={answer => parent.postMessage({
            jsonrpc:"2.0", id:"answer", method:"tools/call", params:{
              name:"fixture_submit", arguments: {value:answer.answers[0].value, confidence:answer.confidence,
              thinking:answer.thinking, correct:answer.correct}
            }
          }, "*")} />
      );
    `, loader: "tsx", resolveDir: process.cwd(),
  },
  define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
  minify: true, platform: "browser", bundle: true, write: false, jsx: "automatic",
  // The core barrel also exports a Node-only coverage writer. It must tree-shake away.
  plugins: [{
    name: "omit-unused-builtins",
    setup(builder) {
      builder.onResolve({ filter: /^node:crypto$/ }, ({ path }) => ({ path, external: true, sideEffects: false }));
    },
  }], logLimit: 5,
});
assert(!card.outputFiles[0].text.includes("node:crypto"), "Node-only coverage code reached the card");
const script = card.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const raw = '<!doctype html><div id="root"></div><script>' + script + '</script>';
console.log("Unstyled QuestionDock HTML bytes", Buffer.byteLength(raw), "limit", t3.MCP_APP_MAX_HTML_BYTES);
// Compress only the locally built, immutable fixture. Never interpret tool input as code.
const payload = gzipSync(script, {level:9}).toString("base64");
const html = `<!doctype html><div id="root"></div><script>
  (async () => {
    const bytes = Uint8Array.from(atob("${payload}"), c => c.charCodeAt(0));
    const body = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    const bundle = document.createElement("script");
    bundle.textContent = await new Response(body).text();
    document.head.appendChild(bundle);
  })()
</script>`;
console.log("Packed fixture HTML bytes", Buffer.byteLength(html));
assert(Buffer.byteLength(html) <= t3.MCP_APP_MAX_HTML_BYTES);

const uri = "ui://fixture/question";
const submissions = [];
const server = new McpServer({ name: "fixture", version: "1" });
server.registerTool("fixture_open", { _meta: { ui: { resourceUri: uri } } },
  () => ({ content: [{ type: "text", text: "Synthetic question" }] }));
server.registerResource("question", uri, { mimeType: t3.MCP_APP_MIME_TYPE },
  () => ({ contents: [{ uri, mimeType: t3.MCP_APP_MIME_TYPE, text: html }] }));
server.registerTool("fixture_submit", {
  inputSchema: { value: z.string(), confidence: z.number(), thinking: z.string(), correct: z.boolean() },
  _meta: { ui: { visibility: ["app"] } }, annotations: { readOnlyHint: false },
}, (answer) => {
  submissions.push(answer);
  return { content: [{ type: "text", text: "Received" }] };
});
const client = new Client({ name: "fixture-client", version: "1" });
const [a,b] = InMemoryTransport.createLinkedPair();
await server.connect(a);
await client.connect(b);
const {tools} = await client.listTools();
assert.equal(t3.mcpAppToolResourceUri(tools.find(t => t.name === "fixture_open")._meta), uri);
assert(t3.mcpAppToolCallableByApp(tools.find(t => t.name === "fixture_submit")._meta));
const launch = await client.callTool({ name: "fixture_open", arguments: {} });
let mode = "inline", permitted = false;
const replies = [];
const host = t3.makeMcpAppHost({
  app: { attachmentId: "fixture", server: "fixture", tool: "fixture_open", resourceUri: uri },
  hostVersion: "offline", post: message => replies.push(message),
  hostContext: () => ({ theme: "light", displayMode: mode, availableDisplayModes: ["inline", "fullscreen"] }),
  readResource: params => client.readResource(params),
  callTool: params => {
    if (!permitted) return Promise.reject(new Error("Fixture approval declined"));
    assert.equal(params.name, "fixture_submit");
    return client.callTool(params);
  },
  requestDisplayMode: async next => (mode = next),
});
function request(id, method, params) {
  host.receive({jsonrpc:"2.0", id, method, params});
}
async function reply(id) {
  for (let i = 0; i < 100; i++) {
    const match = replies.find(m => m.id === id);
    if (match) return match;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  throw new Error("Missing reply " + id);
}
host.setToolCall({arguments:{}, result:launch});
request(1, "ui/initialize", {appCapabilities:{availableDisplayModes:["inline","fullscreen"]}});
assert.equal((await reply(1)).result.protocolVersion, t3.MCP_APP_PROTOCOL_VERSION);
host.receive({jsonrpc:"2.0", method:"ui/notifications/initialized"});
assert(replies.some(m => m.method === "ui/notifications/tool-result"));
request(2, "resources/read", {uri});
const resource = (await reply(2)).result.contents[0];
assert.equal(resource.text, html);
request(3, "ui/request-display-mode", {mode:"fullscreen"});
assert.equal((await reply(3)).result.mode, "fullscreen");
request(4, "tools/call", {name:"fixture_submit", arguments:{}});
assert.match((await reply(4)).error.message, /declined/);
request(5, "tools/call", {name:"fixture_submit", arguments:{text:"x".repeat(256*1024)}});
assert.match((await reply(5)).error.message, /too large/);
assert.equal(submissions.length, 0);
permitted = true;

// The outer test page supplies only the frame and message relay. No actual T3 session.
const browser = await puppeteer.launch({executablePath: chrome, headless: true});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", err => { errors.push(err.message); console.error(err.message.slice(0,250)); });
  await page.setRequestInterception(true);
  page.on("request", req => req.abort());
  await page.exposeFunction("relay", msg => host.receive(msg));
  await page.evaluate(doc => {
    const frame = document.createElement("iframe");
    frame.sandbox = "allow-scripts allow-forms";
    frame.width = 720;
    frame.height = 640;
    window.addEventListener("message", event => {
      if (event.source === frame.contentWindow && event.data?.id === "answer") window.relay(event.data);
    });
    frame.srcdoc = doc;
    document.body.append(frame);
  }, t3.injectMcpAppCsp(resource.text));
  const frame = await (await page.$("iframe")).contentFrame();
  await frame.waitForSelector("button[data-kbdrow]", {timeout: 8000});
  await frame.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll("button[data-kbdrow]"));
    buttons.find(el => el.textContent.includes("quadruples")).click();
  });
  await frame.waitForSelector('input[type="range"]:enabled', {timeout: 5000});
  await frame.evaluate(() => {
    const el = document.querySelector('input[type="range"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el, "70");
    el.dispatchEvent(new Event("input", {bubbles:true}));
  });
  await frame.focus('[data-testid="thinking-field"] :is(textarea,[contenteditable="true"])');
  await page.keyboard.type("Two rows");
  assert.equal(submissions.length, 0);
  await frame.evaluate(() => document.querySelector("form").requestSubmit());
  assert.equal((await reply("answer")).result.content[0].text, "Received");
  assert.deepEqual(submissions, [{value:"four", confidence:70, thinking:"Two rows", correct:true}]);
  assert.deepEqual(errors, []);
  console.log("Original question and grading, sandbox, host relay and in-memory MCP passed", submissions);
  const teardown = host.teardown();
  const end = replies.at(-1);
  assert.equal(end.method, "ui/resource-teardown");
  host.receive({jsonrpc:"2.0", id:end.id, result:{}});
  await teardown;
  request(6, "ping", {});
  assert(!replies.some(m => m.id === 6));
} finally {
  await browser.close();
  await client.close();
  await server.close();
}
