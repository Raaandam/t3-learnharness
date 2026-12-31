# LearnHarness inside T3 Code

LearnHarness runs in a T3 conversation with its original server code, prompts, screens and storage. The conversation's own agent takes the place of the model API. T3 Code is unmodified.

- [Install and use](../../integrations/t3/README.md)
- [Features, providers and terms](parity.md)
- [Tests and evidence](verification.md)

Based on LearnHarness `b33ad5fc`. T3 behavior was read from its source at [`ebfba787`](https://github.com/pingdotgg/t3code/tree/ebfba7879195ab4d3e75bec0995c851ce61c3e08) and then tested in the installed app. Last reviewed 31 December 2026.

## LearnHarness today

```mermaid
flowchart TD
  UI["React pages: questions, practice, graph, settings"] --> API["Next.js API routes"]
  API --> TURN["Turn service: one live turn per lesson"]
  TURN --> ROLE["Prober, teacher and practice agents: prompts, tools, history"]
  ROLE --> LOOP["Pi agent loop"]
  LOOP --> MODEL["Model API, subscription or Claude Code CLI"]
  ROLE --> AGY["Antigravity through ACP"]
  LOOP <--> TOOLS["Checked lesson tools"]
  TOOLS --> JOBS["Jobs: research, PDF, figures, demos"]
  JOBS --> LOOP
  TURN --> EXTRACT["Extraction and separate audit"]
  EXTRACT --> LOOP
  TURN --> STORE["Lessons, graph and settings in files"]
  EXTRACT --> STORE
```

Every model call of the main agents, helpers, side questions, extraction, history summaries and plugins goes through one place in the source, `src/agent/models.ts`. The integration adds one more provider there.

## LearnHarness in T3

```mermaid
flowchart TD
  subgraph T3["T3 Code, unmodified"]
    THREAD["Conversation: Codex, Claude Code or Antigravity"]
    HELPERS["The agent's own subagents"]
    CARD["Card in the conversation, or the browser panel"]
  end
  THREAD <-->|"MCP tools"| MCP["server.mjs, one per T3 session"]
  HELPERS <-->|"MCP tools"| MCP
  CARD -->|"original pages, private token"| HOST
  MCP <--> HOST["host.mjs, one per data folder"]
  subgraph LH["Original LearnHarness code"]
    HOST --> ROUTES["API routes, turn service, jobs, plugins"]
    ROUTES --> PI["Pi agent loop and checked tools"]
    PI --> PROVIDER["Provider: T3 agent"]
    ROUTES --> FILES["Lessons, graph, settings"]
  end
  PROVIDER --> RELAY["relay.mjs"]
  RELAY <-->|"request and reply"| HOST
```

What happens in one step:

1. The learner answers in the app. The original API route checks and saves the answer.
2. The original loop builds the model request with its prompt, tools and history.
3. The relay hands that request to the agent, which is waiting in `lesson_next`. After the first time it sends only what is new.
4. The agent answers with `lesson_reply`: text, LearnHarness tool calls, or both.
5. The original loop checks the calls, runs them, saves the result and shows it. Then the agent waits again.

LearnHarness keeps every decision it makes today: which role is active, which tools exist, what counts as a valid plan or question, how answers are graded, and what is saved. There is one agent loop per task. Opening the app, moving a slider, or answering one of several open questions costs no model call.

### Parts

| File in `integrations/t3` | Job |
|---|---|
| `server.mjs` | MCP server T3 starts for each session. Offers the lesson tools and the card. |
| `start.mjs` | Starts the shared server outside the T3 session, because T3 ends everything a session started |
| `host.mjs` | Shared local server. Runs the original API routes, pages, jobs and plugins. |
| `relay.mjs` | Turns model requests into work for T3 agents, and holds background work until the learner allows it |
| `card.html` | Frame of the card and the browser panel, with the agent's state and the background choice |
| `client.jsx`, `boot.js`, `next.jsx` | Start the original React app without Next.js and without its own web origin |
| `install.sh`, `install.ps1` | One-command install and update: download, then `setup.mjs` |
| `build.mjs`, `setup.mjs` | Build and setup |
| `check.mjs`, `test.mjs`, `regression.mjs` | Tests |

### Changes to original files

The integration adds 173 lines and removes 24 across eighteen files, including twenty lines in the main README. The normal app works as before. Only its file tools now also keep the keys of the T3 version closed.

| File | Change |
|---|---|
| `src/agent/t3.ts` (new) | The "T3 agent" provider |
| `src/agent/models.ts` | Registers that provider |
| `src/core/settings-resolution.ts`, `src/server/plugin-inference.ts` | Let T3 set one model for every role, lesson and plugin, whatever a saved setting names |
| `src/agent/background-capture.ts`, `src/agent/subagents/pi-run.ts`, `src/agent/plugin-agents.ts`, `src/server/compaction.ts` | Tell the relay when a background run starts and ends, which lesson it belongs to, and whether the lesson waits for it |
| `src/agent/subagents/visual-maker.ts` | Lets T3 make figures on a PC without Chrome |
| `src/agent/subagents/extraction.ts` | Says in the graph that background work is off |
| `src/agent/tools/fs-shared.ts` | Keeps the lesson's file tools away from the local server's token, the key files of other LearnHarness profiles and T3's private data |
| `components/ui-preferences.ts` | Sends panel changes to the T3 server so it can keep layouts saved by other cards |
| `components/settings/keys-section.tsx` | Hides the model providers in T3 |
| `src/agent/side-chat.ts` | Gives a side question its own ID, so its helper never shares the lesson agent's context |
| `src/server/model-catalog.ts`, `src/server/pricing.ts` | Offer only this provider and show no price or limits for it |
| `package.json` | `t3:setup` and `t3:build` |

### Follow upstream

```bash
git remote add upstream https://github.com/amosblomqvist/learnharness.git   # once
git fetch upstream
git merge upstream/main
npm run t3:setup
```

Then run the [tests](verification.md#run-the-tests). A new API route or page works without a change, because the server finds routes by their file names. These upstream changes need attention: a new kind of model call outside `models.ts`, a page that shows a component the build can't find by its import from `@/components`, a new Next.js function in client code (`next.jsx`), and a new Electron-only function in the interface (`boot.js`).

## What T3 can't do, and how it is solved

Nothing here needs a change to T3. The third column names the smallest T3 change that would remove the workaround.

| Limit in T3 | Solution used | Smallest T3 change | Alternatives not chosen |
|---|---|---|---|
| Antigravity conversations show no MCP cards | T3's own browser panel, opened by the agent with `preview_open` | Card capture in the ACP adapter | Text-only lessons lose the controls. T3's HTML renders can't reach a local server. |
| A card is a page without a web origin, and the browser refuses such a page the microphone. T3's own microphone permission for cards doesn't change that. | "Browser panel" button. The panel may use the microphone. | A web origin of its own for each card | A separate recorder program |
| The browser panel can't send a message to the thread | The bar asks the learner to write "continue" after a long break | A message bridge for panel pages | Starting a turn through T3's command line needs wide access to all threads |
| An agent can't be woken without a message | The agent keeps waiting in `lesson_next` for about ten minutes, then the card asks T3 to continue. Each repeated call is a small model step: one every 45 seconds with Codex and Antigravity, one every 4 minutes with Claude Code. | A server-started turn, with permission | A separate agent process would duplicate the loop and the login |
| T3 ends every process a session started | `start.mjs` starts the shared server through WMI on Windows and `systemd-run` on Linux | None needed | One server per session can't share jobs or lessons safely |
| A card can't save files above 25 MB | The browser panel saves them | A higher limit | None |
| The page can't see file paths | Attachments are copied to the data folder | File paths for trusted pages | None |
| T3 owns the agent's base instructions | The original prompt goes to the agent as the first lesson request | A way for an MCP server to start a clean context | Replacing T3's prompt is not supported |
| T3 remembers a server's old tool list | Start another thread after an update | Refresh the list when a session starts | None |

Two parts of the desktop app have no place in T3: the app updater and the system menus. The update command replaces the first.

The base-instruction limit is the one that can affect teaching. The agent has T3's coding instructions and the original LearnHarness prompt. The loop, tools and checks are the original ones, but the wording of a lesson depends on the model in the thread, as it does in the desktop app.

## Phases

| Phase | Result |
|---|---|
| 1. Audit, feasibility, plan | Done |
| 2. Test each provider's tools, cards and subagents | Done |
| 3. First lesson and background work, hand-made | Done, then replaced by phase 4 |
| 4. Run the original app | Done |
| 5. Browser panel, voice, attachments, all three providers | Done |
| 6. One-command install, import of existing data | Done |
| 7. Live lessons on each provider | Done, see [evidence](verification.md) |
