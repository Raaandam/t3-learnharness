# Features, providers and terms

[Overview](README.md) · [Tests and evidence](verification.md) · 31 December 2026

## Providers

| | Codex | Claude Code | Antigravity |
|---|---|---|---|
| How T3 runs it | Codex app server | Claude Agent SDK with the installed Claude Code | `agy` through ACP |
| Sign-in | ChatGPT account in T3 | Claude subscription in Claude Code | Google account in T3 |
| Lesson tools through MCP | Yes | Yes | Yes |
| Where the app appears | Card or browser panel | Card or browser panel | Browser panel |
| Agent opens the browser panel itself | Yes, `preview_open` | Yes, `preview_open` | Yes, `preview_open` |
| What the agent reads from a tool result | The structured part if there is one | The structured part if there is one | The text part |
| Longest wait in one tool call | About 1 minute, LearnHarness uses 45 seconds | 5 minutes without progress, LearnHarness uses 4 minutes | LearnHarness uses 45 seconds |
| Helper agents | Codex subagents | Agent tool | Antigravity subagents |

Each provider completed live lessons on its own. See the [evidence](verification.md#live-lessons) and [what is not proven](verification.md#not-proven).

## Features

**Original** means that the original code runs unchanged and gets the T3 agent as its model. **Adapted** means that the feature is complete but reaches T3 in another way, described in the last column.

### Teaching

| Feature | State | Note |
|---|---|---|
| Teaching method, all prompts, prompt settings | Original | The composed prompt goes to the agent word for word |
| Diagnostic probing and recall | Original | |
| Assessment, handoff from prober to teacher | Original | The teacher gets its own prompt, tools and history. The T3 agent also still knows the probing, because it is the same conversation. |
| Dependency plan, plan view, progress | Original | |
| Explanations, predictions, checks, repair of misconceptions | Original | |
| Question cards, free answers, several open questions, dismissal | Original | |
| Confidence sliders, thinking fields, notes | Original | |
| Practice sessions, hints, review, submissions with attachments | Original | |
| Side questions | Original | A fresh helper answers. LearnHarness never sends it unsolved answers, and tells the agent to start it without the lesson's context. |
| Answers shown while they are written | Adapted | T3 agents answer through a tool call, so a step appears when it is complete |

### Memory

| Feature | State | Note |
|---|---|---|
| Lessons, history, folders, search, rename, Markdown export | Original | |
| Knowledge graph, chains, sources, graph view | Original | |
| Automatic extraction and separate audit | Original | Runs by default and follows the lesson across providers |
| Notes import | Original | |
| Lesson evidence tools (list, search, read) | Original | |
| Resume after a crash or restart | Original | An open card reconnects with one button. A panel needs a new link from the agent. |
| History summaries for long lessons | Original | T3's agent also shortens its own context. `lesson_next` with `full` gives it the lesson again. |
| Existing LearnHarness data | Original | Same file format. `--import` copies a profile. |

### Helpers and media

| Feature | State | Note |
|---|---|---|
| Research with sources | Original | Uses the agent's own web search if no search service is set up |
| Figures, marks on images and PDF pages | Original | Includes the original visual check of each figure |
| Interactive demos | Original | Tested in an installed Chrome or Edge before the learner sees them |
| PDF reading, page pictures, crops | Original | |
| Images in questions and answers | Original | |
| Attach files and folders | Adapted | The lesson uses a copy, because T3 gives pages no file paths |
| Dictation, speech services, local Parakeet | Adapted | In the browser panel, because the browser gives a T3 card no microphone |
| Limit for helpers at a time, queue, cancel | Adapted | The original setting, eight by default. The original counts running model requests. Here a helper keeps its place until its whole job is done. T3's own limits for subagents apply too. |

### App

| Feature | State | Note |
|---|---|---|
| Five core plugins: flashcards, coding questions, drawing pad, rich code blocks, session notes | Original | |
| Community plugins, plugin settings, plugin agents | Original | The same code runs. Only the five core plugins were tested. See the next row for model options. |
| Model options that a plugin sets | Adapted | A request without tools is respected. T3 agents have no temperature, token limit or thinking level per request. The relay ignores time limits for individual model requests. A plugin can still set a time limit for the entire worker task. That clock runs while the task waits for permission. You can cancel the task. |
| Settings, themes, layouts, shortcuts | Adapted | Open cards do not show changes to layouts or shortcuts made in other cards. See the [shortcut instructions](../../integrations/t3/README.md#use) before editing in another thread. |
| Open the plugins folder, downloads, external links | Adapted | Through the local server or T3 |
| Model choice for each role | Adapted | The T3 thread's model does all roles. Choose it in T3. |
| Cost meter | Adapted | T3 agents have no price per request, so no cost is shown. Token counts are estimates. The app doesn't know the limits of the model in T3 and shows none. It shortens a long history at the limit in its settings, by default 150,000 tokens. |
| API keys and other model providers | Left out on purpose | The goal is to use the T3 subscription only. The settings don't show them, the server refuses their keys, and a model saved in a lesson, a setting or a plugin is replaced by the T3 agent. Keys for search and speech services still work. The normal app has them. |
| App updater, system menus, tray | Not possible in T3 | They belong to the desktop program. `git pull` and `npm run t3:setup` update this version. |

## Sign-in and provider terms

This is a technical reading of the official pages on 31 December 2026, not legal advice. It assumes one person who uses their own account on their own computer. Check the pages again before you offer this to others as a service.

How the integration behaves:

- T3 starts the official, unmodified agents with their own sign-in. LearnHarness offers no login, never reads a credential file, and calls no provider address.
- API keys in the environment are ignored, so there is no silent change to paid API use.
- The conversation agent starts helpers on its own provider. Lesson background work defaults to on. Switching providers preserves the lesson's setting and can transfer unfinished work to the new provider. Side questions and history summaries can use helpers even when background work is off. Standalone note imports and plugins require permission per provider.

| Provider | What the official pages say | Result |
|---|---|---|
| Anthropic | [Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance) allows a user to sign in to the unmodified Claude Code with their own subscription. It forbids developers to offer Claude.ai login or to handle users' plan credentials. | Fits. The page doesn't mention MCP servers or subagents. |
| Google | [Antigravity terms](https://antigravity.google/terms/), section 6, allow the unmodified agent through ACP, MCP servers and subagents. They forbid using its tokens elsewhere or using it as a raw model backend. | Fits for lessons in the conversation. Helper work follows the original LearnHarness helper prompts through whole subagents. We read that as allowed, but Google doesn't give this case as an example. |
| OpenAI | [Codex sign-in](https://developers.openai.com/codex/auth/) and the [app server](https://developers.openai.com/codex/app-server/) pages describe ChatGPT sign-in for Codex and API keys for automation in CI. They state no rule for a desktop program such as T3. | Unclear. This is a question about T3's own use of Codex, and LearnHarness adds only an MCP server to it. |

LearnHarness is licensed under [AGPL-3.0](../../LICENSE), and so is this version. If you give a changed version to others or let them use it over a network, you must offer them its source.
