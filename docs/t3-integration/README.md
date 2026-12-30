# LearnHarness inside T3 Code

**[Phases 3 and 4](phase-3-4.md)** · Codex and Claude Code lessons and background work pass offline checks. Live worker runs are untested.

**[Phase 2 results](phase-2.md)** · All three providers ran a live preview. The original question card passed an isolated submission test. No live T3 session mounted the card.

## Phase 1 architecture proposal

**Full parity on unchanged T3 is blocked.** Use the existing T3 conversation to open an inline lesson workspace. Keep the original React controls and LearnHarness's server in charge of the lesson. Use an official agent for each real teaching or worker task. The enclosing chat should never repeat, grade or summarize a response the lesson agent already produced.

The distinction that matters is between **opening a lesson in this thread** and **taking over the exact coding agent already running here**. The former is worth prototyping on Codex and Claude. The latter would require control of system instructions, tool permissions, continuation, background jobs and native events that an ordinary MCP server does not receive. A lesson in its own context inside the thread is the recommended compromise. If literal reuse of the running provider session is mandatory, stop at the feasibility finding.

[Feature and provider matrix](parity.md) · [Source inventory and prompt fingerprints](source-inventory.md) · [Modification plan and verification](verification.md)

Reviewed [LearnHarness 3b2eedf](https://github.com/amosblomqvist/learnharness/tree/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0) and [T3 Code ebfba78](https://github.com/pingdotgg/t3code/tree/ebfba7879195ab4d3e75bec0995c851ce61c3e08). Enumerated all 1,679 tracked LearnHarness files, scanned 1,669 as text and traced selected implementation paths manually. The appendix indexes 111 source files referencing Pi, 23 prompt fragments, 56 API routes and 82 candidate browser dependencies. T3 inspection targeted providers, app lifecycle, permissions, orchestration, client messaging and sandboxing across a 41,839-path tree. This is static evidence. No accounts, personal records or inference were used. Local versions were Codex 0.180.0 and Claude Code 2.1.358. No agy command was found on PATH. T3 can manage its own installation. These observations do not establish the active T3 build or provider versions.

## Current architecture

```mermaid
flowchart TD
  U["Learner"] --> V["Next / React session, question and practice docks"]
  E["Electron desktop capabilities"] --> V
  V -->|"answer, confidence, reasoning"| API["Chat API and input validation"]
  API --> H["One live turn per chat · readiness · compaction · save input"]
  S["Chats, settings, overrides, side history"] --> H
  H --> F["Prompt fragments + role tools + saved history"]
  F --> P["Probe → plan and teach / practice / plugin kind"]
  P --> A{"Agent factory"}
  A --> I["Pi Agent loop"]
  I --> M["Pi streams, subscription bridges or Claude CLI bridge"]
  A --> G["Native agy ACP loop + scoped MCP tools"]
  I <--> T["Validated domain tools"]
  G <--> T
  T --> Q["Question pending · resume on learner answer"]
  Q --> V
  T --> J["Durable jobs · dispatch and delivery"]
  J --> W["Research / demo / PDF / visual / plugin workers"]
  W --> R["Role engine or native agent"]
  R --> J
  J -->|"steer or wake"| H
  I --> O["Event replay, settle, plan and usage"]
  G --> O
  O --> S
  O --> V
  V --> B["Independent side thread"] --> R
  S --> X["Eligible teaching evidence"]
  N["Notes import"] --> X
  X --> K["Extract → identity audit → merge and coverage"]
  K --> D["Graph, chains, sources and positions"]
  D --> T
  D --> V
```

### Preserving teaching behavior

The [methodology](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/docs/teaching-methodology.md) and [prompt composition](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/prompts/README.md) define a sequence. Elicit the learner's current understanding, identify missing prerequisites, build a minimal dependency path, invite a prediction, teach one reasoning step, check understanding and repair gaps. Practice tests retrieval without naming the required technique. A stored proposition records an idea encountered. Mastery requires separate evidence. Preserve confidence, reasoning, attempts and verdicts individually.

The [role builder](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/teacher-agent.ts#L104) composes ordered, gated fragments, saved overrides, shared voice and accuracy instructions, session evidence, plugin recipes and role-specific tools. Preserve exact source and composed text, including disabled segments. Worker and plugin instructions also live in code. Compare those at dispatch in fixture tests. Provider-native instructions can alter effective priority and behavior even if the source matches.

### Model dispatch and storage trace

| Path | Current implementation | Integration boundary |
|---|---|---|
| Configuration | [Roles](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/config.ts#L47), settings-resolution, model catalog and [engine selection](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/models.ts#L279) resolve session, Strong/Cheap/Vision slots, overrides, thinking, cache and credentials. | Resolve an explicitly allowed instance and model for every role. Require background consent. Surface missing vision, quota or unsupported settings. |
| Main turn | [handleChatInput](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/chat-handler.ts#L322) validates inputs, gates liveness and builds free, practice, teacher or prober at lines 1022–1068. [UI stream](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/pi/ui-stream.ts#L360) runs the agent and settles output. | Retain commit order, partial replies, tool IDs, cancellation, steers, 409 conflict and replay. Adapt native events here. |
| Pi | [Factory](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/app-agent.ts) creates a Pi Agent. [Pi](https://github.com/earendil-works/pi/tree/main/packages/agent) handles messages, tools and streaming. Pi AI also supplies types, catalogs and schemas. Both pinned at 1.10.0. | Retain data contracts, validators, tool definitions, projections and fixtures. One official harness owns each native model/tool loop. Keep Pi state/event interfaces. |
| Transports | [models.ts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/models.ts#L308) rejects raw agy streams. Other paths include registered providers, custom endpoints, ChatGPT and other subscription streams, web and Electron credential bridges. | Integrated mode must never fall through to these credentials, catalog calls, fallback routing or API billing. Preserve standalone paths separately. |
| Checks | [Question flow](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/docs/architecture.md#teaching-and-practice) stops with an unsaved placeholder. The real answer completes the tool later. The client shuffles and grades selections. Free responses have committed references. | Keep original mapping and grading. Resolve all sibling questions before inference. Preserve dismissal and recovery. Successful probe_done schedules a fresh teacher handoff. Track plan visits by node tags. |
| Side questions | [Side stream](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/side-chat.ts#L174) uses a dedicated agy agent or tool-less direct stream at line 218. Server and core side-chat modules redact unseen keys and inject exchanges into the main lesson. | Separate bounded context and cancellation per step. Never expose pending solutions to the side agent or wrapper. |
| Workers | [Runner](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/runner.ts#L193) routes research, demo, visual and PDF jobs. [runSubagent](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/pi-run.ts#L81) serves research, demo, submission agents and plugin tasks. | Preserve FIFO admission, result delivery, authority checks and retry state. A native task limit differs from the original per-request limit. |
| Visual and PDF | [Visual](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/visual-maker.ts#L380) and [PDF](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/pdf-reader.ts#L305) have special agy loops and direct streams at lines 665 and 584 respectively. [Demo builder](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/demo-builder.ts#L213) executes browser verification. | Adapt both special loops. Keep native PDF rendering, consulted pages, image feedback, SVG repairs, annotations and verification. Use the existing headless Chrome fallback without opening a visible tab. |
| Extraction | [Extractor, notes and auditor](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/extraction.ts#L497) use [validated submission](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/subagents/submit-agent.ts#L84). Session stages at 1188 and 1224. Notes have a separate input path. | Keep anchors, restricted auditor input, deterministic merge, chain simplification, serial chunks, audit-through-merge lock and coverage after writes. Never extract from the outer coding transcript. |
| Compaction | [Summarizer](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/compaction.ts#L66) runs a tool-less call on the conversation engine. Native agy skips app compaction at lines 340 and 370. | Record native compaction separately. Avoid duplicate summaries. Verify history handoff after resume and model changes. |
| Plugins | [Managed agents](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/plugin-agents.ts#L297), [detached workers](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/plugin-workers.ts#L220), [direct stream and complete](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/plugin-inference.ts#L228). Flashcards uses registered workers. | Preserve schemas and managed tasks. The agy guard already refuses raw plugin inference. Arbitrary raw completions cannot be promised on subscription harnesses. |
| Recovery | [Jobs](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/server/jobs.ts#L872), worker admission, saved-work consumption, [store contracts](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/core/ports.ts) and [storage](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/docs/architecture.md#storage-and-notifications). | One writer per profile regardless of MCP session count. Preserve delivery obligations. Never assume exactly-once model execution on process loss. |

[Claude reference](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/docs/claude-code.md) uses an opt-in CLI, minimum 2.1.259, temporary workspace, [stream JSON, system prompt file and strict MCP config](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/claude-code/stream.ts#L101). Authenticated requests must match streamed intent, name, arguments and call identity. LearnHarness controls outer continuation and may retain a compatible child. Reuse the tool correlation design. An existing T3 Claude query operates under different instructions and does not guarantee subscription billing.

[Antigravity reference](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/docs/antigravity-acp.md) checks 1.5.28 or newer, launches the official native ACP runtime, appends instructions and gives it scoped temporary MCP tools. It verifies continuation identity, supports validated handoff and prevents raw inference. Reuse the [native event adapter](https://github.com/amosblomqvist/learnharness/blob/3b2eedf2f3a6dbdeb0f3f6ee86fa35366fd2b7f0/src/agent/antigravity/acp-agent.ts#L511) design. T3's independently launched agy session has its own controller. Never attach two controllers to one conversation.

## Proposed architecture

```mermaid
flowchart TD
  T["Existing T3 conversation · chosen provider"] -->|"explicit activation"| O["Open or resume LearnHarness MCP tool"]
  O --> U["Inline MCP App · original React controls"]
  U <-->|"approved actions and revisioned reads"| B["Scoped UI transport"]
  B <--> L["One local LearnHarness host per profile"]
  L <--> D["Original stores and job recovery + separate binding index"]
  L --> S["Role selection, prompts, tool policy and dispatch consent"]
  S --> R{"One authorized task owner"}
  R -->|"preferred if proven"| H["T3-managed isolated provider task"]
  R -->|"alternative by approval"| C["Official local CLI session with matching user profile"]
  H --> A["Codex app-server / Claude Code / agy ACP"]
  C --> A
  A <-->|"validated domain tools"| L
  A --> E["Correlated events and settlement"] --> L
  X["Missing T3 support · agy view, audio and selected task controls"] -.-> U
  X -.-> H
```

The two execution routes are alternatives. Neither should be an automatic fallback. A local service is needed for storage, plugins and jobs. It has no separate user-facing window or browser tab.

1. **Activate.** A short skill or explicit MCP invocation opens an existing lesson or creates one. Return a short status and a versioned `ui://` resource. Keep activation separate from teaching. Require explicit selection of project context to share.
2. **Bind.** Verify the originating MCP session, user scope and selected lesson. Never trust a model-supplied thread ID. Prove whether T3 conveys authenticated thread and provider identity. Otherwise require explicit selection and scoped binding on reconnect or add a host capability. No durable secrets in app HTML or transcripts. Invalidate action authority on provider switch.
3. **Interact.** Mount one lesson root with its own composer, dock, panel and graph. Slider changes stay local. A complete response is one approved mutation. Never label a write read-only. Use bounded, revisioned resource reads while active. The reviewed host lacks a general-purpose event subscription. Recover state on remount. Avoid a chat turn per UI event.
4. **Teach.** Validate IDs, revisions and evidence. Give one native runtime the full role prompt and authorized tools. Acknowledge the invoking tool promptly. Never wait on the same agent inside its own tool. Queue work, dispatch separately and reconcile. Preserve pending work if the selected role or authority is unavailable.
5. **Persist.** LearnHarness owns lesson truth. T3 keeps the app reference and optionally a learner-approved summary. Put bindings and replay receipts outside the original versioned records. Distinguish view close, pause, stop, revoke and delete.

### Alternatives

| Approach | Principal advantage | Decisive trade-off |
|---|---|---|
| Skill and prompt pack | Same agent and context | Loses original state machine, controls and job lifecycle. Reject. |
| Coding agent calls domain MCP tools directly | One foreground loop | Competing instructions, tool access, phase transitions and unattended work remain uncontrolled. Useful for activation. |
| Inline workspace and T3 tasks | Best fit for existing profiles and one visible conversation | Requires proving isolation, events, authority and lifecycle. Preferred experiment. |
| Inline workspace and LearnHarness-managed native agents | Best reuse of agy and Claude integrations | Separate native sessions. Login sharing depends on official profiles. Requires Codex frontend and policy review. Does not meet strict T3-managed execution. |
| Dedicated ACP provider | Can translate input, cancellation and output | Changes provider, gains no automatic UI bridge or right to reuse another agent's session. |
| Desktop, browser or embedded localhost | Closest original standalone behavior | Separate surface or mismatched origin. Blind embedding would expose an unauthenticated app. |
| Upstream T3 additions | Close host gaps for multiple integrations | Depends on adoption. Cannot confer provider permissions or guarantee model quality. |

**Decision.** Keep T3 Code unmodified throughout the project. Test each provider independently. Record missing host capabilities as blockers and retest them when T3 ships an update. Do not ship a two-provider approximation as full parity.
