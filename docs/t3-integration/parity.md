# Host, subscriptions and feature parity

[Decision](README.md) · [Test plan](verification.md) · As reviewed 30 December 2026

## Provider compatibility

| Contract | Codex | Claude Code | Antigravity CLI |
|---|---|---|---|
| T3 native provider | Codex app-server, JSON-RPC | Claude Agent SDK query driving Claude Code | Official agy ACP through shared ACP adapter |
| Account route | ChatGPT login on the selected Codex instance | Claude subscription login in the official binary | Google account in T3's configured agy environment |
| Ordinary MCP | Yes, verify active config and approval policy | Yes, verify tool names and managed policy | Yes, verify server loading and URL versus command support |
| Inline app capture | [Codex capture](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/orchestration-v2/Adapters/CodexAdapter.ts#L5888) requires a recognized MCP tool event and UI resource URI | [Claude capture](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/orchestration-v2/Adapters/ClaudeAdapter.ts#L11513) looks up tool metadata, checks capabilities and reads the resource | [Antigravity adapter](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/orchestration-v2/Adapters/AntigravityAdapter.ts#L617) delegates to [shared ACP](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/packages/provider-acp/src/server/adapter.ts). No equivalent app capture found |
| UI tool and resource round trip | [listTools, callTool, readResource](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/orchestration-v2/Adapters/CodexAdapter.ts#L10157), requires loaded thread and app-server support | [Query operations](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/orchestration-v2/Adapters/ClaudeAdapter.ts#L19834) require live session and rules. T3 documents 2.1.301+ | Missing provider runtime interface. [Google documents CLI text tools only](https://antigravity.google/docs/mcp-apps/) |
| Existing LearnHarness execution | ChatGPT transport is distinct from T3 Codex. New native task path needed | Separate CLI bridge with its own launch settings. A T3 query cannot inherit this configuration mid-turn | Original native ACP integration controls its own session. T3's ACP prompt and MCP config differ |
| Same-session prompt takeover | No supported MCP hook found. Native thread has one writer | [T3 applies its preset and append at launch](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/orchestration-v2/Adapters/ClaudeAdapter.ts#L3306) | [T3 sets its own append and eager list](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/orchestration-v2/Adapters/AntigravityAdapter.ts#L226) |
| Background role execution | Separate native task possible in principle. Verify allowed instance, cancellation, tool scope and output | Verify native route and subscription terms before independent tasks | Use whole native agents only. Never emulate raw completions |
| Authentication evidence | [T3](https://t3.codes/docs/providers-codex) · [OpenAI](https://developers.openai.com/codex/auth/) | [T3](https://t3.codes/docs/providers-claude) · [Anthropic](https://code.claude.com/docs/en/authentication) | [T3](https://t3.codes/docs/providers-antigravity) · [Google](https://antigravity.google/docs/ide/extensions/acp/) |

**Specific capability tests.** Codex advertises the UI extension, checks `mcpAppUi.resourceUri`, `mcpAppResourceUri` or `appContext.resourceUri` on a real MCP call and reads the resource. Text pretending to be app output will not suffice. Claude checks `mcp_tool_ui_meta_v1`, `mcp_read_resource_v1` and `mcp_call_result_not_for_model_v1` plus naming conflicts. Its capture timeout is 20 seconds. Test a cold start. A sufficiently new version alone does not prove support. agy can take MCP servers during session creation but [its ACP runtime](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/packages/provider-acp/src/server/AcpSessionRuntime.ts#L1051) does not implement the [optional MCP Apps runtime](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/packages/provider-core/src/server/ProviderAdapter.ts#L1176). [T3 rejects that case explicitly](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/mcpApps/McpAppRequests.ts#L108).

## What the host can actually do

- [Skills and MCP](https://t3.codes/docs/tools) can discover a tool and start a command or connect to an HTTP service. A command server can be stopped on disconnect. Use thin clients against one profile owner. Session restart may be necessary after setup. The existing [learning skill](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/skills/learnharness/SKILL.md) is intentionally read-only.
- [MCP Apps](https://t3.codes/docs/html-renders) can show an inline or fullscreen resource below a tool call. [Snapshot creation](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/mcpApps/McpAppSnapshot.ts#L59) and [shared limits](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/packages/shared/src/mcpApp.ts#L1) specify a 5 MiB HTML maximum and 2,000 px inline maximum. Use a small bundled shell, package assets explicitly, lazy-load only allowed resources and test the real bundle. A saved visual snapshot does not keep a session alive.
- [App host](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/packages/client-runtime/src/mcpApps/host.ts#L265) accepts tool calls, resource reads, UI messages, context updates and display changes. Limit app-to-host messages to 256 KiB and 16 pending requests. [Context notes](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/mcpApps/McpAppModelContext.ts#L10) cap at 16 KiB. They cannot replace system prompts. Use pagination, checksummed chunks and opaque attachment IDs. Do not assume arbitrary server push or model sampling.
- [Request handler](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/mcpApps/McpAppRequests.ts#L89) resolves the original tool item, provider thread, live session and original server. App visibility is enforced. T3 asks for mutation and thread-message approval. Test whether app-only names survive each provider. If app-only access cannot be enforced, require independent server authorization for learner actions. Do not put solutions or sensitive records into the activation tool result.
- [Sandbox](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/web/src/components/chat/McpAppFrame.tsx#L556), [HTTP response](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/http.ts#L99) and [CSP](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/packages/shared/src/mcpApp.ts#L168) isolate the app. Connections default to none. Inline scripts and blob subframes have specific rules. Direct same-origin routes, localStorage, downloads, arbitrary dynamic module imports, workers and nested demos require individual tests or adapters. Although T3 reads microphone permission metadata, the iframe lacks allow-same-origin. [Browser rules](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia#security) prevent direct capture. T3 composer dictation does not target a lesson field or guarantee the same engines.
- [HTML rendering](https://t3.codes/docs/html-renders) can display self-contained explanations and simulations. Its preview blocks private/local destinations and the reviewed visual interface lacks the MCP App's authenticated lesson-action bridge. Do not use an unauthenticated localhost page, a credential embedded in a saved visual or a public relay. A working chart proves rendering only.
- [T3 delegation](https://t3.codes/docs/subagents) creates a child with its own context, permissions and cancellation behavior. It is initiated by an in-thread agent. [Outside agents and host scripts](https://t3.codes/docs/outside-agents) can drive threads. A local `t3 thread` script can target a provider and model without an extra OAuth flow, but introduces independent threads, broad authority and possible extra turns. An outside MCP client cannot call in-thread delegate_task or html_render. Neither route establishes reliable per-role tool isolation or a replacement for native event streams. Never grant the extension unrestricted thread control implicitly.
- [Custom ACP](https://t3.codes/docs/providers-acp) can launch another agent. It does not inject a replacement controller into the running provider. Switching a thread or using a visible child changes context and should be an explicit choice.

## Authentication and terms assessment

Scope is one person's local installation, using their own authorized accounts. This is a technical assessment, not a legal opinion. Recheck product terms, plan, jurisdiction, organization policy and documented capabilities before release or hosting.

1. **OpenAI.** [Plan access](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan), [non-interactive use](https://developers.openai.com/codex/noninteractive/) and [app-server auth](https://developers.openai.com/codex/app-server/#auth-endpoints) document signed-in Codex and automation. Prefer the existing T3-managed runtime. OpenAI distinguishes existing local/open-source app-server auth from commercial or hosted services and recommends Sign in with ChatGPT for new integrations. Do not build a new login path here. [Terms](https://openai.com/policies/terms-of-use/) restrict automated extraction and bypassing limits. Use supported agent operations and typed task results only. No scraping, general inference service or assumption that unrestricted unattended consumption is covered.
2. **Anthropic.** [Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance) permits end users to sign into the unmodified binary with their own subscription. It prohibits developers collecting credentials or offering their own Claude.ai login or routing users' plan credentials for them. Products using the SDK are directed to API/cloud authentication. Hosted products have additional commercial conditions. [Programmatic CLI](https://code.claude.com/docs/en/headless) support alone does not authorize all third-party subscription automation. Keep tool execution inside the user's official session. Do not claim a separate product-operated SDK backend or LearnHarness's existing CLI bridge is cleared. Gate independent automated roles on current permission and supported billing evidence. If unresolved, block them.
3. **Google.** [Additional terms §6](https://antigravity.google/terms/) permit the unmodified agent via ACP, supported customizations, headless tasks and subagents. They prohibit using its credentials externally or turning it into a raw model backend. Use [native ACP](https://antigravity.google/docs/ide/extensions/acp/) with original tools, one autonomous agent per job. A T3-managed sign-in may be distinct from a terminal login. No copying profiles. A Google model, plan or account does not imply access to every modality.
4. **Fail closed.** No direct credential inspection, token reuse, unofficial endpoints, extra login broker, silent paid fallback or automatic cross-provider retry. Require public provider status or explicit native account selection with policy enforcement. If the billing route cannot be established, report it as unknown and do not start unattended work. Require separate opt-in, limits and revocation for background tasks. Never log auth material. Subscriptions still have limits and may have paid overages. No claim of zero cost. Standalone provider choices remain separate. External search, hosted speech and some plugins have independent requirements. Local Parakeet needs its speech model and audio capture.
5. **License.** [Upstream AGPL-3.0 §§2, 4–6 and 13](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/LICENSE) permits the private working copy and modification. Preserve license and notices. When distributing changes, satisfy applicable source, licensing and modification-notice obligations. A modified version supporting remote network interaction must prominently offer corresponding source to those users at no charge. Keep the application and any T3 proposal independently reviewable. Review bundled dependencies, plugin licenses and distribution before publishing.

## Feature-level feasibility

These are engineering assessments for **unchanged T3**, not test passes. Rows isolate individual layers. A reusable backend does not make its blocked UI accessible. A complete feature inherits every dependency's constraints.

- **H** Host support found. Actual installed versions still need testing.
- **R** Reuse existing LearnHarness logic behind a compatible host.
- **A** Adapter required. Feasible in design, unproven.
- **V** Validation or policy decision required. It may fail.
- **X** Missing host capability for the stated behavior.
- **E** External dependency separate from model authentication.
- **N** Outside this mode or absent in upstream for this provider.


### Activation and runtime

| Capability | Codex | Claude | agy | Dependency or acceptance condition |
|---|:---:|:---:|:---:|---|
| Existing T3 conversation as launcher | H | H | H | Explicit MCP activation. No changes to the default coding session. |
| Selected subscription for normal agent use | H | H | H | Eligible signed-in instance required. No proof of current entitlement. |
| Plain tool discovery and invocation | H | H | H | Respect server allowlists, startup and agent approval. |
| Interactive app in current thread | H | H | X | Host feature only. Needs a LearnHarness UI bundle. |
| App fullscreen, resize and tool resource reload | H | H | X | Check client capabilities and live provider. |
| All lesson controls directly in T3's native composer | X | X | X | No reviewed arbitrary composer extension. |
| Override current coding agent's full instruction and tool set | X | X | X | Role isolation requires another context or host support. |
| Reuse exact provider instance in unattended roles | V | V | V | Task policy, lifecycle and billing require proof. |
| Complete original prompt assets and overrides | R | R | R | Keep prompts and role gates verbatim. |
| Effective prompt precedence and teaching quality | V | V | V | Native prompts remain. Compare behavior with human review. |
| Role model settings, thinking and vision slots | V | V | V | No invented model IDs, enforce modality checks. |
| Exact prompt caching, reasoning traces, usage and cost | V | V | V | Native telemetry varies. Report unknowns honestly. |

### Teaching and evidence

| Capability | Codex | Claude | agy | Dependency or acceptance condition |
|---|:---:|:---:|:---:|---|
| Diagnostic probing and recall | A | A | A | Keep prober tool set, evidence and preconditions. |
| Misconception repair, predictions and step checks | A | A | A | Original teacher sequence and intervention tests. |
| Phase completion and teacher handoff | A | A | A | Preserve committed probe_done and exactly one handoff. |
| Dependency plan validation and revision | R | R | R | Keep graph validation, node tagging and visit semantics. |
| Plan view, session outline and navigation | A | A | X | Preserve plan placement, links, filters and phase boundaries. |
| Multiple choice, free recall, explain and clarification | A | A | X | Use existing docks, native option shuffle and grading rules. |
| Sibling questions, dismissal, retries and ambiguous submissions | A | A | X | Complete pending checks before inference. No duplicate grade. |
| Confidence, learner thoughts, reading notes and working | A | A | X | Keep field distinction, drafts and focus behavior. |
| Practice targeting, adaptive hints and conclusion | A | A | A | Keep retrieval rules and separate practice state. |
| Practice cards, submission attachments and review | A | A | X | Preserve problem identity, correct solution reveal and history. |
| Independent side conversations, stop and context injection | A | A | A | Keep hidden answers out of side context. |
| Side panel, selected-text questions and floating windows | A | A | X | Implement within the embedded workspace. |
| Session queries, grep and evidence provenance | R | R | R | Existing read-only tools with scoped records. |

### Storage and graph

| Capability | Codex | Claude | agy | Dependency or acceptance condition |
|---|:---:|:---:|:---:|---|
| Chat records, saved versions, compatibility guards | R | R | R | No schema migration for integration bindings. |
| History, folders, session search, rename and Markdown export UI | A | A | X | Preserve original omissions and local timestamps. |
| Automatic and manual teaching extraction | V | V | V | Role admission and consent must survive restarts. |
| Notes import, text and PDF conversion | R | R | R | Keep local conversion limitations, including no OCR for image-only notes. |
| Import queue, graph coverage and failure display | A | A | X | Retain retries and uncovered status. |
| Identity audit and validated findings | V | V | V | Prove restricted evidence and structured submission. |
| Proposition merge, simplification, provenance and ledgers | R | R | R | Deterministic store behavior. |
| Graph canvas, source filters, chains, positions, costs | A | A | X | Test large graphs, gestures and render settings. |
| Source moves, deletion and plugin purge | A | A | X | Keep scope checks, busy refusals, destructive confirmations. |
| Persistent jobs, recovery, cancellation and steer delivery | A | A | A | Retain job files and one owner. No replay of uncertain provider work. |
| Exact per-model-request concurrency control | V | V | V | Opaque native loops may only allow job-level throttling. |
| Canonical context, interruption and history recovery | A | A | A | Keep projections and validate provider-specific resume. |
| Compaction matching the original | V | V | N | agy already delegates compaction to its native runtime. |
| Rename, reopen and resume across provider switches | V | V | V | Rebind explicitly. No sharing native session IDs across providers. |

### Specialized tasks and media

| Capability | Codex | Claude | agy | Dependency or acceptance condition |
|---|:---:|:---:|:---:|---|
| Research, URL fetch, briefs and citations | A | A | A | Keep research worker and page fetch policy. |
| Configured search services | E | E | E | Some require separate service keys. No automatic substitution. |
| PDF text, page rendering, selected crops and snapshots | R | R | R | Retain original native tools and file guards. |
| PDF and image multi-step model inspection | V | V | V | Test tool-returned images separately from user attachments. |
| Desktop file paths, folder picker and native drag/drop | X | X | X | Browser file selection does not reproduce Electron path access. |
| Learner image paste, previews and annotated figures | A | A | X | Chunk large assets and retain snapshot identity. |
| Demo generation, headless verification and repair | V | V | V | Needs a usable headless browser and typed native tool traffic. |
| Interactive demos, pinning, inversion and download | V | V | X | Test sandbox nesting, frame lifetime and save permission. |
| SVG, math, diagrams, code, tables and visual explanations | V | V | X | Verify CSP, fonts, rendering and exact mathematical layout. |
| Direct microphone for original dictation fields | X | X | X | Opaque-origin iframe prevents normal web capture. |
| Local Parakeet, speech model management and transcription | A | A | A | Backend reusable. Capture remains blocked. |
| Cloud and custom speech services | E | E | E | Separate opt-in and service requirements. Capture remains blocked. |

### Extensions and application shell

| Capability | Codex | Claude | agy | Dependency or acceptance condition |
|---|:---:|:---:|:---:|---|
| Plugin discovery, trust, enablement, updates and settings | A | A | A | Keep trusted local code boundary. Restrict host operations. |
| Plugin tool definitions, questions, problems and submissions | A | A | A | Preserve validation, ordering and replay. |
| Plugin records, session kinds, custom phases and trees | A | A | A | Keep binding rules, free agents and read-only recovery. |
| Managed plugin agents and durable tasks | V | V | V | Require bounded tools, submission schemas and recovery. |
| Raw plugin stream or complete on subscription alone | V | V | N | No general API inferred. agy explicitly refuses this. |
| Arbitrary dynamic community UI code | V | V | X | CSP, module imports, origin and trust require review per plugin. |
| Flashcards, generation, file facts and FSRS-6 review | V | V | X | Check worker admission, review scheduling and persistence. |
| Coding Questions and Drawing Pad | V | V | X | Verify editor, pointer, images, focus and submissions. |
| Rich Code Blocks and Session Notes | V | V | X | Check rendering, execution isolation and persisted notes. |
| Plugin panels, widgets, menus and shortcuts | V | V | X | Scope to the lesson surface, verify overlays and keyboard focus. |
| Theme editor, custom themes, layouts and accessibility | A | A | X | Persist through host services. Test light, dark, keyboard and zoom. |
| Settings, prompt editing and role controls | A | A | X | Use scoped controls. Keep secret input out of the app bridge. |
| Standalone API keys and custom model connections in this mode | N | N | N | Retain only in standalone mode under the specified inference constraint. |
| Electron updater, OS menus, shortcuts and window behavior | X | X | X | Separate host owns these. Exact desktop-shell parity needs a host equivalent. |
| Durable live view after provider shutdown | X | X | X | T3 snapshots persist. Interactive reconnection needs a live session. |
| Unattended background completion after MCP client exits | V | V | V | Requires independent owner, authorized execution and reliable reattachment. |

## Host capabilities outside this project

The following Phase 1 analysis describes what upstream support would require. Do not patch T3. See [Phase 2 results](phase-2.md) for the current evidence.

1. **To display a lesson on agy**, implement capture and the optional listTools, callTool and readResource interface for trusted, configured MCP servers. Prefer a provider-independent capability in the existing [MCP gateway](https://github.com/pingdotgg/t3code/blob/ebfba7879195ab4d3e75bec0995c851ce61c3e08/apps/server/src/mcp/McpGateway.ts) rather than an agy-specific UI. Correlate actual server identity, checked tool metadata and call ID, then reuse snapshot capture, app-only visibility checks, approvals and the existing frame. First prove that ACP preserves enough call identity. If it does not, the gateway must observe the real server call and produce a verified app reference. No trusting model text. A boolean feature flag alone cannot work.
2. **To restore dictation**, add an opt-in host microphone request with a visible indicator, start/stop consent, bounded audio transport and cancellation on teardown. Route samples only to the selected lesson transcription engine. For native folder paths add a separately permissioned picker or scoped file handles. Keep opaque frame isolation. A local native capture helper could avoid a T3 patch, with extra installation, permission and remote-device trade-offs.
3. **To preserve role ownership while retaining T3 profiles**, if task tests fail, add a narrowly scoped provider-task service for approved integrations. Require explicit user choice, pinned instance, isolated context, supported instruction modes, constrained tools, typed events, attachments, quota, cancellation and resumable job handles. No raw completion API or credential access. Whether each harness supports the required controls is an independent gate. This is larger than a renderer patch.
4. **To keep interaction after disconnect**, support explicit reattachment to a verified app server without a new inference turn, preserving user authorization. If reopening manually is accepted, existing live-session behavior may suffice. For full plugin and desktop parity, investigate an origin-isolated trusted application surface with signed assets, bounded event streaming, per-capability prompts and desktop services. No general relaxation of CSP.
5. **No T3 change alone** can assure equivalent model judgments, restore undisclosed reasoning or grant forbidden raw plugin inference. Preserve upstream limitations. If a requirement remains absolute, record a blocked release and leave standalone functionality intact.
