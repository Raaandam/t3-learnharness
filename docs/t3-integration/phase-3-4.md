# Phases 3 and 4: lessons and background work

30 December 2026. The user limited this work to Codex and Claude Code, left Antigravity as it is, and approved T3-managed agents, a permanent project MCP server and one background-work opt-in per lesson. The user asked for no extra live worker runs during development. [Setup and behavior](../../integrations/t3/README.md)

## Results

| Area | Evidence |
|---|---|
| Probe, handoff, plan, check, repair, side question, resume | Passed offline through the MCP server |
| Practice problems | Passed offline |
| Original controls in T3's host code and sandbox | Passed in headless Chrome, including a refused save and a retry |
| Lesson card delivered to a live thread | Passed on Claude Code and Codex-Personal Astra. Codex B1 was out of credits. Nobody submitted an answer in those runs. |
| Extraction, review, graph merge | Passed offline with scripted workers in separate processes |
| Research, PDF, figure and demo workers | Passed offline with scripted workers. No web request was made. |
| Opt-in, stop, usage limit, silent worker, provider change | Passed offline |
| Figure and interactive demo inside the card | Passed in T3's host code and sandbox |
| Selected upstream tests | 427 of 427 passed |
| Type check, including plugins | 0 errors |

**No real subagent has run a background job yet, and no learner has answered a card in a live T3 thread.** The scripted workers prove the server's rules. They do not show how reliably a model follows `lesson_workers`, or how T3 presents the approvals.

## How the original code is reused

LearnHarness workers accept an injected model engine. `worker.mjs` supplies one that waits for the subagent's next MCP call. The original extractor, auditor, research, PDF, figure and demo code runs with no change to its rules. Small source changes moved shared schemas and prompts into modules the server can import, and exported the extractor and auditor.

Extraction and review are separate jobs with separate subagents. One graph job runs at a time across the whole profile, so each review sees the previous merge.

## Still missing

| Capability | State |
|---|---|
| Notes import, practice chosen from the graph, saved-session evidence, `show_image` | Not connected yet |
| Five core plugins | Not connected yet |
| Settings and prompt overrides | Not connected yet. Factory defaults apply. |
| Conversation compaction | T3's agent compacts its own context. The lesson record stays complete. |
| Dictation | Blocked. T3's sandbox gives the card no microphone. |
| Antigravity card | Blocked. T3 passes it text only. |
| Existing LearnHarness data | Deliberately separate |
