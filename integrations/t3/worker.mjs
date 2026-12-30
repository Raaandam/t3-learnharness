// Runs the original LearnHarness workers with a T3 subagent in place of the model call.
// The subagent reads the worker's instructions and calls its tools through MCP. The original
// loop still validates every call, returns tool results and decides when the work is done.
import { createFauxCore, fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-ai";
import { runExtractor, runAuditor, auditorPrompt } from "../../src/agent/subagents/extraction.ts";
import { proseView, sourceDigest } from "../../src/agent/subagents/extraction-contract.ts";
import { createJobRunner } from "../../src/agent/subagents/runner.ts";
import { prepareAuditorReview } from "../../src/agent/tools/graph.ts";
import { getGraph, mergeFindings } from "../../src/core/graph.ts";
import { settleGraphLayout } from "../../src/core/layout-settle.ts";
import { messageViewLines } from "../../src/core/coverage.ts";
import { failedOutputCallIds } from "../../src/core/native-messages.ts";
import { chatStore } from "../../src/store/chats.ts";
import { graphStore } from "../../src/store/graph.ts";
import { graphCoverage as coverage } from "../../src/store/coverage.ts";
import { headlessOverride, realHeadless, resolveChromeExecutablePath, runDemoOnPage } from "../../src/agent/subagents/headless.ts";
import { SILENT_MS } from "./queue.mjs";

const PAGE = 10000;
// T3 blocks network access inside the lesson card, so test demos under the same rule.
const POLICY = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; ' +
  'style-src \'unsafe-inline\'; img-src data: blob:; font-src data:; media-src data: blob:">';
// Use an installed Chrome. The original helper would download Electron on first use.
headlessOverride.current = { ...realHeadless, available: () => true, unavailableReason: () => null,
  async runDemo(html, options) {
    const executablePath = resolveChromeExecutablePath();
    if (!executablePath) throw new Error("No Chrome was found, so the demo can't be tested. Install Chrome or set CHROME_PATH.");
    const { default: puppeteer } = await import("puppeteer-core");
    const browser = await puppeteer.launch({ headless: true, executablePath, args: ["--disable-gpu"] });
    try {
      return await runDemoOnPage(await browser.newPage(), html.replace(/^(\s*<!doctype[^>]*>)?/i, start => start + POLICY), options);
    } finally { await browser.close(); }
  } };
const stopped = () => Object.assign(new Error("aborted"), { name: "AbortError" });

/** Alternates between one external worker and one original agent loop. */
class Session {
  #arrive; #reply; #seen = 0; #turn = Promise.resolve(); #idle;
  output = "";
  constructor(launch) {
    const faux = createFauxCore({});
    this.controller = new AbortController();
    this.engine = { model: faux.getModel(), streamFn: (model, context, options) => {
      faux.appendResponses([() => this.#ask(context, options?.signal)]);
      return faux.streamSimple(model, context, options);
    } };
    this.opening = this.#wait();
    // Start after the constructor returns so launch can use this session.
    queueMicrotask(() => launch(this).then(() => this.#arrive({ done: true }), error => this.#arrive({ error })));
  }
  #wait() {
    clearTimeout(this.#idle);
    return new Promise(resolve => { this.#arrive = resolve; });
  }
  #ask(context, signal) {
    return new Promise((resolve, reject) => {
      this.#reply = resolve;
      for (const s of [signal, this.controller.signal]) {
        if (s?.aborted) reject(stopped());
        s?.addEventListener("abort", () => reject(stopped()), { once: true });
      }
      this.#idle = setTimeout(() => this.controller.abort(), SILENT_MS);
      this.#idle.unref();
      this.#arrive({ messages: context.messages });
    });
  }
  /** Send the worker's next message and wait for what the loop says back. */
  send(message) {
    const next = this.#turn.then(async () => {
      if (!this.#reply) throw new Error("This job is already finished. End your task now.");
      const arrived = this.#wait();
      const reply = this.#reply;
      this.#reply = undefined;
      reply(message);
      return this.render(await arrived);
    });
    this.#turn = next.catch(() => {});
    return next;
  }
  render({ messages, done, error }) {
    if (error) throw error;
    if (done) return { done: true, content: [{ type: "text", text: "The job is complete. End your task and reply DONE." }] };
    const fresh = messages.slice(this.#seen).filter(m => m.role !== "assistant");
    this.#seen = messages.length;
    const blocks = fresh.flatMap(m => typeof m.content === "string" ? [{ type: "text", text: m.content }] : m.content);
    const tools = fresh.flatMap(m => m.toolsAdded ?? []);
    const text = blocks.filter(b => b.type === "text").map(b => b.text).join("\n\n") + (tools.length ?
      "\n\nTOOLS. Call each one with worker_tool, giving its name and an input that matches its schema.\n" +
      tools.map(t => "\n" + t.name + ": " + t.description + "\nSchema: " + JSON.stringify(t.parameters)).join("\n") : "");
    const images = blocks.filter(b => b.type === "image").map(({ data, mimeType }) => ({ type: "image", data, mimeType }));
    this.output = text;
    return { content: [this.page(0), ...images] };
  }
  page(offset) {
    const end = offset + PAGE;
    return { type: "text", text: this.output.slice(offset, end) +
      (end < this.output.length ? "\n\n[Incomplete. Call worker_read with offset " + end + " before you continue.]" : "") };
  }
}

async function extract(job, session, queue) {
  const r = chatStore.getChat(job.lesson);
  const batch = queue.batchOf(r, job.input.fps);
  if (!batch) return queue.complete(job, () => {});
  const failed = failedOutputCallIds(r.messages);
  const messages = batch.map(slot => slot.message);
  const graph = getGraph(graphStore);
  const prompt = [sourceDigest(graph, r.id), proseView(messages, r.title, failed)].filter(Boolean).join("\n\n");
  const findings = await runExtractor(session.engine, r.id, prompt, new Set(graph.nodes.map(n => n.id)),
    new Set(messages.filter(m => messageViewLines(m, m.id, failed).length).map(m => m.id)), session.controller.signal, () => {});
  const covered = batch.filter(slot => slot.tokens > 0).map(({ fp, tokens }) => ({ fp, tokens }));
  // A second subagent audits. It must not see the source, so the stages are separate jobs.
  await queue.complete(job, () => { queue.add(job.lesson, "audit", { findings, covered, fps: job.input.fps }); });
}

async function audit(job, session, queue) {
  const { findings, covered, fps } = job.input;
  const review = prepareAuditorReview({ chatStore, graphStore }, findings.propositions);
  const verdicts = await runAuditor(session.engine, job.lesson, auditorPrompt(findings, review.initialCandidates),
    session.controller.signal, () => {}, review.tools);
  await queue.complete(job, r => {
    const foldedAt = new Date().toISOString();
    mergeFindings(r.id, findings, verdicts, { chatStore, graphStore, coverage },
      { foldedAt, coverage: covered.map(slot => ({ chatId: r.id, ...slot, foldedAt })) });
    settleGraphLayout(graphStore);
    if (queue.batchOf(r, fps)) queue.add(r.id, "extract", { fps });
  });
}

async function specialist(job, session, queue) {
  let steer;
  const snapshots = [];
  const now = new Date().toISOString();
  let record = { id: job.id, kind: job.kind, chatId: job.lesson, toolCallId: job.call, input: job.input,
    status: "running", activity: "starting", createdAt: now, updatedAt: now };
  const jobStore = { getJob: () => record, updateJob: (_, patch) => (record = { ...record, ...patch }),
    findJobByToolCallId: () => record, listJobs: () => [record] };
  const runner = createJobRunner({ jobStore, engineFor: () => session.engine,
    // The image is saved with the result, inside the lesson's transaction.
    chatStore: { ...chatStore, saveImageSnapshot: (...args) => { snapshots.push(args); } },
    deliver: async message => { steer = message; } });
  await runner.runJob(job.id, job.input);
  session.controller.signal.throwIfAborted();
  if (!steer) throw new Error("The worker ended without a result.");
  await queue.complete(job, () => {
    for (const args of snapshots) chatStore.saveImageSnapshot(...args);
    return steer;
  });
}

const DEMO = "\n\nThe lesson card blocks all network access. Keep every script, style and image inline. Don't import from a CDN.";
const RESEARCH = "\n\nIf web_search reports a missing search key, use your own built-in web search for that query and web_fetch for the pages.";
const GUIDE = "You are a LearnHarness background worker. Everything below comes from the original worker. " +
  "Call its tools with worker_tool. Where it asks for a final message, send that message with worker_finish. " +
  "Don't use files, a shell or other tools. Continue until a result says the job is complete.\n\n";

export function createWorkers(queue) {
  const sessions = new Map();
  const find = job => {
    const entry = sessions.get(job);
    if (!entry) throw new Error("Call worker_start first.");
    try { queue.touch(job, entry.run); } catch (error) {
      entry.session.controller.abort();
      sessions.delete(job);
      throw error;
    }
    return entry.session;
  };
  async function settle(job, promise) {
    try {
      const result = await promise;
      if (result.done) sessions.delete(job.id);
      return { content: result.content };
    } catch (error) {
      sessions.delete(job.id);
      await queue.fail(job.id, job.lesson, "error", error.message.slice(0, 300));
      throw new Error("The job failed. " + error.message + " End your task and report this error.");
    }
  }
  return {
    async start(id, client) {
      const job = await queue.start(id, client);
      const work = { extract, audit }[job.kind] ?? specialist;
      const session = new Session(s => work(job, s, queue));
      sessions.set(id, { session, run: job.run, job });
      return settle(job, session.opening.then(first => {
        const result = session.render(first);
        if (result.done) return result;
        session.output = GUIDE + session.output + ({ research: RESEARCH, demo: DEMO }[job.kind] ?? "");
        return { content: [session.page(0), ...result.content.slice(1)] };
      }));
    },
    read: (id, offset) => ({ content: [find(id).page(offset)] }),
    tool(id, name, input) {
      const session = find(id);
      return settle(sessions.get(id).job, session.send(fauxAssistantMessage(fauxToolCall(name, input), { stopReason: "toolUse" })));
    },
    finish(id, text) {
      const session = find(id);
      return settle(sessions.get(id).job, session.send(fauxAssistantMessage(fauxText(text))));
    },
  };
}
