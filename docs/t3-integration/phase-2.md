# Phase 2 capability checks

30 December 2026. Keep T3 Code upstream and unmodified. The user approved temporary project settings for one test server. The experiment used LearnHarness 3b2eedf, T3 source ebfba78 and a local T3 CLI reporting 0.1.18. The CLI version matches the server package at that revision. That does not prove the installed desktop build uses the same commit.

## Decision

All three providers called LearnHarness through MCP. T3 saved the interactive question for Codex and Claude. Antigravity returned text alone. The full question and answer exchange passed in an isolated copy of T3's host. **No provider has yet completed a LearnHarness lesson in a live T3 conversation.** Keep the full integration on hold. Under the current requirements, a two-provider release or a text-only fallback for Antigravity would miss the goal.

## First round of live checks

I ran one synthetic task per provider through T3. Each task asked for a diagnostic question about square area and one preview of the same inert HTML. I checked the completed run records and the tool call in each. No provider saw private lesson data. I did not change a login, inspect credential files, create a separate login flow or supply API keys.

| Provider | Executed model | Account evidence in T3 | Preview | Diagnostic question |
|---|---|---|---|---|
| Codex | gpt-6.3-astra | ChatGPT Business subscription | 90 px high, no reported errors | How many original squares fit in the larger square? |
| Claude Code | claude-sonnet-5-6 | Claude Pro subscription | 90 px high, no reported errors | How many copies fit without overlaps or gaps, and how did you picture it? |
| Antigravity | gemini-4-neon-high | Google account with quota windows | 90 px high, no reported errors | Compare the areas of squares with sides of 2 cm and 4 cm. |

These are paraphrases. T3 resolved the Gemini request for gemini-4-neon to the high variant. The Codex account ran only Astra. The other probes used their own provider instances. Cached plan and quota records identify the account route. They do not establish the billing treatment of an individual turn, the Google subscription tier or guaranteed key-free operation of future workers.

The three previews exercised T3's HTML preview tool. None mounted an MCP App, handled user input or invoked LearnHarness. No project MCP server was configured. I left the T3 configuration unchanged. Whether a model sees a tool named "MCP Apps" does not establish host support.

## Second round with a real MCP server

T3 registered the test server for this project only. Each completed run called `fixture_open` once with an empty input. The providers used T3's existing sessions. The server had no model configuration or API keys. No agent answered the question.

| Provider | Executed model | T3 tool record | Live learner response |
|---|---|---|---|
| Codex B1 | gpt-6.3-astra | Text and a saved MCP App for `ui://fixture/question` | Untested |
| Claude Code | claude-sonnet-5-6 | Text and a saved MCP App for the same resource | Untested |
| Antigravity CLI | gemini-4-neon-high | Text only. No app reference. | No card to submit |

All three agents reported seeing plain text. T3's activity records provided stronger evidence. The Codex and Claude tool outputs contained `t3McpApp`. Both HTML files were identical. Removing only T3's content security policy tag gave the exact locally built resource. The Antigravity tool output contained the receipt alone. These checks establish delivery to the conversation. They do not prove that a person saw the card or that T3 accepted an answer in a live session.

Antigravity reported that it could discover `fixture_submit` despite its app-only visibility flag. The test did not call it. A real server must verify the learner, session and outstanding question before it writes an answer. Tool visibility alone cannot enforce that rule.

The initial Codex run received a stop request after the user changed the account. The replacement on B1 succeeded. The backup account was unnecessary. The runs can use subscription quota and leave records in T3 history. After the checks, T3 confirmed that the project server list was empty again. The snapshots remain available as test records. An old snapshot cannot rely on the removed server for grading.

## Independent provider evidence

| Provider | Verified independently | Still open |
|---|---|---|
| Codex | Local CLI 0.180.0. Generated experimental app-server schema contains the app URI fields, resource read and tool call methods. The [T3 adapter](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/orchestration-v2/Adapters/CodexAdapter.ts#L5888) captures the app and exposes app operations. | Test rendering, approval, submission and reconnect on the same provider instance. |
| Claude Code | Local CLI 2.1.358 exceeds T3's documented 2.1.301 minimum. The [Claude adapter](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/orchestration-v2/Adapters/ClaudeAdapter.ts#L11513) checks tool metadata and live runtime capabilities. LearnHarness's local CLI tool bridge tests passed. | Test rendering and the app-only submit operation in the active T3 query. The local CLI bridge does not own T3's query. |
| Antigravity | T3-managed agy 1.6.6 is available despite no PATH entry. T3's [agy adapter](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/orchestration-v2/Adapters/AntigravityAdapter.ts#L617) uses the [shared ACP adapter](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/packages/provider-acp/src/server/adapter.ts). Neither implements T3's app capture or app operations at this revision. | The live call succeeded with text alone. Retest when upstream adds app capture and callbacks to this adapter. A successful HTML preview cannot supply that callback. |

[T3's app documentation](https://t3.codes/docs/html-renders) lists Codex and Claude and requires a live provider session for interaction. [Google's documentation](https://antigravity.google/docs/mcp-apps/) distinguishes its interactive app from the CLI, which runs ordinary MCP tools without mounting the view. Preserve that distinction when retesting a new upstream release.

## What the card test measures

The [test server](../../scripts/phase2-mcp.mjs) speaks MCP over standard input and output. It opens no port. The `fixture_open` tool returns a short receipt. Its metadata points to a separate HTML resource. T3 can read that resource and [save a copy with the conversation](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/mcpApps/McpAppSnapshot.ts). An attachment proves that T3 captured the card. A learner still needs to open it and submit an answer while the provider session can handle the callback.

The [build script](../../scripts/phase2-build.mjs) packages the original [QuestionDock](../../components/question-dock.tsx), the application stylesheet and [one sample question](../../scripts/phase2-question.mjs). The [card](../../scripts/phase2-card.jsx) handles startup, resizing, grading requests, feedback and teardown. The server uses LearnHarness's own [grading functions](../../src/core/question-core.ts) and rejects any grade supplied by the caller. It writes no answers and invokes no model. The sample includes its answer key. It cannot grade a live lesson securely.

## Isolated question test

The [test script](../../scripts/phase2-host-probe.mjs) starts a separate server process and connects through the official MCP SDK. It reads the pinned T3 source via Git and bundles the shared app host and policy helpers in memory. A headless Chromium frame uses T3's sandbox attributes and content policy. The test blocks page requests. It opens no T3 tab.

| Measurement | Result |
|---|---|
| Earlier unstyled prototype | 13,248,901 bytes before compression. T3 allows 5,242,880 bytes. |
| Styled MCP resource with compressed script | 3,813,437 bytes. Leaves 1,429,443 bytes before the limit. |
| Selection and typing | The test chose the quadruple-area answer, set 70 percent confidence and entered "Two rows". The server received zero submissions before Submit. |
| Submission | The simulated host denied the first attempt. The form kept the answer. After approval, one call reached the server. The card showed the grade and ignored a duplicate submission. |
| Other checks | Startup, sizing, tool metadata, resource read, a simulated fullscreen request, oversized messages and teardown passed. The server handled an incorrect answer and a skip. It rejected invalid confidence, invalid choices and a caller-supplied grade. |

The test supplies its own relay, permission decision and fullscreen callback. It does not exercise the installed T3 renderer, native approval dialog, session identity, persistence or full lesson flow. The browser bundle omits a server-only crypto import and uses an empty build-time environment. Only the local build supplies executable code. The graph, plugins, other screens, fonts and media still need separate tests.

## Regression checks

The first run passed 392 of 427 selected LearnHarness tests. All 35 failures came from [one upstream fixture](../../tests/antigravity-host-settlement.test.ts#L115). It creates a Unix shell command called agy and uses a colon in PATH. [Windows discovery](../../src/agent/antigravity/binary.ts#L26) expects agy.exe and a semicolon. The fixture failed before its simulated agent could run.

A temporary Windows-only copy redirected that fixture's process launches to its generated Node script and refused a real agy executable. All 35 tests passed on the second run. The [regression runner](../../scripts/phase2-regression.mjs) repeats this adjustment and deletes its temporary copy. The complete rerun passed **427 of 427 selected tests** across 13 files, with none skipped or cancelled. The unmodified fixture still has the Windows portability issue. No production files or upstream tests changed.

The selected tests covered the Claude tool bridge, Antigravity MCP, continuation and settlement, saved records, session state, extraction, identity auditing, background task admission, compaction, side questions, probe completion, prompt overrides and quiz options. They use fixtures. They do not prove the live providers can run these jobs independently.

## Remaining checks

| Requirement | Status |
|---|---|
| Real app in a live chat | Codex and Claude captured the card. Verify display, submission and feedback in a live conversation. Antigravity had no card. |
| Role isolation, exact prompts and model behavior | The synthetic diagnostic questions establish responsiveness only. No teacher or worker ran with a full lesson prompt in T3. |
| Identity, recovery and permissions | Require real session binding, two isolated lessons, refusal and stale submission tests, cancellation, reload and provider switching. |
| Model usage | No inference in the offline submission path. Live loop ownership, background work, subscription limits and billing need separate evidence. |
| Voice, file access and plugins | The opaque frame still blocks normal microphone capture. No live checks of native folder paths, demos, PDFs, graph, visual appearance or plugin behavior. |
| Existing records | Golden fixtures passed. No access to the user's records and no migration. |

### Reproduce the offline tests

Use Node 26, the locked project dependencies, a local checkout containing the pinned T3 commit, headless Chrome and a separate install of Effect 4.2.2. The experiment used Node 26.15.1 and esbuild 0.28.2. Pass the source folder, executable and Effect dependency folder as separate arguments. The script never contacts the providers.

```powershell
$env:npm_config_cache = 'D:\Cache\npm'
npm ci --ignore-scripts --no-audit --no-fund
npm install --prefix .phase2-tools/host --no-save --no-package-lock --ignore-scripts effect@4.2.2
$env:TEMP = $env:TMP = (New-Item -ItemType Directory -Force -Path .phase2-tools/dist/tmp).FullName
node scripts/phase2-regression.mjs
node scripts/phase2-build.mjs
node scripts/phase2-host-probe.mjs $T3Source $ChromeExecutable .phase2-tools/host/node_modules
```

### Review boundary

For a live repeat, build the card first. Use [T3's project settings](https://t3.codes/docs/tools) to register `learnharness` with an absolute Node 26 executable and the absolute path to `scripts/phase2-mcp.mjs` as its only argument. No provider credentials belong in the server configuration. Call `fixture_open` once in each test conversation. Check the tool output for a T3 app attachment and verify its contents before testing interaction. Remove the project entry when finished. Test records and HTML snapshots can remain in T3 history. Phase 3 has not started.
