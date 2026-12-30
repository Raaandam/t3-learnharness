import { createRoot } from "react-dom/client";
import { QuestionDock } from "../components/question-dock";
import { question } from "./phase2-question.mjs";

const protocolVersion = "2026-01-26";
const root = document.querySelector("#root");
const status = document.querySelector("#status");
const send = message => parent.postMessage({ jsonrpc: "2.0", ...message }, "*");
let pending;
let nextId = 1;
let mounted = false;
const resize = new ResizeObserver(() => send({
  method: "ui/notifications/size-changed",
  params: { height: Math.ceil(document.body.getBoundingClientRect().height) },
}));

function submit(answer) {
  if (root.inert) return;
  root.inert = true;
  status.textContent = "Checking test answer...";
  pending = nextId++;
  send({ id: pending, method: "tools/call", params: {
    name: "fixture_submit",
    arguments: {
      value: answer.dontKnow ? null : answer.answers[0].value,
      confidence: answer.confidence, thinking: answer.thinking,
    },
  } });
}

window.addEventListener("message", ({ source, data }) => {
  if (source !== parent || data?.jsonrpc !== "2.0") return;
  if (data.method === "ui/resource-teardown") {
    resize.disconnect();
    root.inert = true;
    send({ id: data.id, result: {} });
  } else if (data.id === 0 && !mounted) {
    if (data.result?.protocolVersion !== protocolVersion) {
      status.textContent = "The MCP host could not start this card.";
      return;
    }
    mounted = true;
    document.documentElement.classList.toggle("dark", data.result.hostContext?.theme === "dark");
    send({ method: "ui/notifications/initialized", params: {} });
    resize.observe(document.body);
    status.textContent = "Test only. Use sample text. No answers are saved.";
    createRoot(root).render(
      <QuestionDock toolName="quiz" toolCallId="fixture" input={question} expanded
        onExpand={() => {}} onSubmit={submit} />
    );
  } else if (pending !== undefined && data.id === pending) {
    pending = undefined;
    const text = data.result?.content?.[0]?.text;
    if (data.error || data.result?.isError || !text) {
      root.inert = false;
      status.textContent = "The host did not confirm your answer. You can retry.";
    } else {
      status.textContent = text;
    }
  }
});
send({ id: 0, method: "ui/initialize", params: {
  protocolVersion, appInfo: { name: "learnharness", version: "0.0.1" },
  appCapabilities: { availableDisplayModes: ["inline", "fullscreen"] },
} });
