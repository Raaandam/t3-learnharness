import { Value } from "typebox/value";
import { z } from "zod";
import { probeDoneTool } from "../../src/agent/tools/probe.ts";
import { planTools } from "../../src/agent/tools/plan.ts";
import { problemResult, concludeResult } from "../../src/agent/tool-execute.ts";
import { composeInstructions } from "../../src/agent/prompt-segments.ts";
import { composeSideChatInstructions } from "../../src/agent/side-instructions.ts";
import { derivePlanStatusesLh, derivedNodeStatus } from "../../src/core/contracts/plan.ts";
import { parseQuestionInput } from "../../src/core/tool-parts.ts";
import { toolQuestionKind } from "../../src/core/pending.ts";
import { inputAppends } from "../../src/core/input-events.ts";
import { phaseAt3Lh } from "../../src/core/phases.ts";
import { buildAnswer, questionDisplayOptions, resolveCorrect, CONFIDENCE_STOPS,
  questionNeedsReveal, quizInputObject, explainInputObject, askInputSchema,
  probeQuizInputSchema, explainInputBase } from "../../src/core/question-core.ts";
import { validatePluginBuiltinSubmissionAnswer } from "../../src/core/plugin-submissions.ts";
import { practiceProblemInputSchema, concludeInputObject } from "../../src/core/practice-problems.ts";
import { pendingQuestionOf, activeProblemOf, newMessageId, newHandoffMessage,
  hasProbeDone, activeProblemOccurrenceOf } from "../../src/core/native-messages.ts";
import { embedLearnerImage } from "../../src/core/learner-image-svg.ts";
import { newSideQuestion, newSideThread, parseSideAnchor, anchorPointsAtProse } from "../../src/core/side-chat.ts";

const schemas = { probe: probeQuizInputSchema, recall: explainInputBase, ask_user_question: askInputSchema,
  quiz: quizInputObject, explain: explainInputObject, problem: practiceProblemInputSchema, conclude: concludeInputObject };
const jobNames = ["research", "pdf", "visual", "demo"];
const questionNames = ["probe", "recall", "ask_user_question", "quiz", "explain"];
const sentence = z.string().trim().min(1).max(8000);
export const studentInput = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("answer"), call: z.string(), values: z.array(z.string()).optional(),
    dontKnow: z.boolean().optional(), text: z.string().max(16384).optional(), other: z.string().optional(),
    confidence: z.literal(CONFIDENCE_STOPS).optional(), thinking: z.string().max(16384).optional() }),
  z.strictObject({ kind: z.literal("thinking"), call: z.string(), text: sentence }),
  z.strictObject({ kind: z.literal("next") }),
  z.strictObject({ kind: z.literal("text"), text: sentence }),
  z.strictObject({ kind: z.literal("side"), anchor: z.string(), text: sentence }),
]);
export const turnInput = z.strictObject({
  text: sentence.optional(),
  calls: z.array(z.strictObject({
    tool: z.enum([...questionNames, "probe_done", "plan_init", "problem", "conclude", ...jobNames]),
    input: z.record(z.string(), z.unknown()),
  })).max(8).optional(),
  side: z.string().optional(),
});
export const roleOf = r => r.kind === "practice" ? "practice" : hasProbeDone(r.messages) ? "teacher" : "prober";
export const revision = r => r.messages.length + (r.sideChats ?? []).reduce((n, t) => n + t.messages.length, 0);
export const pendingSide = r => r.sideChats?.find(t => t.messages.at(-1)?.role === "user");
export const instructions = r => pendingSide(r) ? composeSideChatInstructions() : composeInstructions(roleOf(r));
export function requireState(valid, message) {
  if (!valid) throw new Error(message);
}

function questionData(p) {
  const input = parseQuestionInput(p.tool, p.input);
  requireState(input, "Invalid LearnHarness question.");
  const kind = toolQuestionKind(p.tool);
  const shown = questionDisplayOptions(input.options, kind, !!input.multiSelect, p.toolCallId);
  const question = {
    id: p.toolCallId, kind, question: input.question, context: input.details,
    mode: !shown.options.length ? "text" : input.multiSelect ? "multi-select" : "single-select",
    questionType: input.type, ...shown,
  };
  if (kind === "quiz") {
    const resolved = resolveCorrect(input.correctAnswer, shown.options);
    requireState(!resolved.error, resolved.error);
    question.correctIndices = resolved.indices;
    question.explanation = input.explanation;
  }
  if (kind === "explain") question.committedAnswer = input.correctAnswer;
  return question;
}

export function view(r) {
  const p = pendingQuestionOf(r.messages);
  const problem = activeProblemOf(r.messages);
  const phase = r.kind === "practice" ? "practice" : phaseAt3Lh(r.messages);
  const last = r.messages.findLast(m => m.role === "assistant");
  const text = last?.content.find(c => c.type === "text")?.text;
  const proof = r.messages.flatMap(m => m.role === "assistant" ? m.content : []).find(c => c.name === "probe_done");
  const side = r.sideChats?.find(t => t.anchor.messageId === last?.id);
  const statuses = r.tree && derivePlanStatusesLh(r.tree, r.messages);
  const result = { lesson: r.id, revision: revision(r), title: r.title, phase,
    progress: statuses && Object.fromEntries(r.tree.nodes.map(n => [n.id, derivedNodeStatus(statuses, n.id)])),
    text, anchor: text ? last.id : undefined, tree: r.tree, assessment: proof?.arguments.assessment,
    side: side?.messages.slice(-6).map(({ role, text }) => ({ role, text })), waitingSide: !!pendingSide(r) };
  const spoken = r.messages.map((m, i) => m.role === "assistant" ? i : -1).filter(i => i >= 0);
  result.artifacts = r.messages.flatMap((m, i) => m.customType === "subagent-steer" && ["demo", "visual"].includes(m.details.kind)
    && (m.details.result.html || m.details.result.svg) ? [{ id: m.id, kind: m.details.kind,
      title: m.details.result.title ?? "Figure", current: i > (spoken.at(-2) ?? -1) }] : []);
  if (p) {
    const { correctIndices, committedAnswer, explanation, ...preparedQuestion } = questionData(p);
    result.pending = { tool: p.tool, preparedQuestion, reveal: questionNeedsReveal(p.tool, p.input, phase) };
  }
  if (problem) result.problem = { id: problem.toolCallId, statement: problem.input.statement };
  const tail = r.messages.at(-1);
  result.needsReply = tail?.role === "user" || ["practice-thinking", "practice-next"].includes(tail?.customType);
  if (tail?.role === "toolResult" && questionNames.includes(tail.toolName)) {
    const a = tail.details;
    result.feedback = { correct: a.correct, dontKnow: a.dontKnow, thinking: a.thinking,
      confidence: a.confidence, selected: a.answers.map(x => x.label), text: a.text ?? a.other,
      explanation: a.questionType === "predict" ? undefined : a.explanation ?? a.committedAnswer };
  }
  if (tail?.toolName === "conclude") {
    const ended = activeProblemOf(r.messages.slice(0, -2));
    result.conclusion = { verdict: last.content.at(-1).arguments.verdict, solution: ended?.input.modelSolution };
  }
  return result;
}

export function respond(r, input) {
  requireState(!pendingSide(r), "Wait for the side answer first.");
  const p = pendingQuestionOf(r.messages);
  const problem = activeProblemOf(r.messages);
  let command;
  if (input.kind === "side") {
    const source = r.messages.findLast(m => m.role === "assistant");
    const part = source?.content.find(c => c.type === "text");
    requireState(source?.id === input.anchor && part, "This passage is no longer active.");
    const anchor = parseSideAnchor({ messageId: source.id, partId: source.id + "-t0", blockIndex: 0, blockText: part.text });
    requireState(anchorPointsAtProse(r.messages, anchor), "No prose at this passage.");
    r.sideChats ??= [];
    let thread = r.sideChats.find(t => t.anchor.messageId === source.id);
    if (!thread) r.sideChats.push(thread = newSideThread(anchor));
    thread.messages.push(newSideQuestion(input.text, []));
    return;
  }
  if (input.kind === "answer") {
    const { kind, call, thinking, ...fields } = input;
    requireState(p && p.toolCallId === call, "This question is no longer active.");
    const q = questionData(p);
    requireState(!fields.dontKnow || q.kind === "quiz", "Only quizzes allow this choice.");
    requireState(q.kind !== "quiz" || fields.dontKnow || fields.confidence !== undefined, "Missing confidence.");
    const raw = validatePluginBuiltinSubmissionAnswer(q, { ...fields, images: [] });
    const answer = buildAnswer(q, { ...raw, thinking }, p.tool);
    command = { type: "answer", answer, toolCallId: call, occurrence: {
      toolCallId: call, toolName: p.tool, messageId: p.messageId, contentIndex: p.contentIndex,
    } };
  } else if (input.kind === "thinking") {
    requireState(problem && problem.toolCallId === input.call, "This exercise is no longer active.");
    command = { type: "thinking", problemCallId: input.call, text: input.text, occurrence: activeProblemOccurrenceOf(r.messages) };
  } else {
    requireState(!p && !problem, "Complete the active question first.");
    command = input.kind === "next" ? { type: "next" } : { type: "text", text: input.text };
  }
  r.messages.push(...inputAppends(r, command));
}

function assistant(content) {
  const counts = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  return { id: newMessageId(), role: "assistant", content, timestamp: Date.now(),
    api: "t3", provider: "t3", model: "managed", usage: { ...counts, totalTokens: 0, cost: { ...counts, total: 0 } },
    stopReason: content.some(c => c.type === "toolCall") ? "toolUse" : "stop" };
}

/** One finished demo or figure, ready to display. An annotated image is embedded in its SVG. */
export function artifact(r, id) {
  const found = r.messages.find(m => m.id === id && m.customType === "subagent-steer");
  requireState(found, "No such artifact in this lesson.");
  const { kind, result } = found.details;
  if (kind === "demo") return { kind, title: result.title, html: result.html };
  const picture = result.image && r.imageSnapshots?.[result.image.snapshotId];
  requireState(!result.image || picture, "The annotated image is missing.");
  return { kind, svg: picture ? embedLearnerImage(result.svg, picture) : result.svg, photo: !!picture };
}

/** dispatch(kind, input, callId) queues a background job. It is absent while automation is off. */
export async function teach(r, { text, calls = [], side }, dispatch) {
  const thread = pendingSide(r);
  if (thread || side) {
    requireState(thread && thread.id === side && text && !calls.length, "Answer only the pending side thread.");
    thread.messages.push({ role: "assistant", id: newMessageId(), text, at: new Date().toISOString() });
    return;
  }
  requireState(!pendingQuestionOf(r.messages), "A learner answer is pending.");
  requireState(text || calls.length, "An empty turn is invalid.");
  const content = text ? [{ type: "text", text }] : [];
  const role = roleOf(r);
  const problem = activeProblemOf(r.messages);
  if (role === "practice" && r.messages.at(-1)?.toolName === "conclude") {
    throw new Error("Wait for the learner to request the next exercise.");
  }
  const gate = { prober: ["probe", "recall", "ask_user_question", "probe_done", "research", "pdf"],
    teacher: ["plan_init", "quiz", "explain", "ask_user_question", ...jobNames], practice: ["problem", "conclude"] };
  const ctx = { chatId: r.id, chatStore: { getChat: () => r, saveTree: (_, tree) => { r.tree = tree; } },
    deliver: () => {} };
  const actions = { ...probeDoneTool(ctx), ...planTools(ctx) };
  const results = [];
  for (const { tool, input } of calls) {
    requireState(gate[role].includes(tool), "Tool unavailable for " + role + ": " + tool);
    const job = jobNames.includes(tool);
    requireState(calls.length === 1 || job || questionNames.includes(tool), "Send a standalone action, or a batch of questions and background jobs.");
    requireState(!job || dispatch, "Background work is off for this lesson. Only the learner can turn it on, in the lesson card. Teach without it.");
    // Loading the job tools takes seconds, so do it only when one is used.
    if (job) Object.assign(actions, (await import("../../src/agent/tools/jobs.ts")).jobTools({ chatId: r.id,
      jobStore: { findJobByToolCallId: () => null, createJob: j => ({ ...j, id: dispatch(j.kind, j.input, j.toolCallId) }) }, spawn() {} }));
    const schema = actions[tool]?.parameters ?? schemas[tool];
    requireState(Value.Check(schema, input), "Invalid " + tool + " input. " + JSON.stringify(schema));
    const args = Value.Clean(schema, structuredClone(input));
    const id = newMessageId();
    let result;
    if (questionNames.includes(tool)) {
      if (tool === "quiz" || tool === "explain") {
        requireState(r.tree?.nodes.some(n => n.id === args.nodeId), "Use a nodeId in the current plan.");
      }
      questionData({ tool, input: args, toolCallId: id });
    } else if (tool === "problem") {
      requireState(!problem && !args.target, "Finish the active exercise first. Topic practice has no graph targets.");
      result = problemResult();
    } else if (tool === "conclude") {
      requireState(problem && args.outcome !== "dismissed", "Only an active exercise can be concluded.");
      result = concludeResult();
    } else {
      if (tool === "probe_done") requireState(r.messages.some(m => m.role === "toolResult" && m.details?.kind),
        "Gather learner evidence before handing off.");
      result = await actions[tool].execute(id, args);
      requireState(!result.isError && (job || result.details?.ok === true), result.content[0].text);
    }
    content.push({ type: "toolCall", name: tool, id, arguments: args });
    if (result) results.push({ id: newMessageId(), role: "toolResult", toolName: tool, toolCallId: id,
      content: result.content, details: result.details, isError: false, timestamp: Date.now() });
  }
  r.messages.push(assistant(content), ...results);
  if (calls[0]?.tool === "probe_done") r.messages.push(newHandoffMessage(r.id));
}
