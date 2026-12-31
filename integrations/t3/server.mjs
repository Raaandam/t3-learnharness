// The MCP server T3 starts for each session. It connects the T3 agent and the lesson card to
// host.mjs, which runs the original LearnHarness code.
import http from "node:http";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { isHost, runsElsewhere, startHost } from "./start.mjs";

const here = file => fileURLToPath(new URL(file, import.meta.url));
const dataDir = process.env.LH_T3_DATA_DIR ?? here("./data/app");
// The card declares this address before it opens, so the port can't be picked at run time.
const port = Number(process.env.LH_T3_PORT ?? 47930);
const origin = "http://127.0.0.1:" + port;
// T3 can restart a thread's session. The thread's ID keeps its lessons with it.
const client = process.env.T3CODE_THREAD_ID || randomUUID();
const uri = "ui://learnharness/app";
const mimeType = "text/html;profile=mcp-app";

const server = new McpServer({ name: "learnharness", version: "0.3.0" }, { instructions:
  "LearnHarness is a tutor that runs inside T3 Code. When the user wants to learn, practise or continue a lesson with it, call lesson_open once, then lesson_next, and follow what it returns." });
const agentName = () => server.server.getClientVersion()?.name ?? "unknown";
// T3 shows cards for Codex and Claude Code. Other agents open the same app in T3's browser panel.
const showsCards = () => /codex|claude/i.test(agentName());
const openPanel = link => "Open " + link + " with T3's preview_open tool. If you don't have that tool, give the learner the link. It works once.";
// Codex ends a tool call after about a minute. Claude Code allows 5 minutes without progress.
const waitMs = () => Number(process.env.LH_T3_WAIT_MS ?? (/claude/i.test(agentName()) ? 240_000 : 45_000));

function request(host, pathname, { body, signal } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(origin + pathname, { method: body ? "POST" : "GET", signal,
      headers: { "x-lh-t3": host.token, "x-lh-client": client, "x-lh-agent": encodeURIComponent(agentName()), "content-type": "application/json" } }, resolve);
    req.on("error", reject);
    req.end(body && JSON.stringify(body));
  });
}
async function textOf(res) {
  let text = "";
  for await (const chunk of res.setEncoding("utf8")) text += chunk;
  return text;
}
async function join() {
  const host = JSON.parse(await readFile(path.join(dataDir, "t3-host.json"), "utf8"));
  if (await runsElsewhere(host, port)) throw Object.assign(new Error("LearnHarness already runs on port " + host.port + ". Close the T3 threads that use it and wait a minute, or set LH_T3_PORT back to " + host.port + "."), { final: true });
  if (host.port !== port) throw new Error("No LearnHarness server runs on this port yet.");
  if (!await isHost(host)) throw new Error("Port " + port + " is used by another program, or by another or an earlier LearnHarness. In that case close its T3 threads, wait a minute and run npm run t3:setup.");
  const res = await request(host, "/__t3/session?name=" + encodeURIComponent(agentName()));
  if (res.statusCode !== 200) { res.destroy(); throw new Error("LearnHarness refused this session."); }
  // This stays open for the whole session. The server ends after the last one closes.
  res.on("error", () => {}).on("close", () => { session = undefined; }).resume();
  return host;
}
let session;
const connect = () => session ??= (async () => {
  try { return await join(); } catch (error) { if (error.final) throw error; } // otherwise it is not running yet
  await startHost(dataDir, port);
  for (const deadline = Date.now() + 60_000; ;) {
    await new Promise(resolve => setTimeout(resolve, 250));
    try { return await join(); } catch (error) {
      if (error.final) throw error;
      if (Date.now() > deadline) throw new Error("LearnHarness could not start. See " + path.join(dataDir, "t3-host.log") + ". " + error.message);
    }
  }
})().catch(error => { session = undefined; throw error; });

async function ask(call, input, signal) {
  const res = await request(await connect(), "/__t3/agent/" + call, { body: input, signal });
  const data = JSON.parse(await textOf(res));
  if (data.error) throw new Error(data.error);
  return data;
}
/** What the agent reads: the state first, then the text and pictures. */
function answer({ text, images = [], ...state }) {
  if (state.workers) state.next = "Start one fresh subagent per worker with your native subagent tool, on your own provider and model, so don't set another model. " +
    // A helper must not know the lesson. Codex would hand its whole conversation on.
    (/codex/i.test(agentName()) ? "Spawn it with fork_turns \"none\". " : /claude/i.test(agentName()) ? "Don't use a fork of yourself. " : "") +
    // Antigravity's ready-made subagent type "self" gets no MCP tools.
    (/antigravity/i.test(agentName()) ? "First define a subagent type once with define_subagent, with EnableMCPTools true and EnableWriteTools false, and use it for every worker. The type self can't call LearnHarness. " : "") +
    "Give it only the prompt, never anything about the lesson. If the tool needs a description, write \"LearnHarness helper\". Start them in the background if you can, then call lesson_next at once so the lesson goes on. Keep calling it after a worker is done, too. " +
    "If a worker hits a usage limit, is cancelled or can't start, report it with lesson_stop and don't try another provider.";
  return { content: [{ type: "text", text: [Object.keys(state).length ? JSON.stringify(state) : "", text].filter(Boolean).join("\n\n") }, ...images] };
}

const read = { annotations: { readOnlyHint: true, openWorldHint: false } };
const write = { annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false } };
function tool(name, description, shape, options, run) {
  server.registerTool(name, { description, inputSchema: z.strictObject(shape), ...options }, async (input, { signal }) => {
    try { return await run(input, signal); } catch (error) {
      return { content: [{ type: "text", text: error.message.slice(0, 3000) }], isError: true };
    }
  });
}

server.registerResource("lesson", uri, { mimeType }, async () => ({ contents: [{ uri, mimeType,
  text: await readFile(here("./card.html"), "utf8"), _meta: { ui: { csp: { frameDomains: [origin] }, permissions: { clipboardWrite: {} } } } }] }));
// T3 reads a large export from here when the learner saves it.
server.registerResource("file", new ResourceTemplate("learnharness://file/{id}", { list: undefined }), {}, async (uri, { id }) => {
  // Only an ID. Anything else, such as "..\\stop", could lead to another address of the server.
  if (!/^[\w-]+$/.test(id)) throw new Error("This is no saved file.");
  const res = await request(await connect(), "/__t3/file/" + id);
  const chunks = [];
  for await (const chunk of res) chunks.push(chunk);
  if (res.statusCode !== 200) throw new Error("This file is no longer available. Save it again.");
  return { contents: [{ uri: uri.href, mimeType: res.headers["content-type"], blob: Buffer.concat(chunks).toString("base64") }] };
});

tool("lesson_open", "Open LearnHarness in T3. Give a topic to start a new lesson, a lesson ID to resume one, or nothing for the home screen. " +
  "Call it once per conversation, then call lesson_next and keep following what it returns.",
  { topic: z.string().trim().min(1).max(4000).optional(), mode: z.enum(["teach", "practice"]).optional(), lesson: z.string().max(100).optional() },
  { ...write, _meta: { ui: { resourceUri: uri }, "ui/resourceUri": uri } }, async input => {
    const { path, title, lesson, panel } = await ask("open", input);
    const next = "LearnHarness is ready" + (title ? " at \"" + String(title).slice(0, 200) + "\"" : "") + (lesson ? ", lesson " + lesson : "") + ". " +
      (showsCards() ? "The learner uses it in the card." : openPanel(panel)) + " Now call lesson_next.";
    // Codex and Claude Code read only the structured part. The card reads card and path.
    return { content: [{ type: "text", text: next }], structuredContent: { next, card: randomUUID(), path } };
  });
tool("lesson_panel", "Show LearnHarness in T3's browser panel instead of the card, for example for voice input. Use it when the learner asks for the panel.",
  { lesson: z.string().max(100).optional() }, write, async input => answer({ text: openPanel((await ask("open", input)).panel) + " Now call lesson_next." }));
tool("lesson_next", "Wait for the next LearnHarness request and read it. A helper subagent passes its job. Set full to read everything again, " +
  "for example after your own context was shortened. If the request is incomplete, read the rest with lesson_read before you answer with lesson_reply.",
  { job: z.string().max(100).optional(), full: z.boolean().optional() }, write,
  async (input, signal) => answer(await ask("next", { ...input, wait: waitMs() }, signal)));
tool("lesson_reply", "Answer the current LearnHarness request, then wait for the next one. request is the ID you were given. text is your message. " +
  "calls are LearnHarness tool calls, each with the tool's name and an input that matches its schema.",
  { request: z.uuid(), text: z.string().max(200_000).optional(),
    calls: z.array(z.strictObject({ tool: z.string().max(200), input: z.record(z.string(), z.unknown()).default({}) })).max(50).optional() }, write,
  async (input, signal) => answer(await ask("reply", { ...input, wait: waitMs() }, signal)));
tool("lesson_read", "Continue a long LearnHarness request at the given offset.",
  { request: z.uuid(), offset: z.int().nonnegative() }, read, async (input, signal) => answer(await ask("read", input, signal)));
tool("lesson_stop", "Report a LearnHarness helper that could not finish.",
  { job: z.string().max(100), reason: z.enum(["error", "quota", "cancelled", "provider"]), detail: z.string().max(300).default("The helper did not finish.") }, write,
  async input => answer(await ask("stop", input)));
tool("lesson_list", "List saved LearnHarness lessons, newest first, up to 50 at a time.", { offset: z.int().nonnegative().optional() }, read, async input => answer(await ask("lessons", input)));
// The access token goes to the card in _meta, which is not part of what the agent reads.
tool("lesson_card", "Connect the LearnHarness card. Only the card can use this.", {}, { ...read, _meta: { ui: { visibility: ["app"] } } }, async () => {
  const { token } = JSON.parse(await textOf(await request(await connect(), "/__t3/page-token")));
  if (!token) throw new Error("LearnHarness is starting. Try again.");
  return { content: [{ type: "text", text: "Connected." }], _meta: { learnharness: { url: origin + "/", token, client } } };
});
await server.connect(new StdioServerTransport());
