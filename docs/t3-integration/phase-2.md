# Phase 2 capability checks

30 December 2026. This report supersedes the Phase 1 suggestion to patch T3. **Keep T3 Code and its installed settings unchanged.** The experiment used LearnHarness 3b2eedf, T3 source ebfba78 and a local T3 CLI reporting 0.1.18. The CLI version matches the server package at that revision. That does not prove the installed desktop build uses the same commit.

## Decision

One original LearnHarness question worked in an isolated copy of T3's app host. All three providers ran a T3 task. **No provider has yet completed a LearnHarness lesson in a live T3 conversation.** Keep the full integration on hold. Under the current requirements, a two-provider release or a text-only fallback for Antigravity would miss the goal.

## Three live checks

I ran one synthetic task per provider through T3. Each task asked for a diagnostic question about square area and one preview of the same inert HTML. I checked the completed run records and the tool call in each. No provider saw private lesson data. I did not change a login, inspect credential files, create a separate login flow or supply API keys.

| Provider | Executed model | Account evidence in T3 | Preview | Diagnostic question |
|---|---|---|---|---|
| Codex | gpt-6.3-astra | ChatGPT Business subscription | 90 px high, no reported errors | How many original squares fit in the larger square? |
| Claude Code | claude-sonnet-5-6 | Claude Pro subscription | 90 px high, no reported errors | How many copies fit without overlaps or gaps, and how did you picture it? |
| Antigravity | gemini-4-neon-high | Google account with quota windows | 90 px high, no reported errors | Compare the areas of squares with sides of 2 cm and 4 cm. |

These are paraphrases. T3 resolved the Gemini request for gemini-4-neon to the high variant. The Codex account ran only Astra. The other probes used their own provider instances. Cached plan and quota records identify the account route. They do not establish the billing treatment of an individual turn, the Google subscription tier or guaranteed key-free operation of future workers.

The three previews exercised T3's HTML preview tool. None mounted an MCP App, handled user input or invoked LearnHarness. No project MCP server was configured. I left the T3 configuration unchanged. Whether a model sees a tool named "MCP Apps" does not establish host support.

## Independent provider evidence

| Provider | Verified independently | Still open |
|---|---|---|
| Codex | Local CLI 0.180.0. Generated experimental app-server schema contains the app URI fields, resource read and tool call methods. The [T3 adapter](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/orchestration-v2/Adapters/CodexAdapter.ts#L5888) captures the app and exposes app operations. | The live agent must return recognized metadata and T3 must load a real resource. Check approval and reconnect on the same provider instance. |
| Claude Code | Local CLI 2.1.358 exceeds T3's documented 2.1.301 minimum. The [Claude adapter](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/orchestration-v2/Adapters/ClaudeAdapter.ts#L11513) checks tool metadata and live runtime capabilities. LearnHarness's local CLI tool bridge tests passed. | Verify the active T3 query advertises all required capabilities. Check the app-only tool and approval in that query. The local CLI bridge does not own T3's query. |
| Antigravity | T3-managed agy 1.6.6 is available despite no PATH entry. T3's [agy adapter](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/orchestration-v2/Adapters/AntigravityAdapter.ts#L617) uses the [shared ACP adapter](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/packages/provider-acp/src/server/adapter.ts). Neither implements T3's app capture or app operations at this revision. | The interactive path is blocked by documented behavior and source. The test did not observe a live app rejection. A successful HTML preview does not provide the missing callback. |

[T3's app documentation](https://t3.codes/docs/html-renders) lists Codex and Claude and requires a live provider session for interaction. [Google's documentation](https://antigravity.google/docs/mcp-apps/) distinguishes its interactive app from the CLI, which runs ordinary MCP tools without mounting the view. Preserve that distinction when retesting a new upstream release.

## Isolated question test

[The test script](../../scripts/phase2-host-probe.mjs) reads the pinned T3 source via Git, bundles the shared app host and policy helpers in memory, and uses the official MCP SDK's in-memory transport. It builds the original [QuestionDock](../../components/question-dock.tsx) with synthetic options. A headless Chromium frame uses the sandbox attributes and content policy from the reviewed T3 source. The test blocks page requests. It opens no T3 tab and starts no HTTP service.

| Measurement | Result |
|---|---|
| Minified HTML for the unstyled card and its dependencies | 13,248,901 bytes. Exceeds the 5,242,880-byte limit. |
| Same fixture with gzip and base64 packaging | 3,668,365 bytes. Leaves 1,574,515 bytes before the limit. |
| Selection and typing | The test chose the quadruple-area answer, set 70 percent confidence and entered "Two rows". The server received zero submissions before Submit. |
| Submission | One MCP call reached the fixture with the selected value, confidence, reasoning and correct grade from LearnHarness. The test used no model. |
| Other checks | Initialization, tool metadata, resource read, a simulated fullscreen request, a simulated denial, rejection of an oversized message and teardown passed. |

The fixture excludes application CSS, the graph, plugins and other screens. The bundle needs a browser build that removes a server-only crypto import and supplies an empty build-time environment. The packed script contains only the local build. It must never execute model or learner content. Packaging the entire application remains unproven.

The test supplies its own relay, simulated permission decision and fullscreen callback. It checks the host's reply in the test process. It does not test the production T3 renderer, native approval dialog, server-side identity, provider filtering, persistence or return delivery to an actual embedded learner. The quiz fixture contains a synthetic answer key. Never treat the client grade as trusted input for a live lesson.

## Regression checks

The first run passed 392 of 427 selected LearnHarness tests. All 35 failures came from [one upstream fixture](../../tests/antigravity-host-settlement.test.ts#L115). It creates a Unix shell command called agy and uses a colon in PATH. [Windows discovery](../../src/agent/antigravity/binary.ts#L26) expects agy.exe and a semicolon. The fixture failed before its simulated agent could run.

A temporary Windows-only copy redirected that fixture's process launches to its generated Node script and refused a real agy executable. All 35 tests passed on the second run. The [regression runner](../../scripts/phase2-regression.mjs) repeats this adjustment and deletes its temporary copy. The complete rerun passed **427 of 427 selected tests** across 13 files, with none skipped or cancelled. The unmodified fixture still has the Windows portability issue. No production files or upstream tests changed.

The selected tests covered the Claude tool bridge, Antigravity MCP, continuation and settlement, saved records, session state, extraction, identity auditing, background task admission, compaction, side questions, probe completion, prompt overrides and quiz options. They use fixtures. They do not prove the live providers can run these jobs independently.

## Remaining checks

| Requirement | Status |
|---|---|
| Real app in a live chat | Untested on Codex and Claude. Unsupported through the current T3 agy integration. |
| Role isolation, exact prompts and model behavior | The synthetic diagnostic questions establish responsiveness only. No teacher or worker ran with a full lesson prompt in T3. |
| Identity, recovery and permissions | Require real session binding, two isolated lessons, refusal and stale submission tests, cancellation, reload and provider switching. |
| Model usage | No inference in the offline submission path. Live loop ownership, background work, subscription limits and billing need separate evidence. |
| Voice, file access and plugins | The opaque frame still blocks normal microphone capture. No live checks of native folder paths, demos, PDFs, graph, styles or plugin behavior. |
| Existing records | Golden fixtures passed. No access to the user's records and no migration. |

### Reproduce the offline tests

Use Node 26, the locked project dependencies, a local checkout containing the pinned T3 commit, headless Chrome and a separate install of Effect 4.2.2. The experiment used Node 26.15.1 and esbuild 0.28.2. Pass the source folder, executable and Effect dependency folder as separate arguments. The script never contacts the providers.

```powershell
$env:npm_config_cache = 'D:\Cache\npm'
npm ci --ignore-scripts --no-audit --no-fund
npm install --prefix .phase2-tools/host --no-save --no-package-lock --ignore-scripts effect@4.2.2
$env:TEMP = $env:TMP = (New-Item -ItemType Directory -Force -Path .phase2-tools/dist/tmp).FullName
node scripts/phase2-regression.mjs
node scripts/phase2-host-probe.mjs $T3Source $ChromeExecutable .phase2-tools/host/node_modules
```

### Review boundary

The next live check needs a real MCP App available to the agent. [T3 supports project-scoped registration](https://t3.codes/docs/tools). That changes project settings and requires an authorized T3 session. I left settings unchanged. With settings fixed, retain the isolated test and wait for an approved way to supply a real app. Keep the three-provider requirement in place. No application integration or Phase 3 work has started.

An automatic approval review reported that the workspace had exhausted its credits. It could not review an optional edit to exercise the Codex and Claude metadata helpers with synthetic inputs. That edit did not run. The provider-specific evidence above comes from the three live previews, installed tools and source inspection. The shared host test ran separately.
