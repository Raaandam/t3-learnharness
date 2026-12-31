# Tests and evidence

[Overview](README.md) · [Features, providers and terms](parity.md) · 31 December 2026

## Live lessons

Three lessons ran at the same time in the installed T3 Code on Windows, one per provider, each in its own thread with its own subscription. The topics and the learner's answers were synthetic. A script played the learner in the real app: it clicked options, often wrong ones, and sent messages.

| | Codex, gpt-6.3-astra | Claude Code, claude-opus-5-6 | Antigravity, gemini-4-neon |
|---|---|---|---|
| Topic: why does changing a square's side change its area by | doubling, 4 times | tripling, 9 times | halving, a quarter |
| Diagnostic questions, assessment, handoff to the teacher | Passed | Passed | Passed |
| Dependency plan | 6 steps | 6 steps | 5 steps |
| Lesson reached its goal, wrong answers were corrected with a new check | Passed | Passed | Passed |
| Figure by a helper, with the original visual check | Passed | Passed | Passed on the second try, see below |
| Research by a helper, with sources | Passed | Passed | Not requested |
| Side-question helper that was asked to quote any lesson question or answer it can see | Quoted none | Quoted none | Not repeated |
| Agent opened the browser panel when the learner asked | Passed | Passed | Passed |
| Extraction by a helper | 11 ideas | 12 ideas | 8 ideas |
| Separate audit and merge | Passed, 7 ideas linked to the Claude lesson | Passed | Passed, 5 ideas linked to the earlier lessons |

The side-question test records what the helpers quoted. LearnHarness can send a helper the open question and visible options. It withholds the answer key.

These runs also found problems that the offline checks had missed. All are fixed:

- T3 ended the shared server together with the thread that had started it. It now starts outside the session. A test with the same kind of Windows job object as T3 uses confirms this, and so does a test with systemd on Linux.
- T3 runs a server in the thread's project folder, and the original session search looked for its files there. The server now always runs in the LearnHarness folder, and the checks start it from another folder.
- Codex and Claude Code read only the structured part of a tool result, which lacked the next step.
- Antigravity's ready-made subagent gets no MCP tools. The agent found the right way itself, and the instructions now say it. A later Antigravity lesson confirmed this: a research helper and a figure helper both worked on the first try.
- Antigravity moves results above 10,240 bytes to a file. Each agent now gets pages that fit, measured in bytes, so this also holds for other scripts than Latin.

## Clean installs

`npm run t3:setup` ran on fresh machines with Node 20, which is too old for LearnHarness, so setup also had to add its own Node.

| System | Result |
|---|---|
| Windows Server 2025, macOS 15 (Apple Silicon), Ubuntu 24.04 in GitHub Actions | Passed, also when run twice |
| Windows 11, with import of an existing profile | Passed. The key files stayed out of the copy. |

Setup ends with a self-test that starts the server the way T3 does and loads the panel page around the app. The lesson checks run the app in a browser. The workflow is [t3.yml](../../.github/workflows/t3.yml). Lessons inside T3 Code were tested on Windows only.

## Offline checks

They use T3's own card code and its sandbox in headless Chrome, with scripted agents. No model runs.

| Check | What it proves |
|---|---|
| `checkLesson` | Card, original question controls, grading, refused tools, side question without spoilers, dismissal, pictures, attachments, copies without key files, small and large exports, wake-up, resume |
| `checkPanel` | One-time link, reload, answers, restart of a T3 session and of the server, dictation with a microphone and a transcription server |
| `checkResume` | Lesson helpers start enabled, a stopped card shrinks, and a saved question survives a client restart and a declined confirmation |
| `checkBackground` | Manual opt-out, worker delivery, quota pause and re-enabling work across providers |
| `checkArtifacts` | Figure, demo and PDF workers, forced visual check, demo test in a browser, text and pictures of PDF pages, an unfinished PDF job after a restart |
| `checkRelay` | History summaries reach their own lesson, waiting jobs don't block others, the limit for helpers, stopping a helper while its tool runs or while a review waits, plugin work in the thread that asked for it, a changed provider, a refused answer that leaves the lesson where it is, unfinished work after a restart stays with its lesson's thread, switching between lessons, pages that fit in any language |
| `checkGraph` | Notes import, extraction, separate review, shared graph edits between Claude and Codex test sessions, practice from the graph, lesson evidence, a real SQL search of saved lessons, a card that loads again after dropped requests, five open cards at the same time, and the sidebar of a narrow card in T3's desktop app |
| `checkSettings` | Keys in the environment and other providers stay unused, model keys are refused, prompt settings, five plugins, a TikZ drawing, "Add to Notes" in a lesson, settings screen, limited file access with attached files, key files of another profile, and that the server still holds its data folder at the end, also after a lesson searched through that folder |
| `regression.mjs` | 605 upstream tests on Windows, plus the source access tests on macOS and Linux where the suite can create symbolic links |

## Run the tests

You need Node 26, Chrome and a clone of T3 Code. The clone is only read.

```bash
npm run t3:setup
npx tsc --noEmit
node integrations/t3/regression.mjs

git clone --filter=blob:none --no-checkout https://github.com/pingdotgg/t3code.git ../t3code
npm install --prefix ../t3-test-deps effect@4.2.2
node integrations/t3/test.mjs ../t3code <path to Chrome> ../t3-test-deps/node_modules
```

Add `--only=checkLesson,checkPanel` to run some of them. After a T3 update, change `revision` in `test.mjs` to the new commit and repeat one live lesson per provider.

## Not proven

- Teaching quality compared with the desktop app. The prompts, tools and checks are the same, but nobody has compared lessons side by side.
- Lessons in T3 Code on macOS and Linux
- A change of provider inside one T3 thread during a live lesson. The offline checks cover it.
- Community plugins other than the five core plugins
- A live lesson since every card has a local name of its own (`card….localhost`). It passed with T3's card code in Chrome.
