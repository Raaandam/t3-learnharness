// Installs LearnHarness for T3 Code. Run it with npm run t3:setup, again after every update.
// With --import it also copies the data of an existing LearnHarness. The original stays as it is.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isHost } from "./start.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const data = fileURLToPath(new URL("./data/", import.meta.url));
const profile = path.resolve(process.env.LH_T3_DATA_DIR ?? path.join(data, "app"));
const NODE = "26.15.1";
const npm = process.env.npm_execpath;

function run(command, args, env = process.env) {
  const { status, signal, error } = spawnSync(command, args, { cwd: root, env, stdio: "inherit", windowsHide: true });
  if (error || status !== 0) throw error ?? new Error("This step " + (signal ? "was ended by " + signal : "failed") + ": " + args.slice(1).join(" "));
}

/** Node for T3 to run. A newer one is added inside this folder when this PC's is too old. */
function findNode() {
  // The search through saved lessons needs this. Node has it since 24.10.
  if (process.getBuiltinModule?.("node:sqlite")?.DatabaseSync.prototype.setAuthorizer) return realpathSync(process.execPath);
  const platform = (process.platform === "win32" ? "win" : process.platform) + "-" + process.arch;
  const name = platform === "darwin-arm64" ? "node-bin-darwin-arm64" : "node-" + platform; // npm's own names
  const dir = path.join(data, "node");
  const file = path.join(dir, "node_modules", name, "bin", process.platform === "win32" ? "node.exe" : "node");
  if (!existsSync(file) || spawnSync(file, ["-v"], { encoding: "utf8" }).stdout?.trim() !== "v" + NODE) {
    console.log("Node " + process.versions.node + " is too old for LearnHarness. Adding Node " + NODE + " to " + dir);
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, "package.json"), '{"private":true}');
    run(process.execPath, [npm, "install", "--prefix", dir, "--no-audit", "--no-fund", name + "@" + NODE]);
  }
  return file;
}

const readJson = file => { try { return JSON.parse(readFileSync(file, "utf8")); } catch { return undefined; } };
/** A running LearnHarness holds files that change here. It ends itself when asked, and T3 starts it again. */
async function stopHost(dir = profile) {
  const host = readJson(path.join(dir, "t3-host.json"));
  if (!host) return;
  const running = "LearnHarness is still running. Close the T3 threads that use it, wait a minute and run this again.";
  let ours;
  for (const deadline = Date.now() + 15_000; ours === undefined;) {
    try { ours = await isHost(host); } catch (error) {
      // A server that starts or ends answers late or breaks off.
      if (error.name !== "TimeoutError" && !["ECONNRESET", "UND_ERR_SOCKET"].includes(error.cause?.code)) return; // nothing uses the port
      if (Date.now() > deadline) throw new Error(running);
      await new Promise(resolve => setTimeout(resolve, 200));
    }
  }
  if (!ours) {
    const other = await fetch("http://127.0.0.1:" + host.port + "/__t3/boot", { signal: AbortSignal.timeout(3000) }).then(res => res.text(), () => "");
    if (!other.includes("This card is no longer connected.")) return;
    throw new Error("Another or an earlier " + running);
  }
  await fetch("http://127.0.0.1:" + host.port + "/__t3/stop", { method: "POST", headers: { "x-lh-t3": host.token }, signal: AbortSignal.timeout(3000) }).catch(() => {});
  for (const deadline = Date.now() + 15_000; await isHost(host).catch(error => error.cause?.code !== "ECONNREFUSED"); await new Promise(resolve => setTimeout(resolve, 200)))
    if (Date.now() > deadline) throw new Error(running);
}

/** True when npm already installed exactly what the lock file asks for. */
function installed(dir) {
  const wanted = readJson(path.join(dir, "package-lock.json")).packages;
  const present = readJson(path.join(dir, "node_modules", ".package-lock.json"))?.packages;
  return !!present && Object.entries(wanted).every(([name, { version, optional, peer, link }]) =>
    !name.startsWith("node_modules/") || optional || peer || (link ? !!present[name] : present[name]?.version === version));
}
const plugins = path.join(root, "plugins");
const pluginFolders = readdirSync(plugins).map(name => path.join(plugins, name)).filter(dir => existsSync(path.join(dir, "package-lock.json")));

function dataFolders() {
  const base = process.platform === "win32" ? process.env.APPDATA ?? path.join(homedir(), "AppData/Roaming") : process.platform === "darwin"
    ? path.join(homedir(), "Library/Application Support") : process.env.XDG_CONFIG_HOME ?? path.join(homedir(), ".config");
  return [path.join(root, "data"), path.join(base, "LearnHarness", "data")].filter(hasLessons);
}
const hasLessons = dir => existsSync(path.join(dir, "chats")) || existsSync(path.join(dir, "graph"));

/** Copy a data folder. Its lessons, graph, settings and plugins keep their format. */
async function importData(given) {
  const found = given ? [path.resolve(process.env.INIT_CWD ?? ".", given)] : dataFolders();
  if (found.length !== 1) throw new Error(found.length ? "Pick one with --import <folder>:\n" + found.join("\n") : "No LearnHarness data was found. Name the folder with --import <folder>.");
  const [named] = found, from = existsSync(named) ? realpathSync(named) : named;
  if (!hasLessons(from)) throw new Error("There are no LearnHarness lessons in " + from);
  mkdirSync(path.dirname(profile), { recursive: true });
  const target = path.join(realpathSync(path.dirname(profile)), path.basename(profile));
  const inside = (dir, parent) => !/^\.\.($|[\\/])/.test(path.relative(parent, dir)) && !path.isAbsolute(path.relative(parent, dir));
  // Without its settings file, a limit on file access would be gone.
  const settings = path.join(from, "settings.json");
  if (lstatSync(settings, { throwIfNoEntry: false }) && !existsSync(settings)) throw new Error(settings + " is a link that leads nowhere. Repair or remove it, then run this again.");
  if (inside(from, target) || inside(target, from)) throw new Error("T3 already uses this folder, or one is inside the other.");
  const copy = mkdtempSync(profile + "-import-");
  let old, moved;
  try {
    copyData(from, copy);
    // The keys beside this folder stay closed to lessons, also when it is a link.
    writeFileSync(path.join(copy, "t3-imported.json"), JSON.stringify({ from: [...new Set([named, from])] }));
    await stopHost(); // T3 can have started it again meanwhile
    old = existsSync(profile) && profile + "-before-import-" + Date.now();
    if (old) renameSync(profile, old);
    moved = old;
    renameSync(copy, profile);
  } catch (error) {
    if (moved) renameSync(old, profile);
    rmSync(copy, { recursive: true, force: true });
    throw error;
  }
  if (old) console.log("The T3 lessons you had are kept in " + old);
}
function copyData(from, copy) {
  // Keys and sign-ins stay where they are, also those of plugins. T3's agents do the work here.
  const secret = /^(\.?auth\.json.*|(.*-|\.)?credentials\.json.*)$/i, local = /^(debug|t3-.*)$/;
  // Linked files are copied too, so that nothing here changes the original. A link can hide a key file under another name, or lead nowhere.
  cpSync(from, copy, { recursive: true, dereference: true, filter: file => existsSync(file) && ![file, realpathSync(file)].some(name => secret.test(path.basename(name))) && !local.test(path.relative(path.toNamespacedPath(from), path.toNamespacedPath(file))) });
  // The copied choices name models of other providers, so the T3 agent takes their place.
  const settings = readJson(path.join(copy, "settings.json"));
  if (settings) {
    for (const name of ["models", "claudeCode", "antigravity", "customProvider"]) delete settings[name];
    delete settings.agent?.models;
    writeFileSync(path.join(copy, "settings.json"), JSON.stringify(settings, null, 2));
  }
  const cards = path.join(copy, "core-plugin-data/flashcards/flashcards.json"), flashcards = readJson(cards);
  if (flashcards?.settings) {
    flashcards.settings.modelOverride = null;
    delete flashcards.settings.thinkingOverride;
    writeFileSync(cards, JSON.stringify(flashcards));
  }
  let lessons = 0;
  for (const name of existsSync(path.join(copy, "chats")) ? readdirSync(path.join(copy, "chats")) : []) {
    if (!name.endsWith(".json")) continue;
    lessons++;
    const file = path.join(copy, "chats", name), chat = readJson(file);
    if (!chat?.settings?.model) continue;
    delete chat.settings.model;
    delete chat.settings.thinkingLevel;
    writeFileSync(file, JSON.stringify(chat));
  }
  console.log("Copied " + lessons + " lessons from " + from);
}

/** Start the server the way T3 does, with empty data, and open its page. */
async function test(node, server) {
  const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
  const { StdioClientTransport } = await import("@modelcontextprotocol/sdk/client/stdio.js");
  const dir = mkdtempSync(path.join(tmpdir(), "learnharness-"));
  const port = await new Promise(resolve => { const probe = net.createServer().listen(0, "127.0.0.1", () => { const { port } = probe.address(); probe.close(() => resolve(port)); }); });
  const client = new Client({ name: "setup", version: "1" });
  try {
    await client.connect(new StdioClientTransport({ command: node, args: [server], env: { ...process.env, LH_T3_DATA_DIR: dir, LH_T3_PORT: String(port) } }));
    const { content: [{ text }], isError } = await client.callTool({ name: "lesson_open", arguments: {} });
    const link = /http:\/\/\S+/.exec(text)?.[0];
    if (isError || !link || !(await fetch(link)).ok) throw new Error("LearnHarness did not start. " + text);
  } finally {
    await client.close();
    await stopHost(dir);
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

try {
  if (!npm) throw new Error("Run this with npm run t3:setup.");
  const args = process.argv.slice(2).flatMap(arg => arg.startsWith("--import=") ? ["--import", arg.slice(9)] : arg);
  const wantsImport = args.indexOf("--import");
  const lost = process.env.npm_config_import;
  if (wantsImport < 0 && lost) {
    const folder = lost === "true" ? args[0] : lost;
    throw new Error('npm took --import for itself. Run: npm run t3:setup "--" --import' + (folder ? ' "' + folder + '"' : ""));
  }
  const node = findNode();
  const env = { ...process.env, ELECTRON_SKIP_BINARY_DOWNLOAD: "1" };
  const PATH = Object.keys(env).find(key => key.toUpperCase() === "PATH");
  env[PATH] = path.dirname(node) + path.delimiter + env[PATH];
  await stopHost();
  if (wantsImport >= 0) await importData(args[wantsImport + 1]);
  if (!installed(root)) run(process.execPath, [npm, "ci", "--include=dev", "--no-audit", "--no-fund"], env);
  if (process.platform === "win32" && process.env.LH_T3_PREVIEW_ONLY !== "1") {
    try { run(node, [path.join(root, "node_modules/electron/install.js")], env); }
    catch { console.warn("Electron could not install. Browser panel will open in T3."); }
  }
  if (!pluginFolders.every(installed)) run(process.execPath, [npm, "run", "plugins:setup"], env);
  run(process.execPath, [npm, "run", "t3:build"], env);
  await stopHost(); // T3 can have started the old version meanwhile
  const server = path.join(root, "integrations", "t3", "server.mjs");
  await test(node, server);
  const variables = Object.entries({ LH_T3_DATA_DIR: process.env.LH_T3_DATA_DIR && profile, LH_T3_PORT: process.env.LH_T3_PORT }).filter(([, value]) => value);
  console.log(`
LearnHarness works on this PC. T3 Code needs to know about it.
Paste the following instructions into a T3 thread with permission to change environment settings.
Repeat this step if the command, arguments or environment variables change.

  Register or update LearnHarness for all projects in this T3 environment.
  Use t3_mcp_server_update without projectId, then verify with t3_mcp_servers_read without projectId.
  The MCP server name is "learnharness", with command ${JSON.stringify(node)} and args [${JSON.stringify(server)}]${variables.length ? ",\n  and the environment variables " + JSON.stringify(Object.fromEntries(variables)) : ""}.

After verification, start a new thread in any project and write: Teach me something with LearnHarness.`);
} catch (error) {
  console.error("\nSetup stopped. " + error.message);
  process.exitCode = 1;
}
