// Puts T3 agents in the place of a model API. The original LearnHarness code makes a model
// request, the relay hands it to an agent through MCP, and the agent's reply goes back as the
// model's response. LearnHarness still picks the tools, checks every call and grades answers.
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { createFauxCore, fauxAssistantMessage, fauxText, fauxToolCall, getCurrentTools } from "@earendil-works/pi-ai";

// Bytes an agent gets at once. Antigravity moves anything above 10,240 bytes to a file.
const pageOf = name => /codex|claude/i.test(name) ? 30_000 : 9000;
const BETWEEN = 8000; // time an agent may take to call lesson_next again
const MINUTE = 60_000;
// Work that belongs to no lesson shares one choice per kind and provider.
const SHARED = { notes: "imported notes", plugins: "plugins" };
const sharedTitle = key => SHARED[key.split(":")[0]];

const OWN = "Don't use files, a shell or web tools of your own for this. You may only open a file that holds a LearnHarness result or its picture.";
const GUIDE = {
  main: "You are the model inside the original LearnHarness app. The instructions below define your role for this lesson. " +
    "Answer with lesson_reply: put what the learner should read in text and each tool call in calls. " +
    "Only the tools listed below exist for this lesson. The learner reads your text in the lesson card, so don't repeat it in the T3 chat. " +
    "Never answer a question for the learner. " + OWN,
  side: "You are a LearnHarness helper that answers one side question. Everything you may know about the lesson is below. " +
    "Answer with lesson_reply. Don't look anything up and don't use other tools.",
  worker: "You are a LearnHarness background worker. Everything below comes from the original worker. " +
    "Call its tools through calls in lesson_reply. Send its final message in text. " +
    OWN + " Continue until a result says the job is complete.",
};
const RESEARCH = "One exception: if web_search reports a missing search key, don't report that search is unavailable. " +
  "Use your own built-in web search for that query and web_fetch for the pages.";
const OFF = "Background work is off. Turn it on for this lesson and try again.";
const COMPLETE = "The job is complete. End your task and reply DONE.";
const isSummary = lane => lane.kind === "worker" && lane.foreground;

const encoder = new TextEncoder();
const stopped = () => Object.assign(new Error("Stopped."), { name: "AbortError" });
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("base64");
const blocksOf = content => typeof content === "string" ? [{ type: "text", text: content }] : content ?? [];
const fingerprint = ({ role, content, sections, toolsAdded, toolsRemoved, toolName, isError }) =>
  hash([role, content, sections, toolsAdded, toolsRemoved, toolName, isError]);

function describe(message, images) {
  const text = blocksOf(message.content).map(b => {
    if (b.type === "text") return b.text;
    if (b.type === "toolCall") return "[called " + b.name + " with " + JSON.stringify(b.arguments) + "]";
    if (b.type !== "image") return "";
    images.push({ type: "image", data: b.data, mimeType: b.mimeType });
    return "[image " + images.length + ", attached to this result]";
  }).filter(Boolean).join("\n\n");
  if (message.role === "assistant") return "YOU, EARLIER:\n" + text;
  if (message.role === "toolResult") return "RESULT OF " + message.toolName + (message.isError ? " (error)" : "") + ":\n" + text;
  if (message.role !== "system") return "INPUT:\n" + text;
  const parts = [text];
  for (const [name, section] of Object.entries(message.sections ?? {}))
    parts.push(section === null ? "[The section " + name + " no longer applies.]" : section);
  if (message.toolsRemoved?.length) parts.push("These tools are no longer available: " + message.toolsRemoved.map(t => t.name).join(", "));
  if (message.toolsAdded?.length) parts.push("TOOLS. Call them through calls in lesson_reply, with an input that matches the schema.\n" +
    message.toolsAdded.map(t => "\n" + t.name + ": " + t.description + "\nSchema: " + JSON.stringify(t.parameters)).join("\n"));
  return "INSTRUCTIONS:\n" + parts.filter(Boolean).join("\n\n");
}

const record = value => value && typeof value === "object" && !Array.isArray(value) ? value : {};
/** What a file of saved choices holds. A missing or damaged file holds none. */
export function readRecord(file) {
  try { return record(JSON.parse(readFileSync(file, "utf8"))); } catch { return {}; }
}

export class Relay {
  #file; #titleOf; #silent; #idle;
  #clients = new Map(); // one per open T3 thread: { id, state, since, idleSince, sessions }
  #notes = new Map(); // client -> something its agent should do next
  #names = new Map(); // client -> its provider, also while it is away
  #owners = new Map(); // lesson -> client. Saved, because LearnHarness resumes unfinished work of every lesson after a restart.
  #origin = new AsyncLocalStorage(); // the client whose card or panel made the current call
  #last; // the client the learner used last
  #asked = new Map(); // client -> the waiting requests for which a card asked T3 to continue
  #runs = new Map(); // run id -> background run
  #lanes = new Map(); // one conversation with one agent
  #automation = {};
  #listeners = new Set();
  #timer; #limit;

  /** file keeps the learner's choices about background work and the thread of each lesson. limit is how many workers may run at once. */
  constructor({ file, titleOf, limit = () => 8, silentMs = 10 * MINUTE, idleMs = 10 * MINUTE }) {
    this.#file = file;
    this.#titleOf = titleOf;
    this.#limit = limit;
    this.#silent = silentMs;
    this.#idle = idleMs;
    const saved = readRecord(file);
    const choices = record(saved.threads ? saved.choices : saved); // earlier versions kept only the choices
    this.#automation = Object.fromEntries(Object.entries(choices).map(([key, choice]) => [key, { ...record(choice), on: choice?.on === true }]));
    this.#owners = new Map(Object.entries(record(saved.threads)));
    this.#timer = setInterval(() => this.#sweep(), Math.min(silentMs / 4, MINUTE / 2)).unref();
  }

  /**
   * Run what a card or panel asked for. Work without a lesson that starts in it stays with its client.
   * Work on a lesson moves the lesson to this client, but only once the original accepts it.
   */
  for(client, work, key) {
    const call = { client, key }, result = this.#origin.run(call, work);
    return key ? result.then(response => {
      if (response.ok) this.#accept(call);
      call.key = undefined;
      return response;
    }) : result;
  }
  #accept(call) {
    if (call.key) this.own(call.client, call.key);
    call.key = undefined;
  }

  // What LearnHarness calls.

  stream = (model, context, options) => {
    const faux = createFauxCore({ provider: model.provider, api: model.api });
    // A plugin can list tools and still ask for an answer without them.
    const messages = options?.toolChoice === "none" ? context.messages.map(m => ({ ...m, toolsAdded: undefined, toolsRemoved: undefined })) : context.messages;
    faux.appendResponses([() => this.#ask(messages, options)]);
    return faux.streamSimple(model, context, options);
  };
  runOpened(run) { this.#runs.set(run.runId, run); }
  runClosed({ runId }) {
    this.#runs.delete(runId);
    this.#close(this.#lanes.get(runId));
  }

  #ask(messages, options) {
    const run = this.#runs.get(options?.sessionId);
    const lesson = !run && /^chat_/.test(options?.sessionId ?? "") ? options.sessionId : undefined;
    const id = lesson ?? run?.runId ?? options?.sessionId ?? randomUUID();
    const owned = lesson ?? (/^chat_/.test(run?.sourceId ?? "") ? run.sourceId : undefined);
    const call = this.#origin.getStore();
    if (owned && call?.key === owned) this.#accept(call); // the original already works on it
    let lane = this.#lanes.get(id);
    // Work of a lesson waits for the lesson's own thread, whoever's request started it.
    const from = owned ? undefined : call?.client ?? this.#last, shared = owned ? undefined : run?.sourceId ? "notes" : "plugins";
    if (!lane) this.#lanes.set(id, lane = { id, known: !!run, role: run?.role, from, shared, key: owned ?? shared + ":" + this.#names.get(from),
      kind: lesson ? "main" : run?.role === "sideQuestion" ? "side" : "worker",
      // The learner asked for these, or the lesson can't continue without them, as with a history summary.
      foreground: !!lesson || run?.role === "sideQuestion" || !!run?.foreground, seen: [], touched: Date.now() });
    // A review holds a lock that every other lesson's graph work waits for, so it never waits for permission.
    const refused = lane.stopped ?? (lane.role === "auditor" && !this.#allowed(lane) ? OFF : undefined);
    return new Promise((resolve, reject) => {
      if (options?.signal?.aborted) return reject(stopped());
      if (refused) return reject(new Error(refused));
      const request = { id: randomUUID(), messages };
      const settle = finish => value => {
        if (lane.request === request) lane.request = lane.output = undefined;
        options?.signal?.removeEventListener("abort", abort);
        finish(value);
        this.#changed();
      };
      const abort = () => { request.reject(stopped()); this.#forget(lane); };
      request.resolve = settle(resolve);
      request.reject = settle(reject);
      options?.signal?.addEventListener("abort", abort, { once: true });
      lane.request = request;
      this.#changed();
    });
  }

  // What the lesson card calls.

  /** The learner used this thread's card or panel. */
  own(client, key) {
    this.#last = client;
    if (!key) return;
    const moved = this.#owners.get(key) !== client;
    let reclaimed = false;
    for (const lane of this.#lanes.values()) {
      if (lane.key !== key || !lane.foreground || lane.kind === "main" || !lane.client || lane.client === client) continue;
      if (!moved && lane.issued) continue;
      Object.assign(lane, { client: undefined, issued: false, seen: [] });
      reclaimed = true;
    }
    if (moved) {
      this.#owners.set(key, client);
      this.#save();
    } else if (reclaimed) this.#changed();
    this.#suits(key, client);
  }
  /** A card or panel shows this lesson. Only looking never takes it from a thread that is there or from another provider. */
  show(client, key) {
    if (this.#clients.has(this.#owners.get(key))) return;
    const choice = this.#automation[key];
    if (!(choice?.on && choice.provider && choice.provider !== this.#names.get(client))) return this.own(client, key);
    // The lesson takes no message before its history summary is done, so this thread can do that already. The choice stays as it is.
    for (const lane of this.#lanes.values()) if (lane.key === key && isSummary(lane) && !lane.issued) lane.client = client;
    this.#changed();
  }
  /** Ask this thread's agent to do something outside the lesson. */
  note(client, text) {
    this.#notes.set(client, { id: randomUUID(), text });
    this.#changed();
  }
  /** A thread can show several cards. Only the first one asks T3 to continue, once per request. */
  claim(client, id) {
    const { ready } = this.status(client), asked = (this.#asked.get(client) ?? []).filter(other => ready.includes(other));
    if (!ready.includes(id) || asked.includes(id)) return false;
    this.#asked.set(client, [...asked, id]);
    return true;
  }
  automate(client, key, on) {
    if (on && /^chat_/.test(key)) this.own(client, key); // the helpers start in the thread where the learner allowed them
    if (on) this.#automation[key] = { on: true, provider: this.#names.get(client) };
    else this.#off(key, OFF, false);
    this.#save();
  }
  status(client) {
    const { state = "away", since } = this.#clients.get(client) ?? {}, name = this.#names.get(client);
    const held = {};
    for (const lane of this.#waiting(client)) if (!this.#allowed(lane)) held[lane.key] = (held[lane.key] ?? 0) + 1;
    // What the conversation's agent has to do next. Helpers that run need nothing from it.
    const ready = [...this.#waiting(client).filter(l => l.kind === "main"), ...this.#startable(client)].map(l => l.request.id);
    if (this.#notes.has(client)) ready.unshift(this.#notes.get(client).id);
    // The graph work of every lesson waits for a review, also for one of another thread where no agent is active.
    const review = [...this.#lanes.values()].find(l => l.role === "auditor" && l.request && !l.issued && this.#clientOf(l) !== client && this.#idles(this.#clientOf(l)));
    return { agent: name, state, since, blocked: review && (review.shared ? "Graph updates wait for " + sharedTitle(review.key) + ". Open the T3 thread that started this."
      : "Graph updates wait for \"" + this.#titleOf(review.key) + "\". Continue that lesson to finish them."), connected: this.#clients.has(client),
      ready, automation: this.#automation, shared: Object.entries(SHARED).map(([kind, title]) => [kind + ":" + name, "for " + title]),
      held: Object.entries(held).map(([key, count]) => ({ key, count, title: sharedTitle(key) ?? this.#titleOf(key) })) };
  }
  refreshLimit() { this.#changed(); }
  subscribe(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  // What T3 agents call.

  /** T3 can end a thread's session and start it again later. The thread keeps its ID and its lessons. */
  connect(id, name) {
    const changed = this.#names.has(id) && this.#names.get(id) !== name;
    const agent = (changed ? undefined : this.#clients.get(id)) ?? { id, state: "away", since: Date.now(), sessions: 0 };
    this.#clients.set(id, Object.assign(agent, { sessions: agent.sessions + 1 }));
    this.#names.set(id, name);
    this.#last ??= id;
    const ofThread = lane => (lane.client ?? lane.from) === id;
    for (const lane of this.#lanes.values()) {
      if (isSummary(lane) && !lane.issued && this.#owners.get(lane.key) === id) lane.client = undefined;
      if (!lane.shared) continue;
      lane.from ??= id; // it started before any thread was there
      if (ofThread(lane)) lane.key = lane.shared + ":" + name;
    }
    // The thread can have changed its provider. Then this stops the helpers of its lessons.
    for (const [key, owner] of this.#owners) if (owner === id) this.#suits(key, id);
    if (changed) {
      for (const lane of [...this.#lanes.values()].filter(ofThread)) {
        if (lane.shared && (lane.issued || lane.role === "auditor")) this.#halt(lane, "This T3 thread changed its provider.");
        else this.#restart(lane);
      }
      Object.assign(agent, { lesson: undefined, idleSince: undefined });
      this.#state(agent, "away"); // what the old agent was doing says nothing about the new one
    }
    this.#changed();
    return () => {
      if (this.#clients.get(id) !== agent || --agent.sessions) return;
      this.#clients.delete(id);
      if (this.#last === id) this.#last = [...this.#clients.keys()].at(-1) ?? id;
      // The next session of this thread starts without the history this one had.
      for (const lane of this.#lanes.values()) if (lane.client === id) this.#restart(lane);
      this.#changed();
    };
  }

  #restart(lane) {
    // A visiting thread can resume a summary while the original thread is away.
    if (!isSummary(lane) || this.#clients.has(this.#owners.get(lane.key))) lane.client = undefined;
    lane.issued = false;
    lane.seen = [];
  }

  /** After a thread changed its provider, the old agent can still be there for a moment. */
  verify(client, name) {
    if (name && name !== this.#names.get(client)) throw new Error("Another agent works in this T3 thread now. End your turn.");
  }

  /** Wait for the next request. A worker passes its job. */
  async next(client, { job, full, wait, signal }) {
    if (job) {
      const lane = this.#lane(client, job);
      if (full) lane.seen = [];
      return lane.request ? this.#deliver(client, lane) : this.#follow(client, lane, wait, signal);
    }
    const agent = this.#agent(client);
    if (full) for (const lane of this.#lanes.values()) if (lane.kind === "main" && this.#clientOf(lane) === client) lane.seen = [];
    // A slow agent goes on with its ten minutes. One that comes back later starts new ones.
    if (agent.state === "away" && Date.now() - agent.since > MINUTE) agent.idleSince = undefined;
    this.#state(agent, "listening");
    const began = agent.idleSince ?? Date.now();
    let result;
    try {
      const name = this.#names.get(client);
      result = await this.#until(() => { this.verify(client, name); return this.#pick(client); }, Math.max(0, Math.min(wait, began + this.#idle - Date.now())), signal);
      if (result) {
        agent.idleSince = undefined;
        return result;
      }
      agent.idleSince = began;
      if (Date.now() - began < this.#idle)
        return result = { text: "The learner has not answered yet. Call lesson_next again now. A later result says when to end your turn." };
      return { text: "The learner is away. End your turn without a message. Their next answer will start a new turn." };
    } finally {
      const { idleSince } = agent;
      this.#state(agent, !result ? "away" : idleSince ? "listening" : "working");
      if (!result) agent.idleSince = undefined;
      // An agent that was told to wait again but doesn't has ended its turn.
      const { since } = agent;
      if (result && idleSince) setTimeout(() => {
        if (agent.since !== since || agent.state !== "listening") return;
        this.#state(agent, "away");
      }, BETWEEN).unref();
    }
  }

  async reply(client, { request, text = "", calls = [], wait, signal }) {
    const lane = [...this.#lanes.values()].find(l => l.request?.id === request);
    if (!lane) return { text: "That request was stopped, so nothing was saved. The lesson agent calls lesson_next now. A helper ends its task." };
    if (this.#clientOf(lane) !== client) throw new Error("This request belongs to another T3 thread.");
    if (!text.trim() && !calls.length) throw new Error("Send text, calls or both.");
    const tools = new Set(getCurrentTools(lane.request.messages).map(t => t.name));
    const unknown = calls.find(call => !tools.has(call.tool));
    if (unknown) throw new Error("There is no tool named " + unknown.tool + ". Available: " + ([...tools].join(", ") || "none") + ".");
    const message = fauxAssistantMessage([...(text.trim() ? [fauxText(text)] : []), ...calls.map(({ tool, input }) => fauxToolCall(tool, input))],
      { stopReason: calls.length ? "toolUse" : "stop" });
    lane.seen = lane.request.messages.map(fingerprint);
    lane.own = hash(message.content);
    lane.touched = Date.now();
    lane.request.resolve(message);
    return lane.kind === "main" ? this.next(client, { wait, signal }) : this.#follow(client, lane, wait, signal);
  }

  read(client, request, offset) {
    const lane = [...this.#lanes.values()].find(l => l.request?.id === request && this.#clientOf(l) === client);
    if (!lane?.output) throw new Error("This request no longer needs an answer.");
    lane.touched = Date.now();
    return { request, text: this.#page(client, lane, offset) };
  }

  /** A worker could not finish. */
  stop(client, job, reason, detail) {
    const lane = this.#lanes.get(job);
    const saved = { text: "Saved. Call lesson_next." };
    // The lesson's agent reports this, so it must go on. Another report, the learner or the time limit can have stopped the job before.
    if (!lane || lane.kind === "main" || lane.stopped) return saved;
    if (this.#clientOf(lane) !== client) throw new Error("This job belongs to another T3 thread. Call lesson_next.");
    if (!this.#allowed(lane)) return saved;
    if (reason === "error" || lane.foreground) this.#halt(lane, detail);
    else this.#off(lane.key, { quota: "Background work stopped at a usage limit. ", cancelled: "A background worker was cancelled. ",
      provider: "The provider was not available for background work. " }[reason] + detail);
    this.#save();
    return saved;
  }

  #pick(client) {
    const note = this.#notes.get(client);
    if (note) {
      this.#notes.delete(client);
      return { text: note.text };
    }
    const jobs = this.#startable(client);
    if (jobs.length) {
      for (const lane of jobs) Object.assign(lane, { issued: true, client, touched: Date.now() });
      return { workers: jobs.map(({ id, role, kind, foreground }) => ({ job: id, kind: kind === "side" ? "side question" : foreground ? "history summary" : role ?? "plugin",
        prompt: "You are a LearnHarness helper. Call the LearnHarness MCP tool lesson_next with job " + id +
          ". Follow what it returns and answer with lesson_reply until a result says the job is complete. Then reply DONE. " +
          "If a call says to end the task, reply with that message." })) };
    }
    const main = this.#waiting(client).find(l => l.kind === "main");
    return main && this.#deliver(client, main);
  }
  #waiting(client) { return [...this.#lanes.values()].filter(l => l.request && this.#clientOf(l) === client); }
  /** Jobs that may start now, as many as the learner's limit leaves room for. */
  #startable(client) {
    let free = this.#limit() - [...this.#lanes.values()].filter(l => l.issued && !l.foreground && !l.stopped).length;
    return this.#waiting(client).filter(l => l.kind !== "main" && !l.issued && this.#allowed(l) && (l.foreground || free-- > 0))
      .slice(0, 15); // Antigravity moves a result above 10,240 bytes to a file. The next call starts the rest.
  }

  /** Wait for what the original loop says after a helper's reply. */
  async #follow(client, lane, wait, signal) {
    // LearnHarness announces every run of several steps. Anything else is a single request of a plugin.
    if (!lane.known && !lane.request) this.#close(lane);
    const name = this.#names.get(client);
    const done = () => {
      // The job can also have moved to another thread with its lesson.
      if (lane.closed || lane.stopped || lane.client !== client) return { done: true, text: COMPLETE };
      this.verify(client, name);
      return lane.request && this.#deliver(client, lane);
    };
    return await this.#until(done, wait, signal) ?? { text: "The tool is still running. Call lesson_next with job " + lane.id + " now." };
  }

  #deliver(client, lane) {
    const agent = this.#clients.get(client);
    // An agent that comes back from another lesson gets this one in full, so it can't mix them up.
    if (lane.client !== client || lane.kind === "main" && agent && agent.lesson !== lane.id) Object.assign(lane, { client, seen: [] });
    if (lane.kind === "main" && agent) agent.lesson = lane.id;
    const { request } = lane;
    const prints = request.messages.map(fingerprint);
    let common = 0;
    while (common < lane.seen.length && lane.seen[common] === prints[common]) common++;
    const fresh = request.messages.slice(common);
    if (common && fresh[0]?.role === "assistant" && hash(fresh[0].content) === lane.own) fresh.shift();
    const images = [];
    lane.output = [
      ...(common ? [] : [GUIDE[lane.kind], ...(lane.role === "researcher" && !lane.foreground ? [RESEARCH] : [])]),
      ...(common && common < lane.seen.length ? ["LearnHarness replaced part of the earlier history. What follows takes its place."] : []),
      ...fresh.map(m => describe(m, images)),
    ].join("\n\n");
    lane.touched = Date.now();
    this.#changed();
    return { request: request.id, kind: lane.kind, ...(lane.kind === "main" ? { lesson: lane.id } : {}), text: this.#page(client, lane, 0), images };
  }
  #page(client, lane, offset) {
    // Offsets count characters. encodeInto stops before a character that doesn't fit.
    const end = offset + encoder.encodeInto(lane.output.slice(offset), new Uint8Array(pageOf(this.#names.get(client)))).read;
    // Some agents keep only the end of a long result, so the ID comes again here.
    return lane.output.slice(offset, end) + (end < lane.output.length
      ? "\n\n[Incomplete. Call lesson_read with request " + lane.request.id + " and offset " + end + " before you reply.]"
      : "\n\n[End of request " + lane.request.id + ". Answer it with lesson_reply.]");
  }

  #lane(client, job) {
    const lane = this.#lanes.get(job);
    if (!lane || lane.kind === "main") throw new Error("This job is finished or was stopped. End your task now.");
    if (this.#clientOf(lane) !== client) throw new Error("This job belongs to another T3 thread. End your task now.");
    if (lane.stopped || !this.#allowed(lane)) throw new Error("The learner turned background work off. End your task now.");
    if (lane.client !== client) Object.assign(lane, { client, seen: [] });
    Object.assign(lane, { issued: true, touched: Date.now() });
    return lane;
  }
  #agent(client) {
    const agent = this.#clients.get(client);
    if (!agent) throw new Error("This T3 thread is not connected. Call lesson_open.");
    return agent;
  }
  /** No agent is active in this thread. One that was stopped in T3 only falls silent. */
  #idles(client) {
    const { state = "away", since } = this.#clients.get(client) ?? {};
    return state === "away" || state === "working" && Date.now() - since > this.#silent;
  }
  #clientOf(lane) {
    const owner = this.#owners.get(lane.key);
    return (lane.kind === "main" ? owner ?? lane.client : lane.client ?? owner) ?? lane.from;
  }
  #allowed(lane) { return lane.foreground || this.#suits(lane.key, this.#clientOf(lane)); }
  /** Whether the learner allowed background work, for the provider this client has. */
  #suits(key, client) {
    const choice = this.#automation[key], name = this.#names.get(client);
    if (!choice?.on) return false;
    if (!name || name === choice.provider) return true;
    if (!choice.provider) { // chosen before an agent connected
      choice.provider = name;
      this.#save();
      return true;
    }
    this.#off(key, "Another provider opened this lesson. Turn background work on again to use it.");
    this.#save();
    return false;
  }
  #off(key, reason, keep = true) {
    this.#automation[key] = { on: false, ...(keep ? { reason } : {}) };
    // Only stop work that already started, even between two requests. The rest waits for the learner to allow it,
    // except a review, because others wait for its lock.
    for (const lane of this.#lanes.values()) if (lane.key === key && !lane.foreground && (lane.issued || lane.role === "auditor")) this.#halt(lane, reason);
  }
  #halt(lane, reason) {
    lane.stopped = reason;
    lane.request?.reject(new Error(reason));
    this.#forget(lane);
  }
  /** Nobody announces the end of a single plugin request. */
  #forget(lane) { if (!lane.known && lane.kind !== "main") this.#close(lane); }
  #close(lane) {
    if (!lane) return;
    lane.closed = true;
    this.#lanes.delete(lane.id);
    lane.request?.reject(stopped());
    this.#changed();
  }
  #sweep() {
    // Nothing else tells the cards when the agent that a review waits for has been silent for too long.
    for (const lane of this.#lanes.values()) {
      const stuck = lane.role === "auditor" && !!lane.request && !lane.issued && this.#idles(this.#clientOf(lane));
      if (stuck === !!lane.stuck) continue;
      lane.stuck = stuck;
      this.#changed();
    }
    for (const lane of this.#lanes.values()) {
      if (!lane.issued || Date.now() - lane.touched < this.#silent) continue;
      if (!lane.request) { if (!lane.known) this.#close(lane); continue; }
      const reason = "A helper stopped responding.";
      if (lane.foreground) lane.request.reject(new Error(reason));
      else { this.#off(lane.key, reason + " Turn background work on to try again."); this.#save(); }
    }
  }
  #state(agent, state) {
    Object.assign(agent, { state, since: Date.now() });
    this.#changed();
  }
  #save() {
    writeFileSync(this.#file + ".tmp", JSON.stringify({ choices: this.#automation, threads: Object.fromEntries(this.#owners) }));
    renameSync(this.#file + ".tmp", this.#file);
    this.#changed();
  }
  #changed() { for (const listener of [...this.#listeners]) listener(); }
  #until(check, ms, signal) {
    const first = check();
    if (first) return first;
    return new Promise((resolve, reject) => {
      const end = (finish, value) => { off(); clearTimeout(timer); signal?.removeEventListener("abort", abort); finish(value); };
      const abort = () => end(reject, stopped());
      let checking = false; // check can cause a change of its own
      const off = this.subscribe(() => {
        if (checking) return;
        checking = true;
        try {
          const value = check();
          if (value) end(resolve, value);
        } catch (error) { end(reject, error); }
        checking = false;
      });
      const timer = setTimeout(() => end(resolve), ms);
      if (signal?.aborted) abort();
      signal?.addEventListener("abort", abort, { once: true });
    });
  }
}
