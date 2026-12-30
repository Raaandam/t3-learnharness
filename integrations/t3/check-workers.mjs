// Offline checks for background work. Scripted clients stand in for T3 subagents, so no model runs.
// Each group uses its own profile and can run at the same time as the others.
import assert from "node:assert/strict";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const question = { question: "If a square's side doubles, what happens to its area?", options: [{ value: "two", label: "It doubles" },
  { value: "four", label: "It quadruples" }], correctAnswer: "four", explanation: "Two rows of two." };
const quiz = { tool: "quiz", input: { ...question, type: "check", nodeId: "area" } };

export async function openProfile() {
  const profile = randomUUID();
  const dir = fileURLToPath(new URL("dist/test-" + profile + "/", import.meta.url));
  const clients = [];
  async function connect(name = "provider-a") {
    const client = new Client({ name, version: "1" });
    await client.connect(new StdioClientTransport({ command: process.execPath, env: process.env,
      args: [fileURLToPath(new URL("server.mjs", import.meta.url)), "--test", profile] }));
    clients.push(client);
    const raw = (tool, args) => client.callTool({ name: tool, arguments: args }, undefined, { timeout: 30000 });
    const call = async (tool, args) => {
      const result = await raw(tool, args);
      assert(!result.isError, tool + " " + result.content[0].text.slice(0, 600));
      return result.structuredContent ?? JSON.parse(result.content[0].text);
    };
    const refused = async (tool, args, pattern) => {
      const result = await raw(tool, args);
      assert.equal(result.isError, true, tool);
      assert.match(result.content[0].text, pattern);
    };
    return { client, raw, call, refused, use: (job, tool, input) => raw("worker_tool", { job, tool, input }) };
  }
  const teacher = await connect();
  const { lesson } = await teacher.call("lesson_open", { topic: "Area" });
  const view = () => teacher.call("lesson_view", { lesson });
  const turn = async (calls, text) => teacher.call("lesson_turn", { lesson, expected: (await view()).revision, calls, text });
  const answer = async input => {
    const v = await view();
    return teacher.call("lesson_respond", { lesson, expected: v.revision, ticket: v.ticket, key: randomUUID(),
      input: { kind: "answer", call: v.pending.preparedQuestion.id, ...input } });
  };
  const automation = async (on, extract) => teacher.call("lesson_automation", { lesson, ticket: (await view()).ticket, on, extract });
  const issue = failed => teacher.call("lesson_workers", { lesson, failed });
  const correct = () => answer({ values: ["four"], confidence: 70 });
  /** Reach the teaching phase with an active plan. */
  async function teach() {
    await turn([{ tool: "probe", input: question }]);
    await correct();
    await turn([{ tool: "probe_done", input: { assessment: { strands: [{ strand: "Area", assessment: "Counts squares" }] } } }]);
    await turn([{ tool: "plan_init", input: { mermaid: "graph TD\nlength[Length] --> area[Area]" } }]);
  }
  const sql = (text, ...args) => {
    const db = new DatabaseSync(dir + "t3-v1.sqlite");
    try { return db.prepare(text).all(...args); } finally { db.close(); }
  };
  return { dir, lesson, teacher, connect, view, turn, answer, correct, automation, issue, teach, sql,
    async close() { await Promise.all(clients.map(c => c.close())); await rm(dir, { recursive: true, force: true, maxRetries: 5 }); } };
}
const text = result => { assert(!result.isError, result.content[0].text.slice(0, 600)); return result.content.map(c => c.text ?? "").join("\n"); };
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120" viewBox="0 0 200 120"><rect width="200" height="120" fill="white"/><rect x="40" y="20" width="80" height="80" fill="none" stroke="black"/></svg>';
export const demoHtml = '<!doctype html><html><body><input id="side" type="range"><p id="out"></p><script>side.oninput=()=>out.textContent="Area "+side.value**2;side.oninput()</script></body></html>';

/** Draw one figure and build one demo, the way a subagent would. */
export async function makeArtifacts(p) {
  await p.turn([{ tool: "visual", input: { brief: "A square" } }, { tool: "demo", input: { title: "Area", brief: "One slider" } }], "Two instruments are on their way.");
  const { workers } = await p.issue();
  assert.deepEqual(workers.map(w => w.kind), ["visual", "demo"]);
  const [figure, demo] = workers.map(w => w.job);
  // Separate processes, as in a provider that starts its own server for each subagent.
  const [artist, builder] = await Promise.all([p.connect(), p.connect()]);
  await Promise.all([(async () => {
    assert.match(text(await artist.raw("worker_start", { job: figure })), /visual maker[\s\S]*A square[\s\S]*write_svg/);
    assert.match(text(await artist.use(figure, "write_svg", { svg })), /Saved/);
    // Finishing without looking must be refused, exactly as in the original loop.
    const nudge = await artist.raw("worker_finish", { job: figure, text: "Done" });
    assert(nudge.content.some(c => c.type === "image" && c.mimeType.startsWith("image/")));
    assert.match(text(nudge), /without looking/);
    assert.match(text(await artist.raw("worker_finish", { job: figure, text: "A plain square." })), /job is complete/);
  })(), (async () => {
    assert.match(text(await builder.raw("worker_start", { job: demo })), /demo builder[\s\S]*One slider[\s\S]*blocks all network/);
    await builder.use(demo, "write_demo", { html: demoHtml.replace("<body>", '<body><script src="https://cdn.example.com/x.js"></script>') });
    assert.match(text(await builder.use(demo, "run_demo", {})), /FAILED/);
    await builder.use(demo, "write_demo", { html: demoHtml });
    assert.match(text(await builder.use(demo, "run_demo", { probe: "out.textContent" })), /PASSED[\s\S]*Area/);
    assert.match(text(await builder.raw("worker_finish", { job: demo, text: "Drag the slider." })), /job is complete/);
  })()]);
  assert.match((await p.issue()).next, /2 result\(s\) are ready/);
  const { results } = await p.teacher.call("lesson_context", { lesson: p.lesson, stateOnly: true });
  assert(results.some(r => r.includes("A plain square.")) && results.some(r => r.includes("Drag the slider.")));
  await p.turn([quiz], "Drag the slider and watch the area.");
  const v = await p.view();
  assert.deepEqual(v.artifacts.map(a => [a.kind, a.current]), [["visual", true], ["demo", true]]);
  assert.equal((await p.teacher.call("lesson_context", { lesson: p.lesson, stateOnly: true })).results.length, 0);
  return v;
}

export const groups = {
  async consent(p) {
    await p.teach();
    const research = { tool: "research", input: { question: "Is this right?" } };
    const v = await p.view();
    assert.equal(v.automation.active, false);
    await p.teacher.refused("lesson_turn", { lesson: p.lesson, expected: v.revision, calls: [research] }, /off for this lesson/);
    await p.teacher.refused("lesson_automation", { lesson: p.lesson, ticket: randomUUID(), on: true }, /Refresh/);
    await p.automation(true);
    await p.turn([research, quiz], "Let me check that.");
    assert.equal((await p.view()).pending.tool, "quiz");
    assert.match((await p.teacher.raw("lesson_show", { lesson: p.lesson })).content[0].text, /lesson_workers/);
    let { workers: [w] } = await p.issue();
    assert.equal((await p.issue()).workers.length, 0);
    const other = await p.connect("provider-b");
    await other.refused("worker_start", { job: w.job }, /different provider/);
    // One failure is retried. The second reaches the teacher as an honest failure.
    assert.equal((await p.issue({ job: w.job, reason: "error" })).workers[0].job, w.job);
    const helper = await p.connect();
    assert.match(text(await helper.raw("worker_start", { job: w.job })), /research specialist[\s\S]*Is this right\?[\s\S]*web_fetch[\s\S]*built-in web search/);
    await helper.refused("worker_start", { job: w.job }, /not available/);
    assert.match(text(await helper.use(w.job, "no_such_tool", {})), /not found/i);
    assert.match(text(await helper.raw("worker_finish", { job: w.job, text: "## Summary\nYes. [Source](https://example.com)" })), /job is complete/);
    await p.correct();
    const context = await p.teacher.call("lesson_context", { lesson: p.lesson, stateOnly: true });
    assert.match(context.results[0], /Research complete[\s\S]*example\.com/);
    // The learner turns work off while a job runs. The worker cannot save anything afterwards.
    await p.turn([research, quiz]);
    ({ workers: [w] } = await p.issue());
    await helper.raw("worker_start", { job: w.job });
    assert.equal((await p.automation(false)).active, false);
    await helper.refused("worker_finish", { job: w.job, text: "Late" }, /stopped/);
    await p.correct();
    assert.match((await p.teacher.call("lesson_context", { lesson: p.lesson, stateOnly: true })).results[0], /aborted/);
    // A usage limit stops everything for the lesson.
    await p.automation(true);
    await p.turn([research, research, quiz]);
    ({ workers: [w] } = await p.issue());
    assert.equal((await p.issue({ job: w.job, reason: "quota" })).workers.length, 0);
    let state = (await p.view()).automation;
    assert.equal(state.active, false);
    assert.match(state.reason, /usage limit/);
    // A worker that goes silent counts as cancelled.
    await p.correct();
    await p.automation(true);
    await p.turn([research, quiz]);
    ({ workers: [w] } = await p.issue());
    await helper.raw("worker_start", { job: w.job });
    p.sql("UPDATE jobs SET touched = 0 WHERE id = ?", w.job);
    state = (await p.view()).automation;
    assert.equal(state.active, false);
    assert.match(state.reason, /stopped before it finished/);
    // Moving to another provider needs a new opt-in.
    await p.automation(true);
    await other.call("lesson_open", { lesson: p.lesson });
    assert.match((await other.call("lesson_view", { lesson: p.lesson })).automation.reason, /different provider/);
    return "Opt-in, retry, learner stop, usage limit, silent worker and provider change passed.";
  },
  async graph(p) {
    await p.teach();
    await p.automation(true);
    const prose = "Area counts unit squares. A side of two gives two rows of two. ".repeat(110);
    await p.turn([quiz], prose);
    await p.correct();
    assert.equal((await p.view()).automation.jobs.length, 0);
    await p.turn([quiz], prose + " So doubling the side multiplies the area by four.");
    assert.equal((await p.view()).automation.jobs.length, 0);
    await p.correct();
    const last = "Both dimensions double. ";
    await p.turn([quiz], prose + last);
    // About 5,200 tokens are uncovered, so the original threshold of 4,096 is met.
    assert.deepEqual((await p.view()).automation.jobs, [{ kind: "extract", status: "queued" }]);
    async function extract(findings, links) {
      let { workers: [w] } = await p.issue();
      assert.equal(w.kind, "extract");
      const reader = await p.connect();
      let source = text(await reader.raw("worker_start", { job: w.job }));
      while (/worker_read with offset (\d+) before/.test(source.slice(-200))) {
        source += text(await reader.raw("worker_read", { job: w.job, offset: Number(/offset (\d+) before you continue/.exec(source.slice(-200))[1]) }));
      }
      const [passage] = /TEACHER \[([^\]]+)\] Area counts/.exec(source).slice(1);
      assert(!source.includes("Two rows of two."), "The extractor saw a grading key");
      const bad = await reader.use(w.job, "submit_findings", { propositions: [{ ...findings[0], messageId: "invented" }], chains: [] });
      assert.match(bad.content[0].text, /not a passage of THIS stretch/);
      assert.match(text(await reader.use(w.job, "submit_findings", { propositions: findings.map(f => ({ ...f, messageId: passage })),
        chains: findings[1] ? [{ premises: [findings[0].id], conclusion: findings[1].id }] : [] })), /job is complete/);
      ({ workers: [w] } = await p.issue());
      assert.equal(w.kind, "audit");
      const auditor = await p.connect();
      const brief = text(await auditor.raw("worker_start", { job: w.job }));
      assert(!brief.includes("TEACHER ["), "The auditor saw the source");
      assert(brief.includes("find_candidates") && brief.includes(findings[0].statement));
      assert.match(text(await auditor.use(w.job, "submit_review", { links: links(brief) })), /job is complete/);
      return source;
    }
    const area = { id: "p1", name: "Area", statement: "Area counts unit squares." };
    await extract([area, { id: "p2", name: "Quadratic growth", statement: "Doubling a square's side quadruples its area." }], () => []);
    const graph = await p.teacher.call("lesson_graph", { lesson: p.lesson });
    assert.equal(graph.propositions.length, 2);
    assert.equal(graph.chains.length, 1);
    // The rest of the uncovered lesson follows by itself, sees the first merge and links to it.
    assert.deepEqual((await p.view()).automation.jobs, [{ kind: "extract", status: "queued" }]);
    const second = await extract([{ ...area, statement: "Area is the number of unit squares." }], brief => [{ id: "p1", linkTo: /"(n_[a-f0-9]+)"/.exec(brief)[1] }]);
    assert.match(second, /THE GRAPH SO FAR/);
    const { automation } = await p.view();
    assert.equal(automation.propositions, 2);
    assert.equal(automation.uncoveredTokens, 0);
    assert.equal(automation.jobs.length, 0);
    await p.correct();
    await p.turn([quiz], "A short note.");
    assert.equal((await p.automation(true, true)).jobs[0].kind, "extract");
    return "Extraction threshold, anchors, separate audit, merge, linking and serial batches passed.";
  },
  async artifacts(p) {
    await p.teach();
    await p.automation(true);
    const v = await makeArtifacts(p);
    const [figure, demo] = await Promise.all(v.artifacts.map(a => p.teacher.call("lesson_artifact", { lesson: p.lesson, id: a.id })));
    assert.equal(figure.svg, svg);
    assert.equal(demo.html, demoHtml);
    return "Figure and demo workers, forced inspection, offline demo test and delivery passed.";
  },
  async files(p) {
    await p.teach();
    await p.automation(true);
    await mkdir(p.dir, { recursive: true });
    const { tinyPdf } = await import("../../tests/helpers/tiny-pdf.ts");
    const pdf = p.dir + "slides.pdf";
    await writeFile(pdf, tinyPdf([{ runs: [{ text: "Area counts unit squares", x: 72, y: 700, size: 24 }] }]));
    const missing = { lesson: p.lesson, expected: (await p.view()).revision, calls: [{ tool: "pdf", input: { path: p.dir + "none.pdf", question: "?" } }] };
    await p.teacher.refused("lesson_turn", missing, /no such file/);
    await p.turn([{ tool: "pdf", input: { path: pdf, question: "What does it say?" } },
      { tool: "visual", input: { brief: "Outline the text", pdf: { path: pdf, page: 1 } } }], "Reading your slide.");
    const { workers } = await p.issue();
    const [reader, artist] = await Promise.all([p.connect(), p.connect()]);
    await Promise.all([(async () => {
      const { job } = workers[0];
      assert.match(text(await reader.raw("worker_start", { job })), /PDF reading specialist[\s\S]*What does it say/);
      assert.match(text(await reader.use(job, "pdf_extract", { pages: "1" })), /Area/);
      assert.match(text(await reader.raw("worker_finish", { job, text: "It says Area (p. 1)." })), /job is complete/);
    })(), (async () => {
      const { job } = workers[1];
      const start = await artist.raw("worker_start", { job });
      assert(start.content.some(c => c.type === "image"));
      const [, w, h] = /follows: (\d+)×(\d+) px/.exec(text(start));
      const { LEARNER_IMAGE_HREF } = await import("../../src/core/learner-image-svg.ts");
      const marked = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><image href="${LEARNER_IMAGE_HREF}" x="0" y="0" width="${w}" height="${h}"/><rect x="10" y="10" width="50" height="30" fill="none" stroke="red"/></svg>`;
      assert.match(text(await artist.use(job, "write_svg", { svg: marked })), /Saved/);
      assert((await artist.use(job, "render_svg", {})).content.some(c => c.type === "image"));
      assert.match(text(await artist.raw("worker_finish", { job, text: "Outlined." })), /job is complete/);
    })()]);
    const { results } = await p.teacher.call("lesson_context", { lesson: p.lesson, stateOnly: true });
    assert(results.some(r => r.includes("Area (p. 1)")));
    await p.turn([quiz], "See the outline.");
    const [item] = (await p.view()).artifacts;
    const figure = await p.teacher.call("lesson_artifact", { lesson: p.lesson, id: item.id });
    assert(figure.photo && figure.svg.includes("data:image/"));
    return "PDF reading, PDF figure annotation and saved image snapshots passed.";
  },
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(groups);
  const results = await Promise.allSettled(names.map(async name => {
    const p = await openProfile();
    try { console.log(await groups[name](p)); } finally { await p.close(); }
  }));
  results.forEach((r, i) => { if (r.status === "rejected") console.error("FAILED " + names[i], r.reason); });
  process.exit(results.some(r => r.status === "rejected") ? 1 : 0);
}
