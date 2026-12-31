# LearnHarness in T3 Code

Learn with the original LearnHarness app inside a T3 Code conversation. The agent of that conversation (Codex, Claude Code or Antigravity) does the thinking on the subscription you already use in T3. T3 Code stays unmodified, and you need no API key.

## Install

You need:

- T3 Code, with at least one of Codex, Claude Code or Antigravity signed in
- Git and Node.js 20 or newer with npm. If your Node is older than 24.10, setup adds a private copy of Node 26 inside the LearnHarness folder.
- About 3 GB of free disk space, on a drive where the LearnHarness folder can stay
- Interactive demos require Chrome, Edge or Chromium. Figures and PDF reading work without them.

On macOS or Linux:

```bash
curl -fsSL https://raw.githubusercontent.com/Raaandam/t3-learnharness/main/integrations/t3/install.sh | sh
```

On Windows, in PowerShell:

```powershell
irm https://raw.githubusercontent.com/Raaandam/t3-learnharness/main/integrations/t3/install.ps1 | iex
```

This puts LearnHarness in the folder `t3-learnharness` in your user folder. To choose another place, set `LEARNHARNESS_DIR` to a folder that doesn't exist yet, for example `$env:LEARNHARNESS_DIR = "D:\t3-learnharness"` in PowerShell. Keep the folder where it is afterwards, because T3 starts LearnHarness from there.

Setup takes about six minutes. It installs LearnHarness and its five core plugins, builds the app, tests it and prints registration instructions.

### Connect LearnHarness to all projects

1. Paste the printed instructions into a T3 thread that can change environment settings. If T3 denies the change in Auto mode, use a Full Access thread for this step. You can also enter the printed command and arguments under **Settings → Tools → MCP servers** for the environment.
2. Check that the agent confirms `learnharness` is enabled for **all projects in this environment**. The agent should call `t3_mcp_server_update` and then `t3_mcp_servers_read`, omitting `projectId` from both calls. Supplying a project ID limits the operation to that project.
3. Start a **new thread** in any project and try this prompt.

> Teach me why a square's area grows by four when its side doubles. Use LearnHarness.

### Bring your existing lessons

In the LearnHarness folder:

```bash
npm run t3:setup -- --import
```

This copies the lessons, knowledge graph, settings and plugins of an installed LearnHarness into the T3 version. The original stays as it is. Desktop shortcuts, panel layouts and lesson structure filters stay on that device. T3 starts with its own defaults. The files in which LearnHarness and its core plugins keep keys and sign-ins are not copied. A community plugin can keep a key in another file, so look at its data first if you use one. If LearnHarness keeps its data somewhere else, put the folder after `--import`. End running lessons in T3 first. Import before your first lesson in T3 if you can: the copy replaces the lessons you already have in T3 and doesn't merge the two. Setup keeps the replaced ones in a folder next to it and prints its name.

### Update

End running lessons in T3 first. Then run the install command again. It downloads the newest version and keeps your lessons. If you chose a folder with `LEARNHARNESS_DIR`, set it again first.

In a copy you cloned yourself, `git pull` and `npm run t3:setup` do the same.

If the command, arguments or environment variables change, [repeat the registration step](#connect-learnharness-to-all-projects). T3 starts LearnHarness with the exact path of Node.

Start a new thread afterwards. T3 remembers a server's tools and refreshes the list on the first call, so if an update changed the tools, the first thread can still see the old ones. A second new thread sees the current ones.

## Use

| Agent | Where the app appears |
|---|---|
| Codex, Claude Code | In a card in the conversation. "Full screen" enlarges it. On Windows, "Browser panel" opens the same lesson in a movable Electron window. Click it again to bring the window forward. If Electron is unavailable, the lesson opens in the T3 browser panel. |
| Antigravity | In T3's browser panel, because T3 has no cards for Antigravity |

Answer questions, practise and review your knowledge graph in the app. The tutor checks for your answer every 45 seconds with Codex or Antigravity and every four minutes with Claude Code. These checks use your subscription. After about ten minutes without an answer, the tutor stops checking.

If the lesson is still visible, answer the question to continue. If the card says the lesson is paused, click **Resume lesson** and confirm the message in T3. The card reconnects to your saved lesson. In the browser panel, send "continue" in the original thread.

**Shared knowledge graph.** All threads and projects using the same LearnHarness data folder can read and update one graph. You can continue a lesson with another model or provider. The new provider can receive lesson history and unfinished work, including graph updates. If a pending review delays other updates, send "continue" in the original thread or ask the agent in another thread to resume the lesson named in the bar. Viewing the lesson alone leaves a connected thread in charge.

**Background work is on by default** for new and existing lessons. Helper agents update the graph, research questions, make figures and demos, and read PDFs as needed. They use your provider's subscription. Clear "Background work in this lesson" to turn them off for that lesson. The setting follows the lesson across threads and providers. Updating restores work that an older version paused solely because you changed providers.

If a helper hits a usage limit, stops responding, or is canceled in T3, the lesson stays paused for background work until you turn it back on. Stopping one job inside LearnHarness stops only that job. Side questions and history summaries can still use helpers. Standalone note imports and plugins still require separate permission for each provider.

**Unfinished answers.** LearnHarness saves your text, dictated words, choices and confidence in `t3-drafts.json` in the local lesson data folder. Reopening the same question restores them. The draft excludes audio and attachments. LearnHarness clears it when the lesson records an answer or dismissal.

**Voice.** On 64-bit Windows, click **Dictate** in the lesson card. LearnHarness asks once before it uses the default Windows microphone. Choose **Yes** to remember access on this PC. Click **Stop** to transcribe or press **Esc** to discard the recording. The recorder stops when the card disconnects or after ten minutes. To revoke permission, open **Settings**, then **Providers** and **Dictation**, and click **Revoke access**.

Your selected engine receives the audio. Choose a local Parakeet model to keep it on this PC. Cloud engines send audio to their provider. On other platforms, open **Browser panel** for dictation. The separate Windows window uses the same permission as the card. The T3 browser panel uses browser microphone permission.

**Files.** The paperclip and drag and drop accept files, and folders with up to 2,000 files. T3 doesn't tell a page where a file is stored, so LearnHarness works with a copy in `t3-files` in its data folder. Known key files and folders, such as `.env` and `.ssh`, are not copied. A single key file from such a folder is copied if you attach it by itself. If you limit file access to some folders in the settings, a lesson can still read the files you attached to it. T3 asks before it saves a file from the card and refuses files above 25 MB. Save those from the browser panel. Deleting a lesson keeps the copies of its files, so delete them in `t3-files` too if you want them gone.

**Keyboard shortcuts.** Change shortcuts in one card or panel at a time. An older card can overwrite your changes. To edit shortcuts in another thread, ask its agent to open LearnHarness again and use the new card or panel.

**Several threads.** All threads share one local server and one set of lessons. To continue an old lesson, open it from the home screen, or ask the agent to list your lessons.

## Your data

Lessons are in `integrations/t3/data/app`, in the same file format as the original app. Back up that folder to back up everything. To use another folder, set `LH_T3_DATA_DIR` in the MCP server's environment and when you run setup.

The server listens on this computer only, on port 47930. Your lessons, settings and agent work are only available with a private token. If another program uses that port, set `LH_T3_PORT` in the MCP server's environment. The server starts with the first lesson and ends a minute after the last T3 session, card and browser panel is closed.

LearnHarness never sees your provider login. API keys in your environment are ignored, and other model providers are switched off here. Keys for a search or speech service work, because you add them yourself in the settings. Web search uses the agent's own search, or a search service you add in the settings.

## Differences from the desktop app

| Difference | Reason |
|---|---|
| Replies appear when the agent finishes them, not word by word | T3 agents answer through a tool call |
| No app updater, system menus or tray | They belong to the desktop program. Use the update steps above. |
| Attachments are copies | A page in T3 can't see file paths |
| No choice of model inside LearnHarness | The T3 thread's model does the work. Choose it in T3. |

## If something goes wrong

- **The agent doesn't know LearnHarness or it only works in one project.** Check that `learnharness` is enabled for the environment under **Settings → Tools → MCP servers**. If it appears only in one project, [register it for all projects](#connect-learnharness-to-all-projects) using the same command and arguments, then start a new thread.
- **The card stays disconnected.** Send "Continue my LearnHarness lesson" in the original thread, then click **Resume lesson** or **Try again** on older cards. If the browser panel disconnected, ask the agent to reopen it.
- **A lesson waits, but its agent does nothing.** The lesson can still belong to a closed thread. Stop the unfinished answer and send a message, or ask your agent to continue this lesson.
- **The app doesn't open.** Read the last lines of `integrations/t3/data/app/t3-host.log`. They also say when another program uses the port.
- **Setup stops.** Run it again. It continues with the steps that are missing.

How it works, what was tested and the state of every feature: [docs/t3-integration](../../docs/t3-integration/README.md).
