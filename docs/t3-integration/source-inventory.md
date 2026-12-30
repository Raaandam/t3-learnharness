# LearnHarness source inventory

Git tree `3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0` | 1679 tracked files | 1669 scanned as text. Paths and line anchors point to this revision. This static index includes declarations and potential call sites. It does not establish runtime reachability. The Agent constructor in safe-fetch is an HTTP dispatcher. The architecture report distinguishes dispatch from contracts and wrappers.

## Repository coverage

| Area | Tracked files | Text lines |
|---|---|---|
| .github | 8 | 695 |
| .gitignore | 1 | 31 |
| AGENTS.md | 1 | 15 |
| CONTRIBUTING.md | 1 | 57 |
| LICENSE | 1 | 661 |
| README.md | 1 | 90 |
| SECURITY.md | 1 | 61 |
| app | 64 | 3616 |
| build | 11 | 105 |
| components | 272 | 54202 |
| components.json | 1 | 21 |
| config.ts | 1 | 162 |
| core-plugins.json | 1 | 7 |
| docs | 66 | 32482 |
| electron | 28 | 3273 |
| electron-builder.yml | 1 | 203 |
| eslint.config.mjs | 1 | 74 |
| examples/plugins | 19 | 871 |
| instrumentation.ts | 1 | 13 |
| lib | 4 | 88 |
| next-env.d.ts | 1 | 7 |
| next.config.ts | 1 | 134 |
| package-lock.json | 1 | 18340 |
| package.json | 1 | 110 |
| plugins/coding-questions | 29 | 7306 |
| plugins/drawing-pad | 42 | 8872 |
| plugins/flashcards | 35 | 8868 |
| plugins/rich-code-blocks | 32 | 8671 |
| plugins/session-notes | 22 | 6302 |
| plugins/ui-showcase | 26 | 6908 |
| postcss.config.mjs | 1 | 5 |
| proxy.ts | 1 | 23 |
| public | 5 | 177 |
| scripts | 39 | 13656 |
| skills | 8 | 2249 |
| src/agent | 129 | 21222 |
| src/core | 94 | 20019 |
| src/server | 80 | 15041 |
| src/store | 20 | 2792 |
| tests | 627 | 155422 |
| tsconfig.json | 1 | 49 |

## Direct Pi references outside tests and documentation

111 source files. Includes types, package imports, re-exports and dynamic imports. A type reference alone needs no runtime substitution.

| First reference | Package or subpath |
|---|---|
| [components/model-picker.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/model-picker.tsx#L5) | pi-agent-core |
| [components/plugin-model-picker.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/plugin-model-picker.tsx#L4) | pi-agent-core |
| [components/plugin-submission-adapters.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/plugin-submission-adapters.ts#L2) | pi-ai |
| [components/practice-cards.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/practice-cards.tsx#L58) | pi-ai |
| [components/session-core.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/session-core.ts#L16) | pi-agent-core, pi-ai |
| [components/settings/agent-section.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/agent-section.tsx#L50) | pi-agent-core, pi-ai |
| [components/settings/cache-retention-menu.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/cache-retention-menu.tsx#L3) | pi-ai |
| [components/setup-dialog.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/setup-dialog.tsx#L22) | pi-agent-core |
| [components/stored-read-images.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/stored-read-images.ts#L1) | pi-ai |
| [components/submitted-images.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/submitted-images.tsx#L4) | pi-ai |
| [components/thinking-block.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/thinking-block.tsx#L7) | pi-ai |
| [components/thinking-default.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/thinking-default.ts#L16) | pi-agent-core |
| [electron/subscriptions.cjs](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/electron/subscriptions.cjs#L36) | pi-ai, pi-ai/providers/github-copilot, pi-ai/providers/xai |
| [next.config.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/next.config.ts#L125) | pi-agent-core, pi-ai |
| [scripts/build-plugin-types.mjs](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/scripts/build-plugin-types.mjs#L30) | pi-agent-core, pi-ai |
| [src/agent/antigravity/acp-agent.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/antigravity/acp-agent.ts#L6) | pi-agent-core, pi-ai |
| [src/agent/antigravity/catalog.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/antigravity/catalog.ts#L5) | pi-ai |
| [src/agent/antigravity/handoff.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/antigravity/handoff.ts#L1) | pi-agent-core, pi-ai |
| [src/agent/antigravity/mcp-server.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/antigravity/mcp-server.ts#L12) | pi-agent-core, pi-ai |
| [src/agent/antigravity/model-selection.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/antigravity/model-selection.ts#L1) | pi-agent-core, pi-ai |
| [src/agent/antigravity/provider.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/antigravity/provider.ts#L1) | pi-ai, pi-ai/api/lazy |
| [src/agent/antigravity/transcript.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/antigravity/transcript.ts#L1) | pi-ai |
| [src/agent/app-agent.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/app-agent.ts#L1) | pi-agent-core |
| [src/agent/background-capture.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/background-capture.ts#L10) | pi-ai |
| [src/agent/chatgpt-bridge.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/chatgpt-bridge.ts#L1) | pi-ai |
| [src/agent/chatgpt-stream.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/chatgpt-stream.ts#L1) | pi-ai, pi-ai/api/openai-responses, pi-ai/api/transform-messages, pi-ai/utils/event-stream |
| [src/agent/claude-code/cli-events.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/claude-code/cli-events.ts#L1) | pi-ai |
| [src/agent/claude-code/provider.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/claude-code/provider.ts#L1) | pi-ai |
| [src/agent/claude-code/rejected-output.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/claude-code/rejected-output.ts#L1) | pi-ai |
| [src/agent/claude-code/reuse-context.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/claude-code/reuse-context.ts#L1) | pi-ai, pi-ai/utils/transcript |
| [src/agent/claude-code/stream.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/claude-code/stream.ts#L22) | pi-ai, pi-ai/api/anthropic-messages, pi-ai/utils/json-parse, pi-ai/utils/transcript |
| [src/agent/claude-code/tool-bridge.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/claude-code/tool-bridge.ts#L5) | pi-ai |
| [src/agent/claude-code/transcript.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/claude-code/transcript.ts#L1) | pi-ai, pi-ai/utils/transcript |
| [src/agent/models.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/models.ts#L13) | pi-agent-core, pi-ai, pi-ai/api/bedrock-converse-stream, pi-ai/api/lazy, pi-ai/providers/all |
| [src/agent/narration-guard.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/narration-guard.ts#L1) | pi-agent-core, pi-ai |
| [src/agent/plugin-agents.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/plugin-agents.ts#L2) | pi-agent-core, pi-ai |
| [src/agent/plugin-problem-tools.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/plugin-problem-tools.ts#L1) | pi-agent-core |
| [src/agent/plugin-question-tools.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/plugin-question-tools.ts#L1) | pi-agent-core, pi-ai |
| [src/agent/plugin-workers.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/plugin-workers.ts#L2) | pi-agent-core, pi-ai |
| [src/agent/practice-targets.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/practice-targets.ts#L1) | pi-agent-core, pi-ai |
| [src/agent/saved-work-consumption.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/saved-work-consumption.ts#L1) | pi-ai, pi-ai/utils/event-stream |
| [src/agent/selected-practice.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/selected-practice.ts#L1) | pi-agent-core, pi-ai |
| [src/agent/side-chat.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/side-chat.ts#L24) | pi-ai |
| [src/agent/subagents/demo-builder.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/demo-builder.ts#L2) | pi-agent-core, pi-ai |
| [src/agent/subagents/extraction.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/extraction.ts#L2) | pi-agent-core, pi-ai |
| [src/agent/subagents/pdf-reader.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/pdf-reader.ts#L2) | pi-agent-core, pi-ai |
| [src/agent/subagents/pi-run.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/pi-run.ts#L1) | pi-agent-core, pi-ai |
| [src/agent/subagents/researcher.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/researcher.ts#L1) | pi-agent-core, pi-ai |
| [src/agent/subagents/submit-agent.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/submit-agent.ts#L10) | pi-agent-core, pi-ai |
| [src/agent/subagents/visual-maker.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/visual-maker.ts#L2) | pi-agent-core, pi-ai |
| [src/agent/subscription-bridge.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subscription-bridge.ts#L1) | pi-ai |
| [src/agent/subscription-request-cycle.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subscription-request-cycle.ts#L1) | pi-agent-core, pi-ai |
| [src/agent/subscription-stream.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subscription-stream.ts#L1) | pi-ai, pi-ai/api/transform-messages, pi-ai/utils/event-stream |
| [src/agent/teacher-agent.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/teacher-agent.ts#L4) | pi-agent-core, pi-ai |
| [src/agent/tool-execute.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tool-execute.ts#L1) | pi-agent-core |
| [src/agent/tools.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools.ts#L2) | pi-agent-core |
| [src/agent/tools/find.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/find.ts#L4) | pi-agent-core |
| [src/agent/tools/graph.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/graph.ts#L3) | pi-agent-core |
| [src/agent/tools/grep-sessions.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/grep-sessions.ts#L1) | pi-agent-core |
| [src/agent/tools/grep.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/grep.ts#L4) | pi-agent-core |
| [src/agent/tools/heal.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/heal.ts#L25) | pi-agent-core |
| [src/agent/tools/jobs.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/jobs.ts#L3) | pi-agent-core |
| [src/agent/tools/ls.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/ls.ts#L4) | pi-agent-core |
| [src/agent/tools/pdf-read.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/pdf-read.ts#L4) | pi-agent-core |
| [src/agent/tools/plan.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/plan.ts#L2) | pi-agent-core |
| [src/agent/tools/practice.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/practice.ts#L19) | pi-agent-core |
| [src/agent/tools/probe.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/probe.ts#L1) | pi-agent-core |
| [src/agent/tools/query-sessions.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/query-sessions.ts#L1) | pi-agent-core |
| [src/agent/tools/read.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/read.ts#L3) | pi-agent-core, pi-ai |
| [src/agent/tools/send-to-user.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/send-to-user.ts#L2) | pi-agent-core |
| [src/agent/tools/show-image.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/show-image.ts#L2) | pi-agent-core |
| [src/agent/tools/web.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/web.ts#L2) | pi-agent-core |
| [src/agent/worker-request-admission.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/worker-request-admission.ts#L1) | pi-ai, pi-ai/utils/event-stream |
| [src/core/compaction.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/compaction.ts#L44) | pi-agent-core, pi-ai |
| [src/core/context-usage.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/context-usage.ts#L1) | pi-ai |
| [src/core/contracts/chat.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/contracts/chat.ts#L8) | pi-agent-core |
| [src/core/contracts/models.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/contracts/models.ts#L8) | pi-agent-core |
| [src/core/contracts/subscriptions.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/contracts/subscriptions.ts#L1) | pi-ai |
| [src/core/input-events.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/input-events.ts#L32) | pi-ai |
| [src/core/native-messages.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/native-messages.ts#L36) | pi-agent-core, pi-ai |
| [src/core/plan-blocks.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/plan-blocks.ts#L22) | pi-ai |
| [src/core/plugin-agents.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/plugin-agents.ts#L2) | pi-agent-core, pi-ai |
| [src/core/plugin-submissions.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/plugin-submissions.ts#L2) | pi-ai |
| [src/core/plugin-ui.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/plugin-ui.ts#L2) | pi-agent-core |
| [src/core/plugin-workers.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/plugin-workers.ts#L2) | pi-agent-core, pi-ai |
| [src/core/plugins.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/plugins.ts#L4) | pi-agent-core, pi-ai |
| [src/core/session-evidence.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/session-evidence.ts#L1) | pi-ai |
| [src/core/session-markdown.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/session-markdown.ts#L34) | pi-ai |
| [src/core/settings-resolution.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/settings-resolution.ts#L25) | pi-agent-core |
| [src/core/settings.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/settings.ts#L31) | pi-agent-core, pi-ai |
| [src/core/side-chat.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/side-chat.ts#L24) | pi-ai |
| [src/core/view.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/view.ts#L35) | pi-ai |
| [src/server/antigravity-pose.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/antigravity-pose.ts#L1) | pi-agent-core |
| [src/server/chat-handler.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/chat-handler.ts#L1) | pi-agent-core, pi-ai |
| [src/server/compaction.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/compaction.ts#L30) | pi-agent-core, pi-ai |
| [src/server/custom-provider.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/custom-provider.ts#L8) | pi-ai, pi-ai/api/openai-completions.lazy |
| [src/server/jobs.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/jobs.ts#L83) | pi-agent-core |
| [src/server/model-catalog.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/model-catalog.ts#L20) | pi-agent-core, pi-ai, pi-ai/providers/all |
| [src/server/pi/call-ids.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/pi/call-ids.ts#L1) | pi-agent-core |
| [src/server/pi/native-confirmed-inputs.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/pi/native-confirmed-inputs.ts#L1) | pi-agent-core |
| [src/server/pi/ui-stream.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/pi/ui-stream.ts#L1) | pi-agent-core |
| [src/server/plugin-background-tools.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/plugin-background-tools.ts#L3) | pi-agent-core |
| [src/server/plugin-host.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/plugin-host.ts#L6) | pi-agent-core |
| [src/server/plugin-inference.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/plugin-inference.ts#L4) | pi-ai, pi-ai/utils/event-stream |
| [src/server/plugin-questions.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/plugin-questions.ts#L1) | pi-ai |
| [src/server/pricing.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/pricing.ts#L5) | pi-ai |
| [src/server/remote-model-catalog.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/remote-model-catalog.ts#L4) | pi-ai, pi-ai/providers/all |
| [src/server/settings-body.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/settings-body.ts#L15) | pi-agent-core |
| [src/server/submission-images.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/submission-images.ts#L1) | pi-ai |
| [src/server/turn-service.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/turn-service.ts#L18) | pi-agent-core, pi-ai |
| [src/server/web-subscriptions.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/web-subscriptions.ts#L32) | pi-ai, pi-ai/providers/github-copilot, pi-ai/providers/xai |

## Invocation and construction index

Static selection for review, including declarations and test seams. Also inspect the dispatch map in the proposal for indirect, injected and aliased calls.

| File | Symbol and line |
|---|---|
| [plugins/coding-questions/tests/browser.mjs](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/plugins/coding-questions/tests/browser.mjs#L154) | .continue L154, .continue L518, .continue L528 |
| [plugins/coding-questions/tests/native.mjs](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/plugins/coding-questions/tests/native.mjs#L252) | .continue L252 |
| [plugins/drawing-pad/tests/browser.mjs](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/plugins/drawing-pad/tests/browser.mjs#L91) | .continue L91 |
| [plugins/flashcards/tests/native.mjs](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/plugins/flashcards/tests/native.mjs#L99) | .continue L99 |
| [plugins/session-notes/tests/browser.mjs](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/plugins/session-notes/tests/browser.mjs#L111) | .continue L111, .continue L357, .continue L384, .continue L395, .continue L406 |
| [plugins/ui-showcase/tests/isolated.mjs](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/plugins/ui-showcase/tests/isolated.mjs#L186) | .continue L186 |
| [src/agent/antigravity/acp-agent.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/antigravity/acp-agent.ts#L511) | createAcpFrontendAgent L511 |
| [src/agent/app-agent.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/app-agent.ts#L9) | createAppAgent L9, new Agent L10, createAcpFrontendAgent L12 |
| [src/agent/background-capture.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/background-capture.ts#L158) | backgroundCaptureStream L158, streamFn L165 |
| [src/agent/chatgpt-stream.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/chatgpt-stream.ts#L109) | streamSimple L109 |
| [src/agent/models.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/models.ts#L206) | streamSimple L206, streamSimple L210, streamSimple L216, streamSimple L219, piEngineForSpec L279, streamSimple L366, piEngineFor L390 |
| [src/agent/plugin-agents.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/plugin-agents.ts#L297) | createAppAgent L297, .continue L390 |
| [src/agent/plugin-workers.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/plugin-workers.ts#L220) | runSubagent L220 |
| [src/agent/side-chat.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/side-chat.ts#L131) | streamSideAnswer L131, createAppAgent L183, .continue L206, backgroundCaptureStream L218 |
| [src/agent/subagents/demo-builder.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/demo-builder.ts#L189) | runDemoBuilder L189, runSubagent L213 |
| [src/agent/subagents/extraction.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/extraction.ts#L497) | runExtractor L497, runSubmitAgent L510, runNotesExtractor L534, runSubmitAgent L542, runAuditor L592, runSubmitAgent L600, runExtractor L1188, runAuditor L1224, runJob L1292, runJob L1390, runNotesExtractor L1607, runJob L1666 |
| [src/agent/subagents/headless.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/headless.ts#L340) | .continue L340 |
| [src/agent/subagents/pdf-reader.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/pdf-reader.ts#L174) | runPdfReaderAgent L174, piEngineFor L199, backgroundCaptureStream L207, createAppAgent L330, .continue L375, .prompt L386, streamFn L584 |
| [src/agent/subagents/pi-run.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/pi-run.ts#L78) | piEngineFor L78, runSubagent L81, streamFn L94, createAppAgent L97, backgroundCaptureStream L119, .prompt L186, .continue L191 |
| [src/agent/subagents/researcher.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/researcher.ts#L94) | runResearcherAgent L94, runSubagent L98 |
| [src/agent/subagents/runner.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/runner.ts#L110) | runJob L110, runJob L199, runResearcherAgent L403, runDemoBuilder L455, runVisualMaker L513, runPdfReaderAgent L560 |
| [src/agent/subagents/submit-agent.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/submit-agent.ts#L49) | runSubmitAgent L49, runSubagent L84 |
| [src/agent/subagents/visual-maker.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/visual-maker.ts#L212) | runVisualMaker L212, piEngineFor L225, backgroundCaptureStream L291, createAppAgent L401, .continue L446, .prompt L473, streamFn L665 |
| [src/agent/subscription-stream.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subscription-stream.ts#L55) | streamSimple L55 |
| [src/agent/teacher-agent.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/teacher-agent.ts#L319) | streamFn L319, piEngineFor L381, createAppAgent L435 |
| [src/agent/tools/safe-fetch.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/tools/safe-fetch.ts#L69) | new Agent L69 |
| [src/agent/worker-request-admission.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/worker-request-admission.ts#L213) | streamFn L213 |
| [src/server/chat-handler.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/chat-handler.ts#L253) | resolveEngine L253, piEngineForSpec L255, runJob L264, piEngineForSpec L490, piEngineForSpec L491, piEngineForSpec L625, runJob L1026, runJob L1048, runJob L1061, runJob L1077, piEngineForSpec L1346 |
| [src/server/compaction.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/compaction.ts#L66) | subagentSummarizer L66, runSubagent L75 |
| [src/server/pi/ui-stream.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/pi/ui-stream.ts#L360) | .continue L360 |
| [src/server/plugin-inference.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/plugin-inference.ts#L27) | engineForSpec L27, engineForSpec L139, engineForSpec L182, engineForSpec L183, streamFn L187, streamFn L244, streamRequest L261, streamRequest L264 |
| [src/server/side-chat.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/side-chat.ts#L92) | piEngineForSpec L92, streamSideAnswer L302, piEngineForSpec L439 |

## Prompt baseline

Git blob content SHA-256, independent of working-tree line endings. Recheck composed output separately for each setting and tool combination.

| Fragment | SHA-256 |
|---|---|
| [src/agent/prompts/practice/00-base.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/practice/00-base.md) | 616587d6c66fa1873003601bdbd3f383ab3a062c62b615ca84075b406947166c |
| [src/agent/prompts/practice/10-doctrine.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/practice/10-doctrine.md) | 02b0c644ba150e843a721139be03027abe1d19312acc5db1dc070924d9a2d52d |
| [src/agent/prompts/prober/10-probe-doctrine.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/prober/10-probe-doctrine.md) | eb485680f89f0fc4d54033d8771ba2013bc22655a2d578ab4308dc87f4f47dc1 |
| [src/agent/prompts/shared/10-voice.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/shared/10-voice.md) | bf8a9d2d13b070bf0eae84a8b4f95b7b6d9fba1ea29a9e4dd5f1ec799952e3b0 |
| [src/agent/prompts/shared/15-accuracy.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/shared/15-accuracy.md) | 0ab4d315ce7433d3ca54bb9bdef655334ab7d3c2c3cb8184d6195cd69ab24c2b |
| [src/agent/prompts/shared/16-mental-model.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/shared/16-mental-model.md) | cd8ec0d0ed84beeae8a7185a15484592849ce08c567e5415169d660382db7226 |
| [src/agent/prompts/shared/17-learning-evidence.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/shared/17-learning-evidence.md) | 8be44f7283df177e6d4a28ab99c901a49deae06ac22d4db3f1d64424a5b10647 |
| [src/agent/prompts/shared/18-saved-session-evidence.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/shared/18-saved-session-evidence.md) | c8ef5da8f408fecb637bf0452a8fa00ee5636e77ba6415c9fb4a9c7d4fb690c0 |
| [src/agent/prompts/shared/20-question-tools.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/shared/20-question-tools.md) | e30744303d4c737d7376fb85d9278119374e82c323515fa8759ec7d3dffcbdba |
| [src/agent/prompts/shared/25-confidence.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/shared/25-confidence.md) | 8ef66f9fe1eb4d1a576a65ba091df2f52233cda7bdc678a6251308cbdb9db80c |
| [src/agent/prompts/shared/30-learner-files.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/shared/30-learner-files.md) | 9a6746226f084ee0cc3742a4a7f88ccfd22e3e5c9ea77504e2d40253d582737b |
| [src/agent/prompts/shared/35-side-conversations.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/shared/35-side-conversations.md) | b2f4209cc46077e671e2d78c2ea439bca41e54d650abfe1ba33f7ccbc0ea3168 |
| [src/agent/prompts/shared/40-formatting.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/shared/40-formatting.md) | 361bd910b55daaf1187f869346d309fc61b79d4572a38b49ea70ee0a72751332 |
| [src/agent/prompts/side-chat/00-base.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/side-chat/00-base.md) | 638f67bb7f695c83e65e799bf4905c6490ca0b5e7b26cafaa911b3c7b75ae8d6 |
| [src/agent/prompts/side-chat/90-style.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/side-chat/90-style.md) | a956e46ce0d1705df400adbb6590a87b4403e23deb83f8405947162e36d235ae |
| [src/agent/prompts/teacher/05-method.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/teacher/05-method.md) | be7b8cf41950f1b2527a5097300472de441b1f6c4394d79453233ce994366d92 |
| [src/agent/prompts/teacher/10-planning.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/teacher/10-planning.md) | 3e20871472a3d54c6608dd6a85624a286c898bd2bd41d6bbcc99472fbbddf9b3 |
| [src/agent/prompts/teacher/20-teaching.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/teacher/20-teaching.md) | 7e15a6407531ce50187ab321fc4ff6b0ee8b0e0f0563c47fbce46131b37ad486 |
| [src/agent/prompts/teacher/28-predictions.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/teacher/28-predictions.md) | b98da158a586ea27e4893357d7b91ba20fbd68536a746c24426bb45cc2b0f89b |
| [src/agent/prompts/teacher/30-question-principles.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/teacher/30-question-principles.md) | 8bef787a2dbb1818fbcde75e13901ce4a9aec6eeb38525ac7ced7ada7bb0da44 |
| [src/agent/prompts/teacher/40-jobs.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/teacher/40-jobs.md) | 24e9feb8d710cde69e316762683cd9347ebd01bfc0ee31ee8efdabe1294213cc |
| [src/agent/prompts/teacher/50-demos.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/teacher/50-demos.md) | b61c71dd7cde7ab2be0b3af3ff8901d5e7fd4913aca892951bb9a26c79558eaf |
| [src/agent/prompts/teacher/55-images.md](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/teacher/55-images.md) | 65a7f02069f50d30a15df6ddcdcd9d6e3cf650907ad353619346d3dbb81be94e |

## Application routes

Inventory for the host boundary. Preserve standalone routes. Never proxy this entire surface to an embedded view.

| Route | Detected exports |
|---|---|
| [app/api/activity/abort/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/activity/abort/route.ts) | POST |
| [app/api/activity/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/activity/route.ts) | GET |
| [app/api/antigravity/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/antigravity/route.ts) | GET |
| [app/api/chat/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/chat/route.ts) | POST |
| [app/api/chats/[id]/artifact-ui/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/chats/[id]/artifact-ui/route.ts) | POST |
| [app/api/chats/[id]/dismiss/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/chats/[id]/dismiss/route.ts) | POST |
| [app/api/chats/[id]/images/[snapshotId]/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/chats/[id]/images/[snapshotId]/route.ts) | GET |
| [app/api/chats/[id]/markdown/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/chats/[id]/markdown/route.ts) | GET |
| [app/api/chats/[id]/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/chats/[id]/route.ts) | GET, PUT, DELETE |
| [app/api/chats/[id]/settings/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/chats/[id]/settings/route.ts) | PUT |
| [app/api/chats/[id]/side-chats/[threadId]/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/chats/[id]/side-chats/[threadId]/route.ts) | PATCH, GET |
| [app/api/chats/[id]/side-chats/[threadId]/stop/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/chats/[id]/side-chats/[threadId]/stop/route.ts) | POST |
| [app/api/chats/[id]/side-chats/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/chats/[id]/side-chats/route.ts) | GET, POST |
| [app/api/chats/[id]/steer/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/chats/[id]/steer/route.ts) | POST |
| [app/api/chats/[id]/stream/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/chats/[id]/stream/route.ts) | GET |
| [app/api/chats/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/chats/route.ts) | GET, POST |
| [app/api/claude-code/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/claude-code/route.ts) | GET |
| [app/api/custom-provider/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/custom-provider/route.ts) | GET, POST, PATCH, DELETE |
| [app/api/events/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/events/route.ts) | GET |
| [app/api/graph/costs/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/graph/costs/route.ts) | GET |
| [app/api/graph/coverage/extract/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/graph/coverage/extract/route.ts) | POST |
| [app/api/graph/import/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/graph/import/route.ts) | POST |
| [app/api/graph/nodes/[id]/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/graph/nodes/[id]/route.ts) | DELETE |
| [app/api/graph/positions/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/graph/positions/route.ts) | PUT |
| [app/api/graph/render-settings/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/graph/render-settings/route.ts) | GET, PUT |
| [app/api/graph/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/graph/route.ts) | GET |
| [app/api/graph/sources/folders/[id]/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/graph/sources/folders/[id]/route.ts) | DELETE |
| [app/api/graph/sources/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/graph/sources/route.ts) | GET, DELETE, POST |
| [app/api/graph/status/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/graph/status/route.ts) | GET |
| [app/api/jobs/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/jobs/route.ts) | GET |
| [app/api/keys/[id]/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/keys/[id]/route.ts) | PUT, DELETE |
| [app/api/keys/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/keys/route.ts) | GET |
| [app/api/models/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/models/route.ts) | GET, POST |
| [app/api/plugin-catalog/[id]/image/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/plugin-catalog/[id]/image/route.ts) | GET |
| [app/api/plugin-catalog/[id]/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/plugin-catalog/[id]/route.ts) | GET, POST, DELETE |
| [app/api/plugin-catalog/[id]/update/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/plugin-catalog/[id]/update/route.ts) | GET, PUT, POST |
| [app/api/plugin-catalog/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/plugin-catalog/route.ts) | GET |
| [app/api/plugins/[id]/assets/[...file]/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/plugins/[id]/assets/[...file]/route.ts) | GET |
| [app/api/plugins/[id]/call/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/plugins/[id]/call/route.ts) | POST |
| [app/api/plugins/[id]/documents/markdown/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/plugins/[id]/documents/markdown/route.ts) | POST, OPTIONS, GET, HEAD, PUT, PATCH, DELETE |
| [app/api/plugins/[id]/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/plugins/[id]/route.ts) | PUT |
| [app/api/plugins/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/plugins/route.ts) | GET, POST, PUT |
| [app/api/search/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/search/route.ts) | GET |
| [app/api/settings/[section]/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/settings/[section]/route.ts) | PUT |
| [app/api/settings/prompts/[...segment]/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/settings/prompts/[...segment]/route.ts) | PUT, DELETE |
| [app/api/settings/prompts/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/settings/prompts/route.ts) | GET |
| [app/api/settings/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/settings/route.ts) | GET |
| [app/api/stt/custom-key/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/stt/custom-key/route.ts) | GET, PUT, DELETE |
| [app/api/stt/local/model/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/stt/local/model/route.ts) | POST, DELETE |
| [app/api/stt/local/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/stt/local/route.ts) | GET |
| [app/api/stt/token/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/stt/token/route.ts) | GET |
| [app/api/stt/transcribe/[engine]/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/stt/transcribe/[engine]/route.ts) | POST |
| [app/api/subscriptions/browser/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/subscriptions/browser/route.ts) | GET, POST |
| [app/api/subscriptions/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/subscriptions/route.ts) | GET, POST |
| [app/api/themes/[id]/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/themes/[id]/route.ts) | DELETE |
| [app/api/themes/route.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/api/themes/route.ts) | GET, POST |

## Browser dependencies

Candidate host seams from source text. Inspect transitive dependencies, CSS, shortcuts and plugin bundles separately.

| File | Detected dependency |
|---|---|
| [app/chat/[id]/page.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/chat/[id]/page.tsx) | navigation |
| [app/layout.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/layout.tsx) | desktop |
| [app/settings/page.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/app/settings/page.tsx) | navigation |
| [components/activity-dock.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/activity-dock.tsx) | HTTP |
| [components/artifacts/demo-card.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/artifacts/demo-card.tsx) | HTTP, frame |
| [components/artifacts/use-image-snapshot.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/artifacts/use-image-snapshot.ts) | HTTP |
| [components/artifacts/visual-card.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/artifacts/visual-card.tsx) | HTTP |
| [components/chain-table.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/chain-table.tsx) | HTTP |
| [components/chat.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/chat.tsx) | HTTP, origin storage, navigation |
| [components/delete-node-dialog.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/delete-node-dialog.tsx) | HTTP |
| [components/delete-session-dialog.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/delete-session-dialog.tsx) | HTTP |
| [components/demo-transcript.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/demo-transcript.ts) | frame |
| [components/dictation-engines.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/dictation-engines.ts) | HTTP |
| [components/dictation-preference.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/dictation-preference.ts) | HTTP |
| [components/dictation-setup-dialog.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/dictation-setup-dialog.tsx) | HTTP |
| [components/dictation.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/dictation.tsx) | audio |
| [components/dockable-page-widget.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/dockable-page-widget.tsx) | frame |
| [components/extraction-coverage.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/extraction-coverage.tsx) | HTTP |
| [components/floating-window-geometry.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/floating-window-geometry.ts) | desktop |
| [components/floating-window.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/floating-window.tsx) | desktop |
| [components/graph-canvas.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/graph-canvas.ts) | origin storage |
| [components/graph-folder-filter.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/graph-folder-filter.tsx) | origin storage |
| [components/graph-view.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/graph-view.tsx) | HTTP, origin storage, desktop |
| [components/home.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/home.tsx) | origin storage, desktop, navigation |
| [components/keyboard-shortcuts.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/keyboard-shortcuts.tsx) | navigation |
| [components/md-blocks.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/md-blocks.tsx) | desktop |
| [components/minimal-home.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/minimal-home.tsx) | HTTP, desktop |
| [components/model-catalog.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/model-catalog.ts) | HTTP |
| [components/model-picker.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/model-picker.tsx) | HTTP |
| [components/new-session.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/new-session.tsx) | HTTP, navigation |
| [components/notes-import.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/notes-import.tsx) | HTTP |
| [components/opening-prompt.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/opening-prompt.ts) | origin storage |
| [components/page-widget-dock-preference.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/page-widget-dock-preference.ts) | origin storage |
| [components/passive-markdown.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/passive-markdown.tsx) | frame |
| [components/plugin-knowledge-picker.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/plugin-knowledge-picker.tsx) | HTTP |
| [components/plugin-manager.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/plugin-manager.ts) | HTTP |
| [components/plugin-submission-adapters.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/plugin-submission-adapters.ts) | file |
| [components/plugin-view.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/plugin-view.tsx) | navigation |
| [components/plugins.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/plugins.tsx) | HTTP, navigation |
| [components/practice-cards.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/practice-cards.tsx) | HTTP |
| [components/right-panel-layout.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/right-panel-layout.ts) | origin storage, desktop |
| [components/right-panel.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/right-panel.tsx) | desktop |
| [components/saved-shortcuts.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/saved-shortcuts.ts) | origin storage, desktop |
| [components/selection-text.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/selection-text.ts) | frame |
| [components/server-events.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/server-events.tsx) | stream |
| [components/session-core.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/session-core.ts) | HTTP, stream |
| [components/session-find-dom.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/session-find-dom.ts) | frame |
| [components/session-navigation.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/session-navigation.tsx) | navigation |
| [components/session-structure-filters.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/session-structure-filters.ts) | desktop |
| [components/settings/agent-section.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/agent-section.tsx) | HTTP |
| [components/settings/antigravity-status.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/antigravity-status.tsx) | HTTP |
| [components/settings/appearance-section.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/appearance-section.tsx) | desktop |
| [components/settings/appearance.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/appearance.tsx) | HTTP |
| [components/settings/claude-code-status.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/claude-code-status.tsx) | HTTP |
| [components/settings/community-plugin-browser.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/community-plugin-browser.tsx) | HTTP |
| [components/settings/dictation-settings.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/dictation-settings.tsx) | HTTP |
| [components/settings/key-table-row.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/key-table-row.tsx) | HTTP |
| [components/settings/keyboard-section.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/keyboard-section.tsx) | origin storage |
| [components/settings/keys-section.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/keys-section.tsx) | HTTP |
| [components/settings/plugin-settings-page.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/plugin-settings-page.tsx) | HTTP |
| [components/settings/settings-dialog.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/settings-dialog.tsx) | HTTP, origin storage, desktop |
| [components/settings/subscription-client.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/subscription-client.ts) | HTTP, desktop |
| [components/settings/theme-cards.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/theme-cards.tsx) | HTTP, desktop |
| [components/settings/update-settings.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/settings/update-settings.tsx) | desktop |
| [components/setup-dialog.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/setup-dialog.tsx) | HTTP |
| [components/sidebar-folders.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/sidebar-folders.tsx) | origin storage |
| [components/sidebar.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/sidebar.tsx) | HTTP, origin storage, desktop, navigation |
| [components/source-directory.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/source-directory.ts) | HTTP |
| [components/top-bar.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/top-bar.tsx) | desktop |
| [components/transcript-entry-identity.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/transcript-entry-identity.ts) | frame |
| [components/transcript-entry-text.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/transcript-entry-text.ts) | frame |
| [components/ui-preferences.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/ui-preferences.ts) | origin storage, desktop |
| [components/update-banner.tsx](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/update-banner.tsx) | desktop |
| [components/use-side-thread.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/components/use-side-thread.ts) | HTTP, origin storage |
| [plugins/coding-questions/tests/native.mjs](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/plugins/coding-questions/tests/native.mjs) | HTTP, audio, desktop |
| [plugins/drawing-pad/src/fonts.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/plugins/drawing-pad/src/fonts.ts) | HTTP, file |
| [plugins/drawing-pad/tests/browser.mjs](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/plugins/drawing-pad/tests/browser.mjs) | origin storage |
| [plugins/flashcards/tests/native.mjs](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/plugins/flashcards/tests/native.mjs) | HTTP, audio, desktop |
| [plugins/rich-code-blocks/src/tex-runner.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/plugins/rich-code-blocks/src/tex-runner.ts) | worker |
| [plugins/session-notes/tests/browser.mjs](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/plugins/session-notes/tests/browser.mjs) | HTTP |
| [plugins/ui-showcase/tests/isolated.mjs](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/plugins/ui-showcase/tests/isolated.mjs) | HTTP, audio, desktop |
| [plugins/ui-showcase/tests/native.mjs](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/plugins/ui-showcase/tests/native.mjs) | desktop |
