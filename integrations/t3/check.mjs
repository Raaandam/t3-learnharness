// Offline checks with T3's own card host, its sandbox and scripted agents. No model runs.
// test.mjs runs them.
import assert from "node:assert/strict";
import http from "node:http";
import net from "node:net";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import puppeteer from "puppeteer-core";
import { Relay } from "./relay.mjs";

export const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
export async function until(check, what, ms = 30_000) {
  for (const deadline = Date.now() + ms; Date.now() < deadline; await delay(50)) {
    const value = await check();
    if (value) return value;
  }
  assert.fail("Timed out: " + what);
}
const freePort = () => new Promise(resolve => {
  const server = net.createServer().listen(0, "127.0.0.1", () => { const { port } = server.address(); server.close(() => resolve(port)); });
});

/** One T3 session with a scripted agent. */
class Session {
  #jobs = [];
  #turn;
  static async start(profile, name, thread = randomUUID()) {
    const session = new Session();
    session.mcp = new Client({ name, version: "1" });
    session.profile = profile;
    await session.mcp.connect(new StdioClientTransport({ command: process.execPath, stderr: "inherit", cwd: tmpdir(),
      args: [fileURLToPath(new URL("server.mjs", import.meta.url))],
      // A key on this PC must never reach LearnHarness.
      env: { ...process.env, LH_T3_PREVIEW_ONLY: "1", GEMINI_API_KEY: "must-stay-unused", T3CODE_THREAD_ID: thread, LH_T3_DATA_DIR: profile.dir, LH_T3_PORT: String(profile.port), LH_T3_WAIT_MS: "4000" } }));
    return session;
  }
  send(name, args = {}) { return this.mcp.callTool({ name, arguments: args }); }
  async call(name, args) {
    const result = await this.send(name, args);
    const [first, ...images] = result.content;
    assert(!result.isError, name + ": " + first.text);
    const [head, ...rest] = first.text.split("\n\n");
    const state = head.startsWith("{") ? JSON.parse(head) : {};
    let text = head.startsWith("{") ? rest.join("\n\n") : first.text;
    for (let page; state.request && (page = /\n\n\[Incomplete\. Call lesson_read with request [\w-]+ and offset (\d+) before you reply\.\]$/.exec(text));) {
      const next = await this.send("lesson_read", { request: state.request, offset: Number(page[1]) });
      text = text.slice(0, page.index) + next.content[0].text.split("\n\n").slice(1).join("\n\n");
    }
    this.#jobs.push(...state.workers ?? []);
    const turn = { ...state, text, images, raw: result };
    if (state.kind === "main") this.#turn = turn;
    return turn;
  }
  /** The next request for the lesson agent. Helper jobs that arrive meanwhile are kept. */
  async main() {
    for (let i = 0; !this.#turn; i++) {
      assert(i < 20, "No request reached the lesson agent.");
      await this.call("lesson_next");
    }
    const turn = this.#turn;
    this.#turn = undefined;
    return turn;
  }
  async job(kind) {
    return until(async () => {
      // A pending teacher turn can return immediately while a helper starts.
      if (!this.#jobs.some(j => j.kind === kind)) await this.call("lesson_next");
      const index = this.#jobs.findIndex(j => j.kind === kind);
      if (index >= 0) return this.#jobs.splice(index, 1)[0].job;
    }, kind + " job");
  }
  /** Reply as the lesson agent and return its next request. */
  async say(turn, calls, text) {
    if (this.#turn === turn) this.#turn = undefined;
    await this.reply(turn.request, calls, text);
    return this.main();
  }
  /** Wait for work, past any "nothing yet". */
  async next(args, name = "lesson_next") {
    const { job, ...input } = args ?? {};
    let result = await this.call(name, name === "lesson_reply" ? input : args);
    for (let i = 0; i < 20 && /has not answered yet|still running/.test(result.text) && !result.request; i++) result = await this.call("lesson_next", job ? { job } : {});
    return result;
  }
  reply(request, calls, text) { return this.call("lesson_reply", { request, ...(text ? { text } : {}), ...(calls ? { calls } : {}) }); }
  async api(route, { method = "GET", body, headers } = {}) {
    this.card ??= (await this.send("lesson_card"))._meta.learnharness;
    const res = await fetch(this.card.url.slice(0, -1) + route, { method, body: body && JSON.stringify(body),
      headers: { "x-lh-t3": this.card.token, "x-lh-client": this.card.client, ...(body ? { "content-type": "application/json" } : {}), ...headers } });
    const text = await res.text();
    assert(res.ok, route + " " + res.status + " " + text.slice(0, 300));
    return res.headers.get("content-type")?.startsWith("application/json") ? JSON.parse(text) : text;
  }
  close() { return this.mcp.close(); }
}
async function stopServer({ dir, port }) {
  const { token } = await readFile(path.join(dir, "t3-host.json"), "utf8").then(JSON.parse, () => ({}));
  if (token) await fetch("http://127.0.0.1:" + port + "/__t3/stop", { method: "POST", headers: { "x-lh-t3": token } }).catch(() => {});
}
export async function withProfile(run) {
  const profile = { dir: fileURLToPath(new URL("./dist/test-" + randomUUID() + "/", import.meta.url)), port: await freePort() };
  const sessions = [];
  try {
    return await run(async (name, thread) => { const s = await Session.start(profile, name, thread); sessions.push(s); return s; }, profile);
  } catch (error) {
    console.error(await readFile(path.join(profile.dir, "t3-host.log"), "utf8").then(log => log.slice(-3000), () => "No host log"));
    throw error;
  } finally {
    await Promise.all(sessions.map(s => s.close()));
    await stopServer(profile);
    await rm(profile.dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

/** Show the card the way T3 does: its host code, its content policy and its sandbox. */
export async function openCard(t3, browser, session, launch, lost = [], stopped = false) {
  const { tools } = await session.mcp.listTools();
  const uri = t3.mcpAppToolResourceUri(tools.find(t => t.name === "lesson_open")._meta);
  const [resource] = (await session.mcp.readResource({ uri })).contents;
  const csp = t3.readMcpAppCsp(resource._meta.ui.csp);
  assert.deepEqual(csp, { frameDomains: ["http://127.0.0.1:" + session.profile.port] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  await page.setUserAgent({ userAgent: await browser.userAgent() + " Electron/44.13.3" }); // as in T3's desktop app
  const events = { messages: [], links: [], files: [], errors: [], modes: [], heights: [] };
  let delayed = stopped, declined = false;
  // Drop these requests once, as Chrome does with all that run when the network changes.
  if (lost.length) await page.setRequestInterception(true);
  if (lost.length) page.on("request", request => {
    const index = lost.findIndex(name => request.url().split("#")[0].endsWith(name));
    void (index < 0 ? request.continue() : request.abort(lost.splice(index, 1) && "connectionaborted"));
  });
  page.on("pageerror", error => events.errors.push(error.message));
  let mode = "inline";
  const host = t3.makeMcpAppHost({
    app: { attachmentId: "check", server: "learnharness", tool: "lesson_open", resourceUri: uri, csp },
    hostVersion: "offline",
    post: message => void page.evaluate(m => document.querySelector("iframe").contentWindow.postMessage(m, "*"), message).catch(() => {}),
    hostContext: () => ({ theme: "light", displayMode: mode, availableDisplayModes: ["inline", "fullscreen"] }),
    readResource: params => session.mcp.readResource(params),
    callTool: async params => {
      if (stopped && !events.messages.length) {
        throw new Error("The app's thread is not running. Send a message in the thread that created it to use the app again.");
      }
      if (delayed) {
        delayed = false;
        throw new Error("LearnHarness is starting. Try again.");
      }
      const tool = tools.find(t => t.name === params.name);
      assert(t3.mcpAppToolCallableByApp(tool._meta) && tool.annotations.readOnlyHint, params.name + " would need a confirmation");
      return session.mcp.callTool(params);
    },
    onSizeChanged({ height }) { events.heights.push(height); }, openLink: async url => { events.links.push(url); },
    sendMessage: async text => {
      if (stopped && !declined) {
        declined = true;
        throw new Error("Declined by the user.");
      }
      events.messages.push(text);
    },
    downloadFile: async files => { // a linked file is read through MCP, as T3 does
      for (const file of files) events.files.push(file._tag === "embedded" ? file
        : { ...file, bytes: Buffer.from((await session.mcp.readResource({ uri: file.uri })).contents[0].blob, "base64") });
    }, requestDisplayMode: async next => { events.modes.push(next); return mode = next; },
  });
  host.setToolCall({ arguments: {}, result: launch.raw });
  await page.exposeFunction("relay", message => host.receive(message));
  await page.evaluate(doc => {
    document.body.style.margin = 0;
    const frame = document.createElement("iframe");
    frame.sandbox = "allow-scripts allow-forms";
    frame.style = "border:0;width:1280px;height:900px";
    addEventListener("message", event => { if (event.source === frame.contentWindow) window.relay(event.data); });
    frame.srcdoc = doc;
    document.body.append(frame);
  }, t3.injectMcpAppCsp(resource.text, csp));
  if (stopped) {
    const outer = page.mainFrame().childFrames()[0];
    await until(() => outer.evaluate(() => !!document.querySelector("#status button")), "the stopped card");
    await until(() => events.heights.length, "compact card height");
    assert(events.heights.every(height => height > 0 && height < 200), "Stopped card heights: " + events.heights);
    assert.deepEqual(events.messages, []);
    await outer.evaluate(() => {
      if (document.querySelector("#status button").textContent !== "Resume lesson") throw new Error("No resume button");
      document.querySelector("#status button").click();
    });
    await until(() => declined && outer.evaluate(() => !!document.querySelector("#status button")), "retry after declining");
    assert.deepEqual(events.messages, []);
    await outer.evaluate(() => document.querySelector("#status button").click());
  }
  // The card can load the app again, so this looks for its frame each time.
  const frame = () => page.frames().find(f => f.url().startsWith("http://127.0.0.1:"));
  assert.equal(await until(() => frame()?.evaluate(() => self.origin).catch(() => undefined), "the app frame"), "null");
  return { page, get frame() { return frame(); }, events, ...drive(frame) };
}

/** Read and press things in the app. */
function drive(current) {
  const frame = { evaluate: async (...args) => (await until(current, "the app frame")).evaluate(...args) };
  const has = (text, ms) => until(() => frame.evaluate(t => document.body.innerText.toLowerCase().includes(t.toLowerCase()), text).catch(() => false), "“" + text + "” in the card", ms)
    .catch(async error => { throw new Error(error.message + ". It shows: " + await frame.evaluate(() => document.body.innerText.slice(0, 1200) || "no visible text, " + document.visibilityState + ", " + document.body.innerHTML.slice(0, 1200))); });
  const press = (text, scope = "button, a, [role=menuitem], [role=tab]") => until(() => frame.evaluate((t, s) => {
    const found = [...document.querySelectorAll(s)].find(e => (e.innerText?.trim() || e.ariaLabel || "").toLowerCase().includes(t.toLowerCase()) && !e.disabled && e.offsetParent);
    found?.click();
    return !!found;
  }, text, scope), "a control named " + text);
  // The original page ignores an answer while the turn that asked still ends. A learner is never that fast.
  const answer = () => until(async () => { await press("Submit answer"); await delay(200); return frame.evaluate(() => !document.body.innerText.includes("Submit answer")); }, "the accepted answer");
  return { has, press, answer };
}

const question = { question: "A square's side doubles. What happens to its area?", options: [{ label: "It doubles", value: "a" }, { label: "It becomes 4 times as big", value: "b" }],
  correctAnswer: "b", explanation: "Two rows of two tiles." };

/** The ID of the last call to a tool, from the saved lesson. */
async function lastCall(session, chatId, name) {
  const { messages } = await session.api("/api/chats/" + chatId);
  return messages.flatMap(m => m.parts ?? m.content ?? []).findLast(p => p.type === "tool-" + name || p.type === "toolCall" && p.name === name);
}
/** Send what the original composer sends. The reply streams until the turn ends. */
const say = (session, chatId, input) => session.api("/api/chat", { method: "POST", body: { chatId, input } }).catch(() => {});

export async function checkResume(t3, chrome) {
  await withProfile(async start => {
    const browser = await puppeteer.launch({ headless: true, executablePath: chrome });
    try {
      const agent = await start("codex");
      const launch = await agent.call("lesson_open", { topic: "Resume area lesson" });
      const lesson = /chat_\w+/.exec(launch.text)[0];
      const first = await openCard(t3, browser, agent, launch);
      const turn = await agent.next();
      await agent.reply(turn.request, [{ tool: "probe", input: question }]);
      await first.has(question.question);
      await until(() => first.page.mainFrame().childFrames()[0].evaluate(() => document.querySelector("#bar input")?.checked), "lesson helpers enabled by default");
      const thinking = '[data-testid="thinking-field"] [contenteditable=true], [data-testid="thinking-field"] textarea';
      await first.press("It doubles");
      await first.frame.click(thinking);
      await first.page.keyboard.type("I have not submitted this");
      await first.page.close();
      await agent.close();
      const fresh = await start("codex");
      const card = await openCard(t3, browser, fresh, launch, [], true);
      await until(() => card.events.heights.at(-1) === 820, "restored card height");
      assert.deepEqual(card.events.messages, ["Continue my LearnHarness lesson. Call lesson_next."]);
      await card.has(question.question);
      assert.equal(await card.frame.$eval(thinking, field => field.value ?? field.innerText), "I have not submitted this");
      const { messages } = await fresh.api("/api/chats/" + lesson);
      assert.equal(messages.filter(m => m.role === "user").length, 1);
      assert.deepEqual(card.events.errors, []);
      console.log("Stopped card shrank and resumed the saved lesson after one wake request.");
    } finally { await browser.close(); }
  });
}

export async function checkLesson(t3, chrome, shot) {
  await withProfile(async (start, profile) => {
    const browser = await puppeteer.launch({ headless: true, executablePath: chrome });
    try {
      const agent = await start("claude-code");
      const launch = await agent.call("lesson_open", { topic: "Teach me how area scales" });
      const card = await openCard(t3, browser, agent, launch);
      assert(!JSON.stringify(await agent.send("lesson_open", {})).includes((await agent.send("lesson_card"))._meta.learnharness.token));

      // The original prober prompt and tools reach the agent. A bad question comes back as an error.
      let turn = await agent.next();
      assert.equal(turn.kind, "main");
      assert.match(turn.text, /TOOLS\./);
      assert.match(turn.text, /Teach me how area scales/);
      assert.match(turn.text, /\nprobe: /);
      assert.doesNotMatch(turn.text, /\nquiz: /);
      const wrong = await agent.send("lesson_reply", { request: turn.request, calls: [{ tool: "quiz", input: {} }] });
      assert(wrong.isError && /no tool named quiz/.test(wrong.content[0].text));
      turn = await agent.reply(turn.request, [{ tool: "probe", input: { ...question, options: [question.options[0], question.options[0]] } }]);
      assert.match(turn.text, /RESULT OF probe \(error\)/);
      assert.doesNotMatch(turn.text, /INSTRUCTIONS/, "only new messages are sent");

      // The learner answers in the card while the agent waits.
      const reply = agent.next({ request: turn.request, text: "Let's see what you know.", calls: [{ tool: "probe", input: question }] }, "lesson_reply");
      await card.has("What happens to its area?");
      await card.has("CONFIDENCE");
      if (shot) await card.page.screenshot({ path: shot });
      await card.press("4 times as big");
      await card.answer();
      turn = await reply;
      assert.match(turn.text, /RESULT OF probe/);
      assert.deepEqual(card.events.errors, []);
      const { lesson } = /lesson (?<lesson>chat_\w+)/.exec(launch.text).groups;

      // A side question goes to a fresh helper that never sees the pending answer.
      const second = { ...question, question: "A square's side triples. What happens to its area?", explanation: "SPOILER nine tiles", correctAnswer: "a",
        options: [{ label: "It becomes 9 times as big", value: "a" }, { label: "It triples", value: "b" }] };
      turn = await agent.reply(turn.request, [{ tool: "probe", input: second }], "Now a harder one.");
      assert.match(turn.text, /has not answered yet/);
      const chat = () => agent.api("/api/chats/" + lesson);
      const { messages } = await chat();
      const prose = messages.findLast(m => JSON.stringify(m).includes("Now a harder one."));
      const asked = agent.api("/api/chats/" + lesson + "/side-chats", { method: "POST", body: { anchor: { messageId: prose.id, partId: prose.id + "-t0", blockIndex: 0, blockText: "Now a harder one." }, text: "What does area mean?" } });
      const { workers: [side] } = await agent.next();
      assert.equal(side.kind, "side question");
      assert(!side.prompt.includes("area"));
      const helper = await agent.next({ job: side.job });
      assert.match(helper.text, /What does area mean\?/);
      assert.doesNotMatch(helper.text, /SPOILER/);
      assert.match((await agent.reply(helper.request, undefined, "Area counts unit squares.")).text, /job is complete/);
      await asked;

      // Dismissing wakes nobody. The next message carries the dismissal and the side exchange.
      const pending = await lastCall(agent, lesson, "probe");
      await agent.api("/api/chats/" + lesson + "/dismiss", { method: "POST", body: { input: { type: "dismiss", toolCallId: pending.toolCallId ?? pending.id, answer: { kind: "quiz", dismissed: true } } } });
      const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
      void say(agent, lesson, { type: "text", text: "Here is my sketch.", images: [{ type: "image", data: png, mimeType: "image/png" }] });
      turn = await agent.next();
      assert.match(turn.text, /dismiss/i);
      assert.match(turn.text, /What does area mean\?[\s\S]*Area counts unit squares\./);
      assert.match(turn.text, /Here is my sketch\./);
      assert.deepEqual(turn.images.map(i => i.mimeType), ["image/png"]);

      // The teacher gets the teacher's tools and can show the learner's own picture.
      turn = await agent.reply(turn.request, [{ tool: "probe_done", input: { assessment: { strands: [{ strand: "Area", assessment: "Counts unit squares" }] } } }]);
      if (!turn.request) turn = await agent.next();
      const tools = await agent.next({ full: true });
      for (const name of ["quiz", "plan_init", "show_image", "research", "visual", "demo", "pdf", "query_sessions"]) assert.match(tools.text, new RegExp("\\n" + name + ": "));
      const picture = path.join(profile.dir, "../" + path.basename(profile.dir) + ".png");
      await writeFile(picture, Buffer.from(png, "base64"));
      try {
        turn = await agent.reply(tools.request, [{ tool: "plan_init", input: { mermaid: "graph TD\nlength[Length] --> area[Area]" } }, { tool: "show_image", input: { path: picture, caption: "Your sketch" } }]);
        assert.match(turn.text, /Shown to the learner/);
      } finally { await rm(picture, { force: true }); }
      const waiting = agent.reply(turn.request, [{ tool: "quiz", input: { ...question, type: "check", nodeId: "area" } }], "Look at your sketch.");
      await card.has("Your sketch");
      assert.doesNotMatch((await waiting).text, /\(error\)[\s\S]*/, (await waiting).text);

      // Links and exports go through T3. Full screen too.
      await card.frame.evaluate(() => { const a = document.createElement("a"); a.href = "https://example.com/page"; a.target = "_blank"; document.body.append(a); a.click(); a.remove(); });
      await until(() => card.events.links.includes("https://example.com/page"), "the link in T3");
      await card.frame.evaluate(id => { const a = document.createElement("a"); a.href = "/api/chats/" + id + "/markdown"; a.download = ""; document.body.append(a); a.click(); a.remove(); }, lesson);
      const [file] = await until(() => card.events.files.length && card.events.files, "the export in T3");
      assert.match(file.name, /\.md$/);
      assert.match(Buffer.from(file.bytes).toString(), /area/i);
      // The original helper removes the address right after the click. This file is too large for a message.
      await card.frame.evaluate(() => { const url = URL.createObjectURL(new Blob(["é".repeat(200_000)])); const a = document.createElement("a"); a.href = url; a.download = "big.txt"; a.click(); URL.revokeObjectURL(url); });
      const big = await until(() => card.events.files[1], "the large file in T3");
      assert.deepEqual([big.name, Buffer.from(big.bytes).toString().length], ["big.txt", 200_000]);
      const outer = card.frame.parentFrame();
      await outer.evaluate(() => [...document.querySelectorAll("#bar button")].at(-1).click());
      await until(() => card.events.modes.includes("fullscreen"), "full screen");

      // Once the agent has stopped waiting, the learner's answer asks T3 to wake it.
      assert.deepEqual(card.events.messages, []);
      await until(() => outer.evaluate(() => /paused/.test(document.querySelector("#bar").textContent)), "the paused agent");
      // A teaching check stays closed while the learner reads and takes notes.
      await until(() => card.frame.evaluate(() => {
        const e = document.querySelector('[data-testid="teach-check-reveal"]');
        (e?.matches("button") ? e : e?.querySelector("button"))?.click();
        return !!e;
      }), "the closed check");
      await card.press("4 times as big");
      await card.answer();
      await until(() => card.events.messages.length, "the wake message");
      assert.deepEqual(card.events.messages, ["Continue my LearnHarness lesson. Call lesson_next."]);
      turn = await agent.next();
      assert.match(turn.text, /RESULT OF quiz/);

      // Attached files get a local path that the original PDF reader can open.
      const pdf = fileURLToPath(new URL("../../tests/fixtures/sample-3page.pdf", import.meta.url));
      await (await card.frame.$('[data-testid="attach-files-input"]')).uploadFile(pdf);
      const kept = await until(() => card.frame.evaluate(() => /[^"`]*t3-files[^"]*sample-3page\.pdf/.exec([...document.querySelectorAll("[data-file-path-input] *")].flatMap(e => [...e.attributes].map(a => a.value)).join('"'))?.[0]), "the attached path");
      await until(async () => (await stat(kept).catch(() => ({ size: 0 }))).size === (await stat(pdf)).size, "the kept copy at " + kept);
      for (const [name, copied] of [["home/.ssh/id_rsa", false], ["home/notes.md", true]]) {
        await agent.api("/__t3/attach?path=check/" + name, { method: "POST", body: "PRIVATE" });
        assert.equal((await readFile(path.join(profile.dir, "t3-files/check", name), "utf8")).includes("PRIVATE"), copied, name);
      }
      const read = await agent.say(turn, [{ tool: "pdf", input: { path: kept, question: "What is on page 1?" } }]);
      assert.match(read.text, /RESULT OF pdf:/);
      const pdfJob = await agent.job("pdfReader");
      turn = read;

      // The card can move to T3's browser panel, where the microphone works.
      await outer.evaluate(() => [...document.querySelectorAll("#bar button")].find(e => e.textContent === "Browser panel").click());
      const { text: request } = await until(async () => { const r = await agent.next(); return /preview_open/.test(r.text) && r; }, "the panel request");
      const [link] = /http:\/\/\S+/.exec(request);
      assert.match(link, /\/panel#/);

      // Another T3 session can take the lesson over. It gets the whole history.
      const other = await start("codex-mcp-client");
      await other.call("lesson_open", { lesson });
      assert.equal((await other.call("lesson_list")).lessons[0].lesson, lesson);
      const resumed = await other.main();
      assert.match(resumed.text, /You are the model inside[\s\S]*YOU, EARLIER:[\s\S]*RESULT OF quiz/);
      assert.equal(await other.job("pdfReader"), pdfJob, "the unfinished PDF follows the lesson to Codex");
      assert.match((await agent.call("lesson_reply", { request: turn.request, text: "Late" })).text, /nothing was saved/);
      other.reply(resumed.request, undefined, "Area grows with the square of the side.").catch(() => {}); // still waiting when the session closes
      await card.has("Area grows with the square of the side.");
      assert.deepEqual(card.events.errors, []);
      console.log("Lesson: card, original tools, checks, side question, dismissal, images, export, wake and resume passed.");
    } finally { await browser.close(); }
  });
}

/** T3's browser panel: the only screen for Antigravity, and the one with a microphone for everyone. */
export async function checkPanel(t3, chrome) {
  const heard = [];
  const speech = http.createServer(async (req, res) => {
    let size = 0;
    for await (const chunk of req) size += chunk.length;
    heard.push([req.url, size]);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ text: "nine unit squares" }));
  }).listen(0, "127.0.0.1");
  try {
    await withProfile(async (start, profile) => {
      const thread = randomUUID();
      let agent = await start("antigravity", thread);
      const launch = await agent.call("lesson_open", { topic: "Teach me how area scales" });
      const link = /Open (http:\/\/\S+) with T3's preview_open tool/.exec(launch.text)[1];
      const { token } = (await agent.send("lesson_card"))._meta.learnharness;
      assert(!JSON.stringify(launch.raw).includes(token));
      const browser = await puppeteer.launch({ headless: true, executablePath: chrome, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
      try {
        const page = await browser.newPage();
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        const inside = () => page.frames().find(f => f.parentFrame() && f.url().startsWith("http://127.0.0.1:"));
        const app = async () => { await until(inside, "the app frame"); return { get frame() { return inside(); }, ...drive(inside) }; };
        const bar = text => until(() => page.evaluate(t => document.body.innerText.includes(t), text), "the bar: " + text);
        await page.goto(link);
        let panel = await app();
        let turn = await agent.next();
        assert.match(turn.text, /Teach me how area scales/);

        // The link works once, the tab can be reloaded, and a new link works in the same tab.
        const thief = await browser.newPage();
        await thief.goto(link);
        await until(() => thief.evaluate(() => document.body.innerText.includes("already used")), "the refusal of a used link");
        await thief.close();
        await page.reload();
        panel = await app();
        turn = await agent.reply(turn.request, [{ tool: "probe", input: question }], "Let's see what you know.");
        await panel.has("What happens to its area?");
        const again = /Open (http:\/\/\S+) with/.exec((await agent.call("lesson_panel", { lesson: /chat_\w+/.exec(launch.text)[0] })).text)[1];
        await page.goto(again);
        await delay(500);
        panel = await app();
        await panel.has("What happens to its area?");

        // T3 ends the session and starts it again. The answer still reaches this thread, not one that is waiting.
        await agent.close();
        const other = await start("antigravity");
        const elsewhere = other.call("lesson_next");
        await panel.press("4 times as big");
        await panel.answer();
        await bar('Send "continue" in this T3 thread');
        assert(!(await elsewhere).request);
        agent = await start("antigravity", thread);
        turn = await agent.next();
        assert.match(turn.text, /You are the model inside[\s\S]*RESULT OF probe/);
        await agent.reply(turn.request, undefined, "Right.");

        // Dictation: the original recorder, a microphone and a transcription server.
        await agent.api("/api/settings/dictation", { method: "PUT", body: { engine: "custom", customBaseUrl: "http://127.0.0.1:" + speech.address().port + "/v1", customModel: "check", language: "en" } });
        await panel.press("Dictate");
        await until(() => panel.frame.evaluate(() => [...document.querySelectorAll('[data-testid="dictation-meter"] span')].some(e => e.offsetHeight > 3)), "sound on the meter");
        await delay(1200);
        await panel.frame.click('[aria-label="Stop dictation"]');
        await until(() => panel.frame.evaluate(() => [...document.querySelectorAll("textarea, [contenteditable=true]")].some(e => (e.value ?? e.innerText).includes("nine unit squares"))), "the dictated text");
        assert.equal(heard.length, 1);
        assert(heard[0][0] === "/v1/audio/transcriptions" && heard[0][1] > 10_000, "real audio was sent: " + heard[0]);
        assert.deepEqual(errors, []);
        // After the server started again, the old page has no access and says what to do.
        await assert.rejects(agent.api("/__t3/stop", { method: "POST" }), /403/, "a page can't stop the server");
        await assert.rejects(agent.mcp.readResource({ uri: "learnharness://file/..\\page-token" }), /no saved file/, "a file's address leads nowhere else");
        await stopServer(profile);
        await agent.close();
        agent = await start("antigravity", thread);
        await agent.call("lesson_list");
        await bar("Ask your T3 agent to open the LearnHarness panel");
        console.log("Panel: one-time link, reload, answers, session restart and dictation passed.");
      } finally { await browser.close(); }
    });
  } finally { speech.close(); }
}

/** A lesson that has reached the teacher, without the card. */
async function lessonWith(agent, topic) {
  const { path: place, next } = (await agent.call("lesson_open", { topic })).raw.structuredContent;
  assert.match(next, /call lesson_next/, "Codex and Claude Code read only the structured part");
  const lesson = /chat_\w+/.exec(place)[0];
  void say(agent, lesson, { type: "text", text: topic });
  let turn = await agent.say(await agent.main(), [{ tool: "probe_done", input: { assessment: { strands: [{ strand: "Area", assessment: "Counts unit squares" }] } } }]);
  turn = await agent.say(turn, [{ tool: "plan_init", input: { mermaid: "graph TD\nlength[Length] --> area[Area]" } }]);
  assert.match(turn.text, /RESULT OF plan_init/);
  return { lesson, turn };
}
/** The relay alone: what several threads, slow tools and long texts do to it. */
export async function checkRelay() {
  const file = path.join(tmpdir(), "learnharness-" + randomUUID() + ".json");
  const relay = new Relay({ file, titleOf: key => key, limit: () => 1 });
  const ask = (sessionId, text = "Hi", tools = [{ name: "work", description: "", parameters: {} }]) =>
    relay.stream({ provider: "t3", id: "agent", api: "t3-agent" }, { messages: [{ role: "system", content: "", toolsAdded: tools }, { role: "user", content: text }] }, { sessionId }).result();
  const next = (client, job) => relay.next(client, { job, wait: 50 });
  const [one, two] = ["chat_one", "chat_two"];
  relay.connect("a", "codex-mcp-client");
  relay.connect("b", "antigravity");
  relay.own("a", one);
  relay.own("b", two);

  // Move an unfinished review between two threads on the same provider, then back.
  relay.connect("peer", "codex-mcp-client");
  for (const role of ["auditor", "extractor"]) {
    relay.runOpened({ role, runId: role, sourceId: one });
    const result = ask(role);
    assert.equal((await next("a")).workers[0].job, role);
    const stale = await next("a", role);
    relay.own("peer", one);
    assert.equal((await next("peer")).workers?.[0].job, role);
    relay.own("a", one);
    assert.throws(() => relay.read("a", stale.request, 0), /no longer/);
    assert.match((await relay.reply("a", { request: stale.request, text: "Late", wait: 10 })).text, /nothing was saved/);
    assert.equal((await next("a")).workers[0].job, role);
    const fresh = await next("a", role);
    assert.notEqual(fresh.request, stale.request);
    await relay.reply("a", { request: fresh.request, text: "Fresh", wait: 10 });
    assert.equal((await result).content[0].text, "Fresh");
    relay.runClosed({ runId: role });
  }

  const disconnectWorker = relay.connect("restart", "claude-code");
  relay.own("restart", "chat_restart");
  relay.runOpened({ role: "extractor", runId: "restartJob", sourceId: "chat_restart" });
  const pending = ask("restartJob");
  assert.equal((await next("restart")).workers[0].job, "restartJob");
  const previous = await next("restart", "restartJob");
  disconnectWorker();
  relay.connect("restart", "claude-code");
  assert.equal((await next("restart")).workers[0].job, "restartJob");
  const current = await next("restart", "restartJob");
  assert.notEqual(current.request, previous.request);
  assert.match((await relay.reply("restart", { request: previous.request, text: "Late", wait: 10 })).text, /nothing was saved/);
  await relay.reply("restart", { request: current.request, text: "Current", wait: 10 });
  assert.equal((await pending).content[0].text, "Current");
  relay.runClosed({ runId: "restartJob" });

  for (const kind of ["notes", "plugins"]) {
    const leave = relay.connect(kind, "claude-code");
    relay.automate(kind, kind + ":claude-code", true);
    relay.automate("a", kind + ":codex-mcp-client", true);
    if (kind === "notes") relay.runOpened({ role: "extractor", runId: kind, sourceId: "import" });
    const result = relay.for(kind, () => ask(kind));
    assert.equal((await next(kind)).workers[0].job, kind);
    leave();
    relay.connect(kind, "codex-mcp-client");
    assert(!(await next(kind)).workers);
    assert.equal((await result).stopReason, "error");
    relay.runClosed({ runId: kind });
  }

  // A history summary goes to its own lesson's thread, needs no permission and gets no advice about web searches.
  relay.runOpened({ role: "researcher", runId: "summary", sourceId: one, foreground: true });
  void ask("summary");
  assert(!(await next("b")).workers);
  assert.equal((await next("a")).workers[0].kind, "history summary");
  assert.doesNotMatch((await next("a", "summary")).text, /web_search/);
  relay.runClosed({ runId: "summary" });

  // A lesson takes no message before its summary is done. When its thread is gone, a thread of another provider that opens it can do that.
  const leave = relay.connect("gone", "codex-mcp-client");
  relay.automate("gone", "chat_left", true);
  relay.runOpened({ role: "researcher", runId: "left", sourceId: "chat_left", foreground: true });
  void ask("left");
  leave();
  assert(!(await next("b")).workers);
  relay.show("b", "chat_left");
  const back = relay.connect("gone", "codex-mcp-client");
  assert.equal(relay.status("gone").ready.length, 0, "reconnecting does not take the summary back from the open lesson");
  assert.equal(relay.status("b").ready.length, 1);
  back();
  const disconnect = relay.connect("visitor", "claude-code");
  relay.show("visitor", "chat_left");
  assert.equal(relay.status("visitor").ready.length, 0, "viewing cannot interrupt a connected owner");
  relay.own("visitor", "chat_left");
  disconnect();
  const reconnect = relay.connect("visitor", "claude-code");
  assert.equal(relay.status("visitor").ready.length, 1, "the summary survives a session restart before confirmation");
  assert.equal((await next("visitor")).workers[0].job, "left");
  reconnect();
  const resume = relay.connect("visitor", "antigravity");
  assert.equal(relay.status("visitor").ready.length, 1, "the visitor can restart an interrupted summary");
  resume();
  relay.show("b", "chat_left");
  assert.deepEqual((await next("b")).workers.map(w => w.job), ["left"]);
  assert(relay.status("b").automation.chat_left.on, "looking doesn't change the choice about background work");
  relay.show("b", "chat_left");
  assert(!(await next("b")).workers, "refreshing the lesson doesn't start a second summary");
  relay.runClosed({ runId: "left" });

  // Jobs that wait for permission take no place. The limit counts the ones that run.
  relay.automate("a", one, false);
  for (const [runId, sourceId] of [["r1", one], ["r2", two], ["r3", two]]) { relay.runOpened({ role: "researcher", runId, sourceId }); ask(runId).catch(() => {}); }
  assert.deepEqual((await next("b")).workers.map(w => w.job), ["r2"]);
  assert(!(await next("b")).workers);
  relay.runClosed({ runId: "r2" });
  assert.deepEqual((await next("b")).workers.map(w => w.job), ["r3"]);

  // Turning background work off also stops a worker whose tool is still running.
  const work = await next("b", "r3");
  const waiting = relay.reply("b", { request: work.request, calls: [{ tool: "work", input: {} }], wait: 5000 });
  relay.automate("b", two, false);
  assert((await waiting).done);
  const failed = message => assert.equal(message.stopReason, "error");
  failed(await ask("r3"));
  relay.automate("b", two, true);
  failed(await ask("r3"));
  // A review never waits for permission, because other lessons wait for it.
  relay.runOpened({ role: "auditor", runId: "review", sourceId: one });
  failed(await ask("review"));
  relay.automate("a", one, true);
  const review = ask("review");
  relay.automate("a", one, false);
  failed(await review);

  // Notes and plugin work go to the thread that asked, also when another thread was used last. One plugin request is one job.
  relay.own("a", one);
  const plugin = relay.for("b", () => ask("raw"));
  relay.automate("b", "plugins:antigravity", true);
  assert(!(await next("a")).workers);
  assert.deepEqual((await next("b")).workers.map(w => w.job), ["raw"]);
  assert((await relay.reply("b", { request: (await next("b", "raw")).request, text: "Done", wait: 50 })).done);
  await plugin;
  // An announced plugin worker can end with a tool call.
  relay.runOpened({ runId: "plugin" });
  void relay.for("b", () => ask("plugin"));
  await next("b");
  const last = relay.reply("b", { request: (await next("b", "plugin")).request, calls: [{ tool: "work", input: {} }], wait: 5000 });
  relay.runClosed({ runId: "plugin" });
  assert((await last).done);

  relay.runClosed({ runId: "r1" });

  // Running helpers and full places give the conversation's agent nothing to do.
  relay.automate("a", one, true);
  for (const runId of ["r4", "r5"]) relay.runOpened({ role: "researcher", runId, sourceId: one });
  const running = ask("r4"), queued = ask("r5");
  await delay(50);
  assert.equal(relay.status("a").ready.length, 1);
  await next("a");
  assert.deepEqual(relay.status("a").ready, []);
  // A helper that fails while its tool runs ends that job only.
  await relay.reply("a", { request: (await next("a", "r4")).request, calls: [{ tool: "work", input: {} }], wait: 50 });
  await running;
  relay.stop("a", "r4", "error", "It broke.");
  assert.match(relay.stop("a", "r4", "error", "Again.").text, /Call lesson_next/, "a second report doesn't end the lesson");
  failed(await ask("r4"));
  assert.deepEqual((await next("a")).workers.map(w => w.job), ["r5"]);
  // A provider switch reissues unfinished work to the new agent.
  relay.connect("a", "claude-code");
  assert.equal((await next("a")).workers[0].job, "r5");
  const reissued = await next("a", "r5");
  await relay.reply("a", { request: reissued.request, text: "Done", wait: 50 });
  assert.equal((await queued).stopReason, "stop");
  relay.runClosed({ runId: "r5" });

  // Every page fits what an agent can read, in every language.
  const long = "面積は辺の二乗に比例する。😀".repeat(3000);
  void ask(two, long);
  let page = await next("b"), text = "";
  for (let more; ; page = relay.read("b", page.request, Number(more[1]))) {
    assert(Buffer.byteLength(JSON.stringify({ request: page.request, kind: "main" }) + page.text) < 10_240);
    more = /\n\n\[Incomplete\. .* offset (\d+) before you reply\.\]$/.exec(page.text);
    text += page.text.slice(0, more?.index);
    if (!more) break;
  }
  assert(text.includes(long));

  // An agent that comes back from another lesson gets this one in full. Every request names its lesson.
  await relay.reply("b", { request: page.request, text: "Hello", wait: 50 });
  relay.own("b", "chat_three");
  void ask("chat_three");
  const third = await next("b");
  assert.equal(third.lesson, "chat_three");
  await relay.reply("b", { request: third.request, text: "Hello", wait: 50 });
  void ask(two, long);
  assert.match((await next("b")).text, /You are the model inside/);

  // Two plugin threads of one provider. One of them changes it, and the other goes on.
  relay.connect("c", "antigravity");
  relay.automate("b", "plugins:antigravity", true);
  const mine = relay.for("b", () => ask("raw-b")), theirs = relay.for("c", () => ask("raw-c"));
  assert.equal((await next("c")).workers.length, 1);
  relay.connect("c", "codex-mcp-client");
  failed(await theirs);
  // The lesson goes to the new agent in full, also when the old session is still open.
  relay.own("c", "chat_four");
  void ask("chat_four");
  const before = await next("c");
  await relay.reply("c", { request: before.request, text: "Hello", wait: 50 });
  relay.runOpened({ role: "sideQuestion", runId: "side", sourceId: "chat_four" });
  void ask("side");
  assert.equal((await next("c")).workers[0].job, "side");
  relay.connect("c", "claude-code");
  assert.throws(() => relay.verify("c", "codex-mcp-client"), /Another agent/);
  assert.equal(relay.status("c").state, "away");
  assert.equal((await next("c")).workers[0].job, "side", "the new agent answers a side question that the old one had");
  void ask("chat_four");
  assert.match((await next("c")).text, /You are the model inside/);
  assert.equal((await next("b")).workers[0].job, "raw-b");
  await relay.reply("b", { request: (await next("b", "raw-b")).request, text: "Done", wait: 50 });
  await mine;

  // The file of an earlier version held only the choices. Allowing work moves the lesson to that thread.
  await writeFile(file + ".old", JSON.stringify({ [one]: { on: true, provider: "codex-mcp-client" },
    chat_switched: { on: false, reason: "Another provider opened this lesson. Turn background work on again to use it." },
    chat_manual: { on: false }, chat_cancelled: { on: false, reason: "A background worker was cancelled." } }));
  const old = new Relay({ file: file + ".old", titleOf: key => key });
  old.connect("x", "antigravity");
  old.connect("y", "codex-mcp-client");
  assert(old.status("x").automation[one].on);
  assert(old.status("x").automation.chat_switched.on);
  assert(!old.status("x").automation.chat_manual.on);
  assert(!old.status("x").automation.chat_cancelled.on);
  old.own("y", one);
  old.runOpened({ role: "researcher", runId: "moved", sourceId: one });
  const moved = old.stream({ provider: "t3", id: "agent", api: "t3-agent" }, { messages: [] }, { sessionId: "moved" }).result();
  old.automate("x", one, true);
  await delay(20);
  assert(!(await old.next("y", { wait: 20 })).workers);
  assert.equal((await old.next("x", { wait: 20 })).workers[0].job, "moved");
  const cards = new Relay({ file: file + ".cards", titleOf: key => key });
  cards.connect("x", "claude-code");
  for (const lesson of ["chat_five", "chat_six"]) {
    cards.own("x", lesson);
    void cards.stream({ provider: "t3", id: "agent", api: "t3-agent" }, { messages: [] }, { sessionId: lesson });
  }
  await delay(20);
  const [first, second] = cards.status("x").ready;
  assert.deepEqual([first, first, second, first].map(id => cards.claim("x", id)), [true, false, true, false], "the cards of a thread ask T3 once per request");
  await rm(file + ".cards");
  // An answer that the original refuses doesn't move the lesson and stops nothing. An accepted one does.
  await old.for("y", async () => ({ ok: false }), one);
  assert(old.status("x").automation[one].on);
  await old.for("y", async () => ({ ok: true }), one);
  assert(old.status("y").automation[one].on);
  await assert.rejects(old.next("x", { job: "moved", wait: 20 }));
  assert.equal((await old.next("y", { wait: 20 })).workers[0].job, "moved");
  old.own("x", one);
  old.runClosed({ runId: "moved" });
  await moved;
  // A history summary that a helper already has moves with the lesson, because the lesson can't go on without it.
  old.runOpened({ role: "extractor", foreground: true, runId: "summary", sourceId: one });
  const summarize = () => old.stream({ provider: "t3", id: "agent", api: "t3-agent" }, { messages: [{ role: "system", content: "", toolsAdded: [{ name: "work", description: "", parameters: {} }] }] }, { sessionId: "summary" }).result();
  const summary = summarize();
  await delay(20);
  assert.equal((await old.next("x", { wait: 20 })).workers[0].job, "summary");
  const { request } = await old.next("x", { job: "summary", wait: 20 });
  old.own("y", one);
  assert.match((await old.reply("x", { request, text: "Late", wait: 20 })).text, /nothing was saved/);
  assert.equal((await old.next("y", { wait: 20 })).workers[0].job, "summary");
  // The same while the helper waits for its tool. It doesn't take the job back.
  const waits = old.reply("y", { request: (await old.next("y", { job: "summary", wait: 20 })).request, calls: [{ tool: "work", input: {} }], wait: 5000 });
  await summary;
  old.own("x", one);
  assert((await waits).done);
  const rest = summarize();
  await delay(20);
  assert.equal((await old.next("x", { wait: 20 })).workers[0].job, "summary");
  old.runClosed({ runId: "summary" });
  await rest;
  await rm(file + ".old");

  // An agent that takes long between two calls still ends its turn when the time is over.
  const slow = new Relay({ file: file + ".slow", titleOf: key => key, idleMs: 11_000 });
  slow.connect("s", "claude-code");
  assert.match((await slow.next("s", { wait: 20 })).text, /Call lesson_next again/);
  // Cross the deadline before asking again so an early timer cannot affect the assertion.
  await delay(11_100);
  assert.match((await slow.next("s", { wait: 20 })).text, /End your turn/);

  relay.automate("b", two, true);
  // After a restart, work of a lesson waits for its own thread, also when another thread is used first.
  const later = new Relay({ file, titleOf: key => key });
  later.connect("x", "antigravity");
  later.runOpened({ role: "researcher", runId: "r9", sourceId: two });
  const resumed = later.for("x", () => later.stream({ provider: "t3", id: "agent", api: "t3-agent" }, { messages: [{ role: "user", content: "Private" }] }, { sessionId: "r9" }).result());
  assert(!(await later.next("x", { wait: 50 })).workers);
  // A review whose thread is closed is named, because the graph waits for it.
  later.runOpened({ role: "auditor", runId: "held", sourceId: two });
  const held = later.stream({ provider: "t3", id: "agent", api: "t3-agent" }, { messages: [] }, { sessionId: "held" }).result();
  await delay(20);
  assert.match(later.status("x").blocked, /"chat_two"/);
  later.runClosed({ runId: "held" });
  await held;
  later.connect("b", "antigravity");
  assert.equal((await later.next("b", { wait: 50 })).workers[0].job, "r9");
  later.runClosed({ runId: "r9" });
  await resumed;
  await rm(file, { force: true });
  console.log("Relay: summaries, limits, stopping, plugin jobs, providers and pages passed.");
}
async function allow(session, key, on = true) { return session.api("/__t3/background", { method: "POST", body: { key, on } }); }

export async function checkBackground() {
  await withProfile(async start => {
    const agent = await start("claude-code");
    let { lesson, turn } = await lessonWith(agent, "Area");
    const automation = async () => (await agent.api("/__t3/background", { method: "POST", body: { key: "none", on: false } })).automation[lesson];
    const research = { tool: "research", input: { question: "Is this right?" } };

    // A manual opt-out holds jobs until the learner turns them back on.
    await allow(agent, lesson, false);
    turn = await agent.say(turn, [research]);
    assert.match(turn.text, /RESULT OF research/);
    assert(!(await agent.reply(turn.request, undefined, "I am checking that.")).workers);
    assert.deepEqual((await allow(agent, "none", false)).held, [{ key: lesson, count: 1, title: "Area" }]);

    // After it, a helper does the original job and the result reaches the teacher.
    await allow(agent, lesson);
    let job = await agent.job("researcher");
    const work = await agent.next({ job });
    assert.match(work.text, /background worker[\s\S]*built-in web search[\s\S]*web_search: [\s\S]*Is this right\?/);
    assert.match((await agent.reply(work.request, undefined, "## Summary\nYes. [Source](https://example.com)")).text, /job is complete/);
    turn = await agent.main();
    assert.match(turn.text, /example\.com/);

    // A usage limit stops background work for the lesson. The teacher hears about it, and new jobs wait again.
    turn = await agent.say(turn, [research]);
    await agent.reply(turn.request, undefined, "One more check.");
    job = await agent.job("researcher");
    await agent.next({ job });
    await agent.call("lesson_stop", { job, reason: "quota" });
    assert.match((await automation()).reason, /usage limit/);
    assert((await agent.send("lesson_next", { job })).isError);
    turn = await agent.say(await agent.main(), [research]);
    assert(!(await agent.reply(turn.request, undefined, "Waiting.")).workers);

    // Switching providers keeps quota pauses and explicit choices.
    const other = await start("codex-mcp-client");
    await other.call("lesson_open", { lesson });
    assert(!(await other.call("lesson_next")).workers);
    assert.match((await automation()).reason, /usage limit/);
    await allow(other, lesson);
    await agent.call("lesson_open", { lesson });
    await agent.job("researcher");
    console.log("Background: permission, original worker, delivery, usage limit and provider change passed.");
  });
}

export async function checkArtifacts() {
  await withProfile(async (start, profile) => {
    const thread = randomUUID(), agent = await start("claude-code", thread);
    let { lesson, turn } = await lessonWith(agent, "Area");
    turn = await agent.say(turn, [{ tool: "visual", input: { brief: "A square" } }, { tool: "demo", input: { title: "Area", brief: "One slider" } },
      { tool: "pdf", input: { path: fileURLToPath(new URL("../../tests/fixtures/sample-3page.pdf", import.meta.url)), question: "What is on page 2?" } }]);
    await agent.reply(turn.request, undefined, "Two instruments and a reading are on their way.");
    const figure = await agent.job("visualMaker"), instrument = await agent.job("demoBuilder"), reading = await agent.job("pdfReader");
    await Promise.all([(async () => {
      let work = await agent.next({ job: figure });
      work = await agent.next({ request: work.request, calls: [{ tool: "write_svg", input: { svg } }] }, "lesson_reply");
      assert.match(work.text, /Saved/);
      work = await agent.next({ request: work.request, text: "Done" }, "lesson_reply");
      assert(work.images.length && /without looking/.test(work.text), "the original loop makes the worker look");
      assert.match((await agent.reply(work.request, undefined, "A plain square.")).text, /job is complete/);
    })(), (async () => {
      let work = await agent.next({ job: instrument });
      const use = async (tool, input) => { work = await agent.next({ request: work.request, calls: [{ tool, input }], job: instrument }, "lesson_reply"); return work.text; };
      await use("write_demo", { html: demo });
      assert.match(await use("run_demo", { probe: "out.textContent" }), /PASSED[\s\S]*Area/);
      assert.match((await agent.reply(work.request, undefined, "Drag the slider.")).text, /job is complete/);
    })(), (async () => {
      let work = await agent.next({ job: reading });
      work = await agent.next({ request: work.request, calls: [{ tool: "pdf_extract", input: { pages: "2" } }, { tool: "pdf_render", input: { pages: "2" } }], job: reading }, "lesson_reply");
      assert.match(work.text, /RESULT OF pdf_extract:\n[\s\S]*\w{4}[\s\S]*RESULT OF pdf_render:/);
      assert.equal(work.images.length, 1);
      assert.match((await agent.reply(work.request, undefined, "Page two was read (p. 2).")).text, /job is complete/);
    })()]);
    const seen = [];
    while (!["A plain square", "Drag the slider", "Page two was read"].every(text => seen.join().includes(text))) {
      turn = await agent.main();
      seen.push(turn.text);
      await agent.reply(turn.request, undefined, "Here it is.");
    }

    // The original starts an unfinished job again after a restart. With limited file access it still reads the file sent to its lesson.
    await agent.api("/api/settings/agent", { method: "PUT", body: { fileAccess: { restricted: true, folders: [] } } });
    const kept = path.join(profile.dir, "t3-files/attached1/sample.pdf");
    await mkdir(path.dirname(kept), { recursive: true });
    await copyFile(new URL("../../tests/fixtures/sample-3page.pdf", import.meta.url), kept);
    void say(agent, lesson, { type: "text", text: "Read " + kept });
    turn = await agent.main();
    turn = await agent.say(turn, [{ tool: "pdf", input: { path: kept, question: "What is on page 1?" } }]);
    await agent.reply(turn.request, undefined, "I am reading it.");
    await agent.job("pdfReader");
    const address = "http://127.0.0.1:" + profile.port + "/__t3/";
    await stopServer(profile);
    await until(() => fetch(address + "hello").then(() => false, () => true), "the end of the server");
    const again = await start("claude-code", thread);
    await again.call("lesson_open", { lesson });
    await again.api("/api/activity");
    assert.match((await again.next({ job: await again.job("pdfReader") })).text, /What is on page 1\?/);
    console.log("Figures, demos and PDF: original workers, forced review, browser test, page pictures, delivery and restart passed.");
  });
}
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120" viewBox="0 0 200 120"><rect width="200" height="120" fill="white"/><rect x="40" y="20" width="80" height="80" fill="none" stroke="black"/></svg>';
const demo = '<!doctype html><html><body><input id="side" type="range"><p id="out"></p><script>side.oninput=()=>out.textContent="Area "+side.value**2;side.oninput()</script></body></html>';

export async function checkGraph(t3, chrome) {
  await withProfile(async start => {
    const agent = await start("claude-code");
    const launch = await agent.call("lesson_open", {});
    const { url, token, client } = (await agent.send("lesson_card"))._meta.learnharness;
    const form = new FormData();
    form.append("files", new File(["Area counts unit squares. Doubling a square's side quadruples its area. My cat is called Pixel."], "area.md", { type: "text/markdown" }));
    form.append("paths", "area.md");
    const imported = fetch(url + "api/graph/import", { method: "POST", body: form, headers: { "x-lh-t3": token, "x-lh-client": client } }).then(async res => ({ status: res.status, text: await res.text() }));
    const { held } = await until(async () => { const s = await allow(agent, "none", false); return s.held.length && s; }, "the import");
    assert.deepEqual(held, [{ key: "notes:claude-code", count: 1, title: "imported notes" }]);
    await allow(agent, "notes:claude-code");
    let { workers: [job] } = await agent.next();
    assert.equal(job.kind, "extractor");
    let work = await agent.next({ job: job.job });
    assert.match(work.text, /Area counts unit squares/);
    const schema = /\nsubmit_findings: [\s\S]*?\nSchema: (.*)/.exec(work.text)[1];
    const place = JSON.parse(schema).properties.propositions.items.properties;
    const findings = [{ id: "p1", name: "Area", statement: "Area counts unit squares." }, { id: "p2", name: "Quadratic growth", statement: "Doubling a square's side quadruples its area." }]
      .map(p => ({ ...p, ...(place.messageId ? { messageId: /\[([^\]]+)\]/.exec(work.text)?.[1] } : {}) }));
    const done = await agent.reply(work.request, [{ tool: "submit_findings", input: { propositions: findings, chains: [{ premises: ["p1"], conclusion: "p2" }] } }]);
    assert.match(done.text, /job is complete/);
    ({ workers: [job] } = await agent.next());
    assert.equal(job.kind, "auditor");
    work = await agent.next({ job: job.job });
    assert.doesNotMatch(work.text, /Pixel/, "the review never sees the source");
    assert.match((await agent.reply(work.request, [{ tool: "submit_review", input: { links: [] } }])).text, /job is complete/);
    const result = await imported;
    assert.equal(result.status, 200, result.text);
    assert.match(result.text, /"ok":true/);

    // Practice that starts from picked propositions, with the original practice tools.
    const graph = await agent.api("/api/graph");
    assert.equal(graph.propositions.length, 2);
    const { id } = await agent.api("/api/chats", { method: "POST", body: { title: "Practise area", kind: "practice",
      graphContext: { propositions: graph.propositions.map(({ id, name, statement }) => ({ id, name, statement })) } } });
    void say(agent, id, { type: "text", text: "Practise area" });
    let turn = await agent.next();
    assert.match(turn.text, /Doubling a square's side quadruples its area/);
    for (const name of ["problem", "conclude", "list_propositions", "query_sessions", "grep_sessions"]) assert.match(turn.text, new RegExp("\\n" + name + ": "));
    turn = await agent.next({ request: turn.request, calls: [{ tool: "grep_sessions", input: { pattern: "area" } }, { tool: "list_sessions", input: {} }, { tool: "query_sessions", input: { sql: "SELECT kind || ':' || title AS found FROM sessions" } }] }, "lesson_reply"); // a search starts its own process
    assert.match(turn.text, /RESULT OF grep_sessions:/);
    assert.match(turn.text, /RESULT OF list_sessions:[\s\S]*area/);
    assert.match(turn.text, /RESULT OF query_sessions:[\s\S]*practice:Practise area/);
    turn = await agent.reply(turn.request, [{ tool: "problem", input: { statement: "A side goes from 2 to 6. How does the area change?", mode: "composition", modelSolution: "SOLUTION nine times" } }]);
    assert.doesNotMatch(turn.text, /RESULT OF problem \(error\)/, turn.text);
    const problem = await lastCall(agent, id, "problem");
    assert(problem, "the problem is saved");
    void say(agent, id, { type: "thinking", problemCallId: problem.toolCallId ?? problem.id, text: "Three times the side, so nine times." });
    turn = await agent.next();
    assert.match(turn.text, /nine times/);

    const browser = await puppeteer.launch({ headless: true, executablePath: chrome });
    try {
      const lost = ["/client.js", "/app.css", "/boot.js", "/__t3/page?path=%2F"];
      const card = await openCard(t3, browser, agent, launch, lost);
      await card.has("CHAINS");
      assert.deepEqual(lost, []);
      // A browser opens at most six connections to one address. More open cards than that allows still work.
      for (const other of await Promise.all([1, 2, 3, 4].map(() => openCard(t3, browser, agent, launch)))) await other.has("CHAINS");
      await card.press("Chains");
      await card.has("1 chain · 2 nodes");
      // A narrow card keeps its sidebar.
      await card.page.evaluate(() => { document.querySelector("iframe").style.width = "700px"; });
      await delay(500);
      await until(() => card.frame.evaluate(() => {
        const link = [...document.querySelectorAll("a, button")].find(e => /create a new teaching session/i.test(e.innerText));
        const { left, top, width, height } = link.getBoundingClientRect();
        return link.contains(document.elementFromPoint(left + width / 2, top + height / 2));
      }), "the sidebar of a narrow card", 5000);
      assert.deepEqual(card.events.errors, []);
    } finally { await browser.close(); }
    // A different thread and provider can edit the same disposable graph.
    const other = await start("codex-mcp-client");
    await other.call("lesson_open", {});
    const ids = data => data.propositions.map(p => p.id).sort();
    assert.deepEqual(ids(await other.api("/api/graph")), ids(graph));
    await other.api("/api/graph/nodes/" + graph.propositions[0].id, { method: "DELETE" });
    assert.deepEqual(ids(await agent.api("/api/graph")), [graph.propositions[1].id]);
    console.log("Graph: import, extraction, review, practice and edits across providers passed.");
  });
}

export async function checkSettings(t3, chrome) {
  await withProfile(async (start, profile) => {
    const agent = await start("claude-code");
    const launch = await agent.call("lesson_open", {});
    // No key from this PC is used, and T3 is the only model offered.
    assert(!JSON.stringify(await agent.api("/api/keys")).includes('"source":"env"'));
    const models = await agent.api("/api/models");
    assert.deepEqual(models.models.map(m => [m.provider, m.id, m.cost, m.contextWindow]), [["t3", "agent", null, null]]);
    assert.deepEqual(models.providers.map(p => p.id), ["t3"]);
    for (const route of ["subscriptions", "%73ubscriptions", "custom-provider", "claude-code", "antigravity", "keys/OPENROUTER_API_KEY"]) await assert.rejects(agent.api("/api/" + route), / 403 /);

    // The original settings change what the agent is told.
    const segment = "prober/10-probe-doctrine.md";
    await agent.api("/api/settings/prompts/" + segment, { method: "PUT", body: { text: "OVERRIDE: speak like a carpenter." } });
    await agent.api("/api/settings/agent", { method: "PUT", body: { prompts: { [segment]: true } } });
    const { path: place } = (await agent.call("lesson_open", { topic: "Area" })).raw.structuredContent;
    const lesson = /chat_\w+/.exec(place)[0];
    void say(agent, lesson, { type: "text", text: "Area" });
    const turn = await agent.next();
    assert.match(turn.text, /OVERRIDE: speak like a carpenter\./);
    await agent.reply(turn.request, undefined, "Measure twice.");

    // All five plugins start, and one opens inside the card.
    const { plugins } = await agent.api("/api/plugins");
    const names = ["coding-questions", "drawing-pad", "flashcards", "rich-code-blocks", "session-notes"];
    assert.deepEqual(plugins.map(p => p.id).filter(id => names.includes(id)).sort(), names);
    for (const { id, enabled } of plugins) if (names.includes(id) && !enabled) await agent.api("/api/plugins/" + id, { method: "PUT", body: { enabled: true } });
    for (const p of (await agent.api("/api/plugins")).plugins) assert(!p.error, p.id + ": " + p.error);
    const browser = await puppeteer.launch({ headless: true, executablePath: chrome });
    try {
      const card = await openCard(t3, browser, agent, launch);
      await card.press("Settings");
      await card.press("Core plugins");
      await card.has("Flashcards");
      await card.page.keyboard.press("Escape");
      assert.deepEqual(card.events.errors, []);

      // A plugin's worker runs in the card, which has no origin.
      const { id, revision } = (await agent.api("/api/plugins")).plugins.find(p => p.id === "rich-code-blocks");
      const drawn = await card.frame.evaluate((base, query) => new Promise(resolve => {
        const worker = new Worker(new URL(base + "tex-worker.js" + query, location.href), { type: "module" });
        worker.onmessage = ({ data }) => resolve(data);
        worker.onerror = event => resolve({ error: "The worker did not start. " + event.message });
        worker.postMessage({ id: 1, source: "\\begin{tikzpicture}\\draw (0,0) -- (1,1);\\end{tikzpicture}", resourcesUrl: new URL(base + "tex/", location.href).href });
      }), "/api/plugins/" + id + "/assets/assets/", "?revision=" + revision);
      assert.match(drawn.svg ?? drawn.error, /^<svg/);

      // A plugin action that needs to know which lesson is open.
      const inLesson = await openCard(t3, browser, agent, await agent.call("lesson_open", { lesson }));
      await inLesson.has("Measure twice.");
      const prose = await until(() => inLesson.frame.evaluateHandle(() => [...document.querySelectorAll("p")].find(e => e.textContent.trim() === "Measure twice.")).then(h => h.asElement()), "the reply");
      await prose.click({ count: 3 });
      await inLesson.press("Add to Notes");
      await inLesson.press("Notes", "button[aria-label*=otes]");
      await until(() => inLesson.frame.evaluate(() => [...document.querySelectorAll("[contenteditable=true], textarea")].some(e => (e.value ?? e.innerText).includes("Measure twice."))), "the note");
      assert.deepEqual(inLesson.events.errors, []);
    } finally { await browser.close(); }

    // With file access limited to no folder at all, a lesson still reads the files attached to it, and no other.
    await agent.api("/api/settings/agent", { method: "PUT", body: { fileAccess: { restricted: true, folders: [] } } });
    const [mine, other] = ["attached1", "attached2"].map(id => path.join(profile.dir, "t3-files", id, "notes.md"));
    for (const file of [mine, other]) await agent.api("/__t3/attach?path=" + path.basename(path.dirname(file)) + "/notes.md", { method: "POST", body: "TEXT OF " + path.basename(path.dirname(file)) });
    void say(agent, lesson, { type: "text", text: "Read this." });
    const { request } = await agent.next();
    // The learner sends it while the agent works.
    await agent.api("/api/chats/" + lesson + "/steer", { method: "POST", body: { input: { type: "steer", id: "extra", text: "Read " + mine } } });
    const files = await agent.reply(request, [mine, other].map(file => ({ tool: "read", input: { path: file } })));
    assert.match(files.text, /TEXT OF attached1/);
    assert.doesNotMatch(files.text, /TEXT OF attached2/);
    await agent.reply(files.request, undefined, "Read.");
    // The refused path is in the lesson now. That gives no access to it.
    void say(agent, lesson, { type: "text", text: "Go on." });
    const refused = await agent.reply((await agent.next()).request, [{ tool: "read", input: { path: other } }]);
    assert.match(refused.text, /RESULT OF read \(error\)/);
    await agent.reply(refused.request, undefined, "I can't.");
    // Quoting that path in a message gives none either, because the file belongs to the lesson it was sent to first.
    const { id: second } = await agent.api("/api/chats", { method: "POST", body: { title: "Other" } });
    void say(agent, second, { type: "text", text: "Read " + mine });
    const quoted = await agent.reply((await agent.next()).request, [{ tool: "read", input: { path: mine } }]);
    assert.match(quoted.text, /RESULT OF read \(error\)/);
    await agent.reply(quoted.request, undefined, "I can't.");
    // Key files of a desktop app beside it and T3's own secrets stay closed without any limit too.
    await agent.api("/api/settings/agent", { method: "PUT", body: { fileAccess: { restricted: false, folders: [] } } });
    void say(agent, lesson, { type: "text", text: "Go on." });
    const t3Home = path.join(homedir(), ".t3");
    const keys = await agent.reply((await agent.next()).request, [fileURLToPath(new URL("../../auth.json", import.meta.url)), path.join(t3Home, "userdata/secrets/none"), path.join(t3Home, "userdata/attachments/none"), path.join(profile.dir, "t3-lock.sqlite")]
      .map(file => ({ tool: "read", input: { path: file } })));
    assert.deepEqual(keys.text.split("RESULT OF read").slice(1).map(text => text.includes("protected location")), [true, true, false, true]);
    await agent.reply(keys.request, undefined, "I can't.");
    // The server still holds its data folder after all this, also after a lesson searched through it.
    void say(agent, lesson, { type: "text", text: "Go on." });
    await writeFile(path.join(profile.dir, "find-me.txt"), "One harmless line.");
    const search = await agent.reply((await agent.next()).request, [{ tool: "grep", input: { pattern: "harmless line", path: profile.dir } }]);
    assert.match(search.text, /find-me\.txt:1: One harmless line/);
    await agent.reply(search.request, undefined, "I can't.");
    const lateLock = new DatabaseSync(path.join(profile.dir, "t3-lock.sqlite"));
    try { assert.throws(() => lateLock.exec("BEGIN EXCLUSIVE"), /locked/); } finally { lateLock.close(); }
    console.log("Settings: blocked keys and providers, prompt override, five plugins, their worker and their actions, and file access passed.");
  });
}
