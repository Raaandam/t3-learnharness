import { readFile } from "node:fs/promises";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { buildAnswer, CONFIDENCE_STOPS, questionDisplayOptions, resolveCorrect } from "../src/core/question-core.ts";
import { question } from "./phase2-question.mjs";

const uri = "ui://fixture/question";
const mimeType = "text/html;profile=mcp-app";
const html = await readFile(new URL("../.phase2-tools/dist/question.html", import.meta.url), "utf8");
const server = new McpServer({ name: "learnharness", version: "0.0.1" });
server.registerResource("question", uri, { mimeType }, () => ({
  contents: [{ uri, mimeType, text: html }],
}));
server.registerTool("fixture_open", {
  description: "Open one synthetic LearnHarness question to test MCP App support. No lesson data is used.",
  inputSchema: {},
  annotations: { readOnlyHint: true, openWorldHint: false },
  _meta: { ui: { resourceUri: uri }, "ui/resourceUri": uri },
}, () => ({
  content: [{ type: "text", text: "LearnHarness test question requested. Only an interactive card confirms that the view opened." }],
}));

const displayed = questionDisplayOptions(question.options, "quiz", false, "fixture");
const { indices } = resolveCorrect(question.correctAnswer, displayed.options);
const quiz = { ...question, ...displayed, kind: "quiz", correctIndices: indices };
server.registerTool("fixture_submit", {
  description: "Check a test answer in memory. No answer is saved.",
  annotations: { readOnlyHint: true, openWorldHint: false },
  _meta: { ui: { visibility: ["app"] } },
  inputSchema: z.strictObject({
    value: z.enum(["two", "four"]).nullable(),
    confidence: z.literal(CONFIDENCE_STOPS).optional(),
    thinking: z.string().max(16384).optional(),
  }),
}, ({ value, confidence, thinking }) => {
  if ((value === null) !== (confidence === undefined)) {
    return { isError: true, content: [{ type: "text", text: "Check the answer and confidence." }] };
  }
  const answer = buildAnswer(quiz, {
    dontKnow: value === null, values: value === null ? [] : [value], confidence, thinking,
  }, "quiz");
  const verdict = answer.dontKnow ? "Skipped." : answer.correct ? "Correct." : "Incorrect.";
  return {
    content: [{ type: "text", text: verdict + " " + question.explanation + " No lesson data was saved." }],
    structuredContent: { correct: answer.correct, dontKnow: answer.dontKnow, confidence: answer.confidence },
  };
});
await server.connect(new StdioServerTransport());
