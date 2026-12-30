import { useState } from "react";
import { createRoot } from "react-dom/client";
import { QuestionDockForm } from "../../components/question-dock";
import { PracticeDock } from "../../components/practice-dock";
import { ToolContentResponse } from "../../components/ai-elements/message";
import { Button } from "../../components/ui/button";
import { KnowledgeMap } from "./graph.jsx";
import { Artifact } from "./artifact.jsx";

const root = createRoot(document.querySelector("#root"));
const status = document.querySelector("#status");
const send = msg => parent.postMessage({ jsonrpc: "2.0", ...msg }, "*");
const pending = new Map();
let seq = 0;
let initialized = false;
let closed = false;
let lesson;
const resize = new ResizeObserver(() => send({ method: "ui/notifications/size-changed",
  params: { height: Math.ceil(document.body.getBoundingClientRect().height) } }));

function rpc(method, params) {
  return new Promise((resolve, reject) => {
    if (closed) return reject(new Error("This view is closed."));
    const id = ++seq;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error("No reply from T3. Refresh to check the saved state."));
    }, 90000);
    pending.set(id, message => {
      clearTimeout(timer);
      const { error, result } = message;
      if (error || result?.isError) reject(new Error(error?.message ?? result.content?.[0]?.text ?? "Action refused."));
      else resolve(result);
    });
    send({ id, method, params });
  });
}
const call = async (name, args) => (await rpc("tools/call", { name, arguments: { lesson, ...args } })).structuredContent;
function theme(context) {
  if (context?.theme) document.documentElement.classList.toggle("dark", context.theme === "dark");
}
window.addEventListener("message", ({ source, data }) => {
  if (source !== parent || data?.jsonrpc !== "2.0" || closed) return;
  if (data.method === "ui/resource-teardown") {
    closed = true;
    resize.disconnect();
    root.unmount();
    for (const callback of pending.values()) callback({ error: { message: "Closed" } });
    pending.clear();
    send({ id: data.id, result: {} });
  } else if (data.method === "ui/notifications/host-context-changed") {
    theme(data.params);
  } else if (data.method === "ui/notifications/tool-result" && initialized && !lesson) {
    lesson = data.params.structuredContent?.lesson ?? /lesson (chat_[a-z0-9]+_[a-f0-9]{8}) /.exec(data.params.content?.[0]?.text)?.[1];
    if (!lesson) { status.textContent = "No lesson reference. Ask T3 to resume the lesson."; return; }
    refresh();
  } else if (pending.has(data.id)) {
    pending.get(data.id)(data);
    pending.delete(data.id);
  }
});

async function refresh() {
  try {
    const data = await call("lesson_view", {});
    if (closed) return;
    status.textContent = "";
    root.render(<Lesson key={data.revision} data={data} />);
  } catch (error) {
    status.textContent = error.message + " Ask T3 to resume LearnHarness lesson " + lesson + ".";
  }
}
function AnswerText({ onSend, label, busy }) {
  const [text, set] = useState("");
  return <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (text.trim()) onSend(text); }}>
    <textarea className="min-w-0 flex-1 rounded-md border p-2" placeholder={label} aria-label={label}
      value={text} onChange={e => set(e.target.value)} maxLength={8000} />
    <Button type="submit" disabled={busy || !text.trim()}>Send</Button>
  </form>;
}
const jobNames = { extract: "Knowledge extraction", audit: "Knowledge review", research: "Research", pdf: "PDF reading", visual: "Figure", demo: "Demo" };
function BackgroundWork({ initial, ticket, busy, onRun }) {
  const [state, setState] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function change(on, extract) {
    setSaving(true);
    setError("");
    try {
      const next = await call("lesson_automation", { ticket, on, extract });
      setState(next);
      if (on && next.jobs.length && extract) await onRun();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }
  const disabled = busy || saving;
  return <details className="text-sm" open={!state.active && !!state.reason}>
    <summary>Background work · {state.active ? state.jobs.length ? state.jobs.length + " running or waiting" : "on" : "off"}</summary>
    <div className="space-y-2 py-2">
      {!state.active && <p>{state.reason} Turn this on to let T3 subagents research, read PDFs, draw figures, build demos and
        update the knowledge graph during this lesson. They use your current provider's quota and stop at a usage limit.</p>}
      {state.jobs.map((job, i) => <p key={i}>{jobNames[job.kind]} · {job.status === "running" ? "running" : "waiting"}</p>)}
      <p className="text-muted-foreground">{state.propositions} ideas in the graph. About {state.uncoveredTokens} tokens of
        this lesson are not in it yet. Extraction starts at {state.threshold}.</p>
      <div className="flex gap-2">
        <Button variant="outline" disabled={disabled} onClick={() => change(!state.active)}>{state.active ? "Turn off" : "Turn on for this lesson"}</Button>
        {state.active && state.uncoveredTokens > 0 && !state.jobs.some(j => j.kind === "extract" || j.kind === "audit") &&
          <Button variant="outline" disabled={disabled} onClick={() => change(true, true)}>Extract now</Button>}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  </details>;
}
function Feedback({ answer }) {
  if (!answer) return null;
  return <section className="rounded-lg border p-3 text-sm">
    <strong>{answer.dontKnow ? "Skipped" : answer.correct === true ? "Correct" : answer.correct === false ? "Incorrect" : "Answer saved"}</strong>
    {answer.confidence !== undefined && " · " + answer.confidence + "% confidence"}
    <p>{answer.selected.join(", ") || answer.text}</p>
    {answer.thinking && <p>{answer.thinking}</p>}
    {answer.explanation && <ToolContentResponse>{answer.explanation}</ToolContentResponse>}
  </section>;
}
function Lesson({ data }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [saved, setSaved] = useState(null);
  const [sent, setSent] = useState(false);
  const [map, showMap] = useState(false);
  const [expanded, expand] = useState(!data.pending?.reveal);
  const [attempt] = useState(() => ({ key: data.submissionId, running: false }));
  const q = data.pending?.preparedQuestion;
  const runWork = () => rpc("ui/message", { role: "user", content: [{ type: "text",
    text: "Run the background work I allowed for LearnHarness lesson " + lesson + ". Call lesson_workers and follow it." }] });
  const arm = async current => {
    if (attempt.running || sent) return;
    attempt.running = true;
    setBusy(true);
    try {
      const text = "Continue LearnHarness lesson " + lesson + " at revision " + current.revision +
        ". Read lesson_context with stateOnly true. Use lesson_turn for the next step, then lesson_show. Do not submit answers for me.";
      await rpc("ui/message", { role: "user", content: [{ type: "text", text }] });
      setSent(true);
      setNotice("Sent to T3. The next step will appear in the conversation.");
    } catch (err) { setNotice("Response saved. " + err.message); }
    finally { attempt.running = false; setBusy(false); }
  };
  async function submit(input) {
    if (attempt.running || saved) return;
    attempt.running = true;
    setBusy(true);
    setNotice("Waiting for T3 to confirm the save...");
    try {
      const result = await call("lesson_respond", { ticket: data.ticket, expected: data.revision, key: attempt.key, input });
      if (result.pending && !result.waitingSide) { await refresh(); return; }
      setSaved(result);
      setNotice("Saved. Continue when ready.");
    } catch (err) { setNotice(err.message); }
    finally { attempt.running = false; setBusy(false); }
  }
  const answer = a => submit({ kind: "answer", call: q.id, values: a.answers.map(v => v.value),
    dontKnow: a.dontKnow, text: a.text, other: a.other, thinking: a.thinking, confidence: a.confidence });
  const current = saved ?? data;
  const waiting = current.waitingSide || saved || current.needsReply || (!current.pending && !current.problem && !current.conclusion && current.feedback);
  return <main className="mx-auto max-w-3xl space-y-3 p-3">
    <header className="flex items-center justify-between gap-3">
      <div><div className="text-xs text-muted-foreground">LearnHarness · {data.phase} · Test profile</div>
        <h2 className="font-semibold">{data.title}</h2></div>
      <Button variant="outline" disabled={busy} onClick={refresh}>Refresh</Button>
    </header>
    <details className="text-sm" onToggle={e => showMap(e.currentTarget.open)}>
      <summary>Knowledge graph</summary>
      {map && <KnowledgeMap read={() => call("lesson_graph", {})} />}
    </details>
    {data.automation && <BackgroundWork initial={data.automation} ticket={data.ticket} busy={busy} onRun={runWork} />}
    {data.assessment && <details className="text-sm"><summary>Assessment</summary>
      {data.assessment.strands.map((s,i) => <p key={i}><b>{s.strand}</b> {s.assessment}</p>)}{data.assessment.summary}</details>}
    {data.tree && <details className="text-sm"><summary>Lesson plan</summary>
      <ol>{data.tree.nodes.map(n => <li key={n.id}>{n.title} · {data.progress[n.id]}
        <span className="text-muted-foreground">{data.tree.edges.filter(e => e.to === n.id)
          .map(e => " · requires " + data.tree.nodes.find(v => v.id === e.from)?.title)}</span></li>)}</ol></details>}
    {data.text && <ToolContentResponse>{data.text}</ToolContentResponse>}
    {data.artifacts.map(item => <Artifact key={item.id} item={item} read={id => call("lesson_artifact", { id })} />)}
    {data.conclusion && <><ToolContentResponse>{data.conclusion.verdict}</ToolContentResponse>
      <ToolContentResponse>{data.conclusion.solution}</ToolContentResponse></>}
    {data.anchor && <details><summary className="text-sm">Side question</summary>
      {current.side?.map((m,i) => <div key={i}><b>{m.role === "user" ? "You" : "Tutor"}</b><ToolContentResponse>{m.text}</ToolContentResponse></div>)}
      {!waiting && <AnswerText label="Ask about this explanation" busy={busy} onSend={text => submit({ kind:"side", anchor:data.anchor, text })} />}
    </details>}
    <Feedback answer={current.feedback} />
    {!waiting && q && (expanded ?
      <QuestionDockForm toolName={data.pending.tool} toolCallId={q.id} input={{ preparedQuestion: q }}
        phase={data.phase} active preparing={busy} dictationClaim={false} onSubmit={answer} /> :
      <Button onClick={() => expand(true)}>Check your understanding</Button>)}
    {!waiting && data.problem && <PracticeDock problemCallId={data.problem.id} input={data.problem}
      expanded onExpand={() => {}} preparing={busy} onSubmit={text => submit({ kind:"thinking", call:data.problem.id, text })} />}
    {!waiting && !q && !data.problem && (data.conclusion ?
      <Button disabled={busy} onClick={() => submit({ kind:"next" })}>Next problem</Button> :
      <AnswerText label="Your reply" busy={busy} onSend={text => submit({ kind:"text", text })} />)}
    <p role="status" className="text-sm text-muted-foreground">{notice}</p>
    {waiting && !sent && <Button disabled={busy} onClick={() => arm(current)}>Continue in T3</Button>}
  </main>;
}
rpc("ui/initialize", { protocolVersion: "2026-01-26", appInfo: { name: "learnharness", version: "0.1.0" },
  appCapabilities: { availableDisplayModes: ["inline", "fullscreen"] } }).then(result => {
  theme(result.hostContext);
  initialized = true;
  resize.observe(document.body);
  send({ method: "ui/notifications/initialized", params: {} });
}).catch(err => { status.textContent = err.message; });
