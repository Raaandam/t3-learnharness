# LearnHarness lessons in T3 Code

This MCP server runs LearnHarness lessons inside a T3 conversation on Codex or Claude Code. T3 Code itself is unmodified. The current T3 agent writes each teaching step. LearnHarness validates the step, grades answers and saves the lesson. The lesson card uses the original question and practice controls.

## Use it

1. Build the card with `node scripts/phase2-build.mjs --lesson`. Build it again after you change a component or a `.jsx` file here.
2. Register `node integrations/t3/server.mjs` as an MCP server for this project in T3.
3. Start a new T3 thread in this project and ask: "Use LearnHarness to teach me how area scales."

An open thread keeps the server version it started with.

Lessons are saved in `integrations/t3/data`. This is a test profile. It does not read or change lessons from the LearnHarness app.

## Background work

Background work is off until the learner turns it on in the lesson card. It then stays on for that lesson. T3 may still ask for its own permissions.

| Job | Starts when | Subagents |
|---|---|---|
| Extraction, then review | About 4,096 tokens of teaching are not in the knowledge graph, or the learner presses "Extract now" | Two. The reviewer never sees the lesson. |
| Research | The teacher or prober asks for it | One |
| PDF reading | The teacher or prober asks for it | One |
| Figure, including marks on an image or PDF page | The teacher asks for it | One |
| Interactive demo | The teacher asks for it | One |

The T3 agent calls `lesson_workers` and starts one native subagent per job. Each subagent calls `worker_start`, `worker_tool` and `worker_finish`. `worker.mjs` runs the original LearnHarness worker loop and puts the subagent in the place of the model call. The original prompts, tools, validation and forced checks still apply.

Background work stops for the lesson when:

- the learner turns it off
- a worker reports a usage limit, a cancellation or an unavailable provider
- a running worker is silent for 10 minutes, which is how a cancelled subagent looks to the server
- another provider resumes the lesson

The server sees the provider, not the account. It cannot detect a switch between two accounts on the same provider.

A failed job is retried once. Results wait until the teacher's next step, so they never replace a question the learner is answering.

## Differences from the original workers

- Demos must keep everything inline. T3 blocks network access inside the card, so the demo test applies the same rule.
- Demos are tested in an installed Chrome. The original helper would download Electron.
- Without a search key, the research worker uses the T3 agent's own web search.
- Worker token usage is not recorded, because T3 does not report it to MCP servers.

## Checks

```
node integrations/t3/check-workers.mjs [consent] [graph] [artifacts] [files]
node scripts/phase2-host-probe.mjs <T3 clone> <headless Chrome> <Effect node_modules> --lesson
```

Both run offline and use no model. Set `CHROME_PATH` if Chrome is not in its default folder.
