import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import puppeteer from "puppeteer-core";

const profile = randomUUID();
async function connect() {
  const client = new Client({ name: "learnharness-test", version: "1" });
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [fileURLToPath(new URL("server.mjs", import.meta.url)), "--test", profile],
  }));
  return client;
}
const question = { question: "If a square's side doubles, what happens to its area?",
  options: [{ value: "two", label: "It doubles" }, { value: "four", label: "It quadruples" }],
  correctAnswer: "four", explanation: "Two rows of two." };
const probe = { tool: "probe", input: question };
const probeDone = { tool: "probe_done", input: { assessment: { strands: [{ strand: "Area", assessment: "Counts unit squares" }] } } };
const plan = { tool: "plan_init", input: { mermaid: "graph TD\nlength[Length] --> area[Area]" } };
const quiz = { tool: "quiz", input: { ...question, type: "check", nodeId: "area" } };
export async function checkLesson(t3, chrome) {
  let client = await connect();
  const send = (name, args) => client.callTool({ name, arguments: args });
  const call = async (name, args) => {
    const result = await send(name, args);
    assert(!result.isError, name + " " + result.content[0].text.slice(0, 400));
    return result.structuredContent ?? JSON.parse(result.content[0].text);
  };
  let lesson;
  const refresh = () => call("lesson_view", { lesson });
  const turn = async (calls, text) => call("lesson_turn", { lesson, expected: (await refresh()).revision, calls, text });
  const request = (v, input) => ({ lesson, expected: v.revision, ticket: v.ticket, key: randomUUID(), input });
  const answer = async input => call("lesson_respond", request(await refresh(), input));
  const rejected = async (name, args) => assert.equal((await send(name, args)).isError, true, name);
  try {
    ({ lesson } = await call("lesson_open", { topic: "Area" }));
    let v = await refresh();
    assert.equal(v.phase, "probe");
    assert((await call("lesson_context", { lesson })).nextOffset > 0);
    await rejected("lesson_turn", { lesson, expected: 1, calls: [probeDone] });
    await turn([probe], "Count the tiles.");
    v = await refresh();
    assert(!JSON.stringify(v).includes("Two rows of two."));
    assert(!JSON.stringify(v).includes("correctIndices"));
    const choice = { kind: "answer", call: v.pending.preparedQuestion.id, confidence: 70, values: ["four"] };
    await rejected("lesson_respond", request(v, { ...choice, correct: true }));
    await rejected("lesson_respond", request(v, { ...choice, values: ["unknown"] }));
    await rejected("lesson_respond", request(v, { ...choice, call: "wrong" }));
    await rejected("lesson_turn", { lesson, expected: v.revision, calls: [probeDone] });
    if (chrome) await exerciseFrame(t3, chrome, client, lesson);
    else await answer(choice);
    v = await refresh();
    assert.equal(v.feedback.correct, true);
    assert.equal(v.feedback.confidence, 70);
    await turn([probeDone]);
    assert.equal((await refresh()).phase, "plan");
    await rejected("lesson_turn", { lesson, expected: (await refresh()).revision, calls: [quiz] });
    await turn([plan]);
    await turn([quiz, quiz], "Think about both dimensions.");
    const first = await refresh();
    assert.equal(first.phase, "teach");
    assert(first.pending.reveal);
    const req = request(first, { ...choice, call: first.pending.preparedQuestion.id, values: ["two"] });
    const [a, b] = await Promise.all([call("lesson_respond", req), call("lesson_respond", req)]);
    assert(a.repeated || b.repeated);
    assert.equal(a.revision, b.revision);
    assert.equal(a.feedback.correct, false);
    assert.notEqual(a.pending.preparedQuestion.id, req.input.call);
    await rejected("lesson_respond", { ...req, key: randomUUID() });
    await answer({ kind: "answer", call: a.pending.preparedQuestion.id, dontKnow: true, values: [] });
    await turn([{ tool: "explain", input: { nodeId: "area", type: "predict", question: "Why?", correctAnswer: "Two dimensions." } }], "Try a grid.");
    v = await refresh();
    await answer({ kind: "side", anchor: v.anchor, text: "How wide?" });
    const side = (await call("lesson_context", { lesson, stateOnly: true })).side;
    await call("lesson_turn", { lesson, expected: (await refresh()).revision, side: side.id, text: "Two tiles." });
    assert.equal((await refresh()).pending.preparedQuestion.id, v.pending.preparedQuestion.id);
    await answer({ kind: "answer", call: v.pending.preparedQuestion.id, text: "Rows and columns." });
    await turn([quiz], "Check the repaired reasoning.");
    const before = await refresh();
    const original = client;
    client = await connect();
    try {
      await rejected("lesson_view", { lesson });
      await call("lesson_open", { lesson });
      assert((await original.callTool({ name: "lesson_view", arguments: { lesson } })).isError);
    } finally { await original.close(); }
    v = await refresh();
    assert.deepEqual(v.pending, before.pending);
    assert.deepEqual(v.tree, before.tree);
    assert.notEqual(v.ticket, before.ticket);
    await answer({ ...choice, call: v.pending.preparedQuestion.id });
    assert.equal((await refresh()).feedback.correct, true);
    assert(!(await send("lesson_close", { lesson })).isError);
    await rejected("lesson_view", { lesson });
    console.log("Probe, plan, check, retry, side question, repair, resume and revoke passed.");
    ({ lesson } = await call("lesson_open", { topic: "Area drills", mode: "practice" }));
    const exercise = { tool: "problem", input: { mode: "recall", statement: "2 by 3?", modelSolution: "Six tiles." } };
    await turn([exercise]);
    const active = await refresh();
    assert(!JSON.stringify(active).includes("Six tiles."));
    await answer({ kind: "thinking", call: active.problem.id, text: "Six" });
    await turn([{ tool: "conclude", input: { outcome: "solved", verdict: "Correct", rung: null, missClass: null, retest: false } }]);
    assert.equal((await refresh()).conclusion.solution, "Six tiles.");
    await answer({ kind: "next" });
    await turn([exercise]);
    assert.equal((await call("lesson_list", {})).length, 2);
    console.log("Practice, commitment, next problem and separate lesson records passed.");
  } finally { await client.close(); }
}

/** Mount the built card in T3's own host code and sandbox policy. */
async function mountCard(t3, chrome, client, lesson, declined = () => false) {
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(7000);
  const errors = [], sent = [];
  page.on("pageerror", e => { errors.push(e.message); console.error(e.message.slice(0, 200)); });
  await page.setRequestInterception(true);
  page.on("request", req => req.abort());
  const show = (await client.listTools()).tools.find(t => t.name === "lesson_show");
  const uri = t3.mcpAppToolResourceUri(show._meta);
  const launch = await client.callTool({ name: show.name, arguments: { lesson } });
  const html = (await client.readResource({ uri })).contents[0].text;
  assert(Buffer.byteLength(html) < t3.MCP_APP_MAX_HTML_BYTES);
  const host = t3.makeMcpAppHost({
    app: { attachmentId: "test", server: "learnharness", tool: show.name, resourceUri: uri },
    hostVersion: "offline", hostContext: () => ({ theme: "light", displayMode: "inline" }),
    post: m => page.evaluate(data => document.querySelector("iframe").contentWindow.postMessage(data, "*"), m),
    callTool: async params => {
      if (declined(params.name)) throw new Error("Declined");
      return client.callTool(params);
    },
    sendMessage: async text => { sent.push(text); }, onSizeChanged() {},
  });
  host.setToolCall({ arguments: { lesson }, result: launch });
  await page.exposeFunction("relay", msg => host.receive(msg));
  await page.evaluate(doc => {
    const frame = document.createElement("iframe");
    frame.sandbox = "allow-scripts allow-forms";
    frame.width = 680;
    frame.height = 1100;
    window.addEventListener("message", e => {
      if (e.source === frame.contentWindow && e.data?.jsonrpc === "2.0") window.relay(e.data);
    });
    frame.srcdoc = doc;
    document.body.append(frame);
  }, t3.injectMcpAppCsp(html));
  const frame = await (await page.$("iframe")).contentFrame();
  const waitForText = text => frame.waitForFunction(t => document.body.innerText.includes(t), {}, text)
    .catch(async err => { console.error(await frame.evaluate(() => document.body.innerText.slice(-900))); throw err; });
  return { browser, page, frame, host, sent, errors, waitForText };
}

/** The opt-in control, a figure and an interactive demo inside the card. */
export async function checkArtifacts(t3, chrome, screenshot) {
  const { openProfile, makeArtifacts } = await import("./check-workers.mjs");
  const p = await openProfile();
  let card;
  try {
    await p.teach();
    card = await mountCard(t3, chrome, p.teacher.client, p.lesson);
    await card.frame.waitForSelector("summary::-p-text(Background work)");
    await card.frame.click("summary::-p-text(Background work)");
    await card.frame.click("button::-p-text(Turn on for this lesson)");
    await card.waitForText("Turn off");
    assert.deepEqual(card.errors, []);
    await card.browser.close();
    assert.equal((await p.view()).automation.active, true);
    await makeArtifacts(p);
    card = await mountCard(t3, chrome, p.teacher.client, p.lesson);
    await card.frame.waitForSelector('img[alt="Figure"]');
    assert(await card.frame.$eval('img[alt="Figure"]', async img => { await img.decode(); return img.naturalWidth > 0; }));
    const demo = await (await card.frame.waitForSelector("iframe")).contentFrame();
    await demo.waitForFunction(() => document.querySelector("#out")?.textContent === "Area 2500");
    await demo.$eval("#side", el => { el.value = 3; el.dispatchEvent(new Event("input")); });
    await demo.waitForFunction(() => document.querySelector("#out").textContent === "Area 9");
    if (screenshot) await card.page.screenshot({ path: screenshot, fullPage: true });
    assert.deepEqual(card.errors, []);
    console.log("Opt-in control, figure and working demo passed inside the T3 host and sandbox.");
  } finally {
    await card?.browser.close();
    await p.close();
  }
}

async function exerciseFrame(t3, chrome, client, lesson) {
  let allowed = false;
  const { browser, page, frame, host, sent, errors, waitForText } =
    await mountCard(t3, chrome, client, lesson, name => !allowed && name === "lesson_respond");
  try {
    await frame.waitForSelector("button[data-kbdrow]");
    await frame.click("button[data-kbdrow]::-p-text(quadruples)");
    await frame.evaluate(() => {
      const el = document.querySelector('input[type="range"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, "70");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await frame.focus('[data-testid="thinking-field"] :is(textarea,[contenteditable="true"])');
    await page.keyboard.type("Two rows");
    await frame.click('[data-testid="thinking-field"] button[type="submit"]');
    await waitForText("Declined");
    allowed = true;
    await frame.click('[data-testid="thinking-field"] button[type="submit"]');
    await waitForText("Correct");
    assert.equal(sent.length, 0);
    await frame.click("button::-p-text(Continue in T3)");
    await frame.waitForFunction(() => document.body.innerText.includes("Sent to T3"));
    assert.equal(sent.length, 1);
    assert(sent[0].includes(lesson));
    assert(!sent[0].includes("Two rows"));
    await host.teardown();
    assert.deepEqual(errors, []);
    console.log("T3 host, sandbox, original controls, denied save, retry and one approved continuation passed.");
  } finally { await browser.close(); }
}
