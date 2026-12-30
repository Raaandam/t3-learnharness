// Installs LearnHarness for T3 Code. Run it with npm run t3:setup, again after every update.
// With --import it also copies the data of an existing LearnHarness. The original stays as it is.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const data = fileURLToPath(new URL("./data/", import.meta.url));
const profile = process.env.LH_T3_DATA_DIR ?? path.join(data, "app");
const NODE = "26.15.1", MIN_NODE = [22, 19];
const npm = process.env.npm_execpath;

function run(command, args, env = process.env) {
  const { status, error } = spawnSync(command, args, { cwd: root, env, stdio: "inherit", windowsHide: true });
  if (error || status) throw error ?? new Error("This step failed: " + args.slice(1).join(" "));
}

/** Node for T3 to run. A newer one is added inside this folder when this PC's is too old. */
function findNode() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major > MIN_NODE[0] || major === MIN_NODE[0] && minor >= MIN_NODE[1]) return realpathSync(process.execPath);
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
/** A running LearnHarness holds files that change here. T3 starts it again by itself. */
async function stopHost() {
  const host = readJson(path.join(profile, "t3-host.json"));
  if (!host) return;
  const running = () => fetch("http://127.0.0.1:" + host.port + "/__t3/boot", { headers: { "x-lh-t3": host.token } }).then(res => res.ok, () => false);
  if (!await running()) return;
  console.log("Stopping the running LearnHarness.");
  process.kill(host.pid);
  while (await running()) await new Promise(resolve => setTimeout(resolve, 200));
}

/** True when npm already installed exactly what the lock file asks for. */
function installed(dir) {
  const wanted = readJson(path.join(dir, "package-lock.json")).packages;
  const present = readJson(path.join(dir, "node_modules", ".package-lock.json"))?.packages;
  return !!present && Object.entries(wanted).every(([name, { version, optional, peer, link }]) =>
    !name.startsWith("node_modules/") || optional || peer || (link ? present[name]?.link : present[name]?.version === version));
}
const plugins = path.join(root, "plugins");
const pluginFolders = readdirSync(plugins).map(name => path.join(plugins, name)).filter(dir => existsSync(path.join(dir, "package-lock.json")));

function dataFolders() {
  const base = process.platform === "win32" ? process.env.APPDATA : process.platform === "darwin"
    ? path.join(homedir(), "Library/Application Support") : process.env.XDG_CONFIG_HOME ?? path.join(homedir(), ".config");
  return [path.join(root, "data"), path.join(base, "LearnHarness", "data")].filter(hasLessons);
}
const hasLessons = dir => existsSync(path.join(dir, "chats")) || existsSync(path.join(dir, "graph"));

/** Copy a data folder. Its lessons, graph, settings and plugins keep their format. */
function importData(given) {
  const found = given ? [path.resolve(process.env.INIT_CWD ?? ".", given)] : dataFolders();
  if (found.length !== 1) throw new Error(found.length ? "Pick one with --import=<folder>:\n" + found.join("\n") : "No LearnHarness data was found. Name the folder with --import=<folder>.");
  const [from] = found;
  if (!hasLessons(from)) throw new Error("There are no LearnHarness lessons in " + from);
  if (path.relative(path.resolve(profile), from) === "") throw new Error("T3 already uses this folder.");
  const copy = profile + "-import";
  rmSync(copy, { recursive: true, force: true });
  // Keys and sign-ins stay where they are. T3's agents do the work here.
  const skip = /^(auth\.json|.*-credentials\.json.*|debug|t3-.*)$/;
  cpSync(from, copy, { recursive: true, filter: file => path.dirname(file) !== from || !skip.test(path.basename(file)) });
  // The copied choices name models of other providers, so the T3 agent takes their place.
  const settings = readJson(path.join(copy, "settings.json"));
  if (settings) {
    delete settings.models;
    delete settings.agent?.models;
    writeFileSync(path.join(copy, "settings.json"), JSON.stringify(settings, null, 2));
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
  if (existsSync(profile)) {
    const old = profile + "-before-import-" + Date.now();
    renameSync(profile, old);
    console.log("The T3 lessons you had are kept in " + old);
  }
  renameSync(copy, profile);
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
    const pid = readJson(path.join(dir, "t3-host.json"))?.pid;
    if (pid) try { process.kill(pid); } catch { /* already gone */ }
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

try {
  if (!npm) throw new Error("Run this with npm run t3:setup.");
  const given = process.argv.slice(2).find(arg => arg === "--import" || arg.startsWith("--import="));
  const node = findNode();
  const env = { ...process.env, ELECTRON_SKIP_BINARY_DOWNLOAD: "1" };
  const PATH = Object.keys(env).find(key => key.toUpperCase() === "PATH");
  env[PATH] = path.dirname(node) + path.delimiter + env[PATH];
  await stopHost();
  if (given) importData(given.slice("--import=".length));
  if (!installed(root)) run(process.execPath, [npm, "ci", "--include=dev", "--no-audit", "--no-fund"], env);
  if (!pluginFolders.every(installed)) run(process.execPath, [npm, "run", "plugins:setup"], env);
  run(process.execPath, [npm, "run", "t3:build"], env);
  const server = path.join(root, "integrations", "t3", "server.mjs");
  await test(node, server);
  console.log(`
LearnHarness works on this PC. T3 Code needs to know about it once.
Paste this into any T3 thread:

  Use t3_mcp_server_update to add the MCP server "learnharness" to this environment,
  with command ${JSON.stringify(node)} and args [${JSON.stringify(server)}].

Then start a new thread and write: Teach me something with LearnHarness.`);
} catch (error) {
  console.error("\nSetup stopped. " + error.message);
  process.exitCode = 1;
}
