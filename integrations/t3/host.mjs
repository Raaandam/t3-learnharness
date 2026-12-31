// Runs the original LearnHarness server code and pages on this PC for the T3 lesson card.
// server.mjs starts it when a T3 session needs it. It ends a minute after the last session, card and panel closed.
import { questionDrafts } from "./drafts.mjs";
import { createPanelLauncher } from "./panel-window.mjs";
import { microphone } from "./microphone.mjs";
import http from "node:http";
import path from "node:path";
import { AsyncLocalStorage } from "node:async_hooks";
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { spawn } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import { glob, mkdir, readFile } from "node:fs/promises";
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { homedir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath, pathToFileURL } from "node:url";
import { register } from "tsx/esm/api";
import { readRecord, Relay } from "./relay.mjs";
import { STRUCTURE_FILTERS_KEY, readStructureFilters, writeStructureFilters } from "../../electron/structure-filters-codec.cjs";
import { RIGHT_PANEL_LAYOUT_KEY } from "../../electron/right-panel-layout-codec.cjs";
import { updatePreference } from "../../electron/ui-preference-values.cjs";

const [dataDir, port] = [path.resolve(process.argv[2]), Number(process.argv[3])];
const root = fileURLToPath(new URL("../../", import.meta.url));
const dist = fileURLToPath(new URL("./dist/", import.meta.url));
const origin = "http://127.0.0.1:" + port;
const EXIT_AFTER = 60_000;
const PANEL_LINK_MS = 10 * 60_000;

mkdirSync(dataDir, { recursive: true });
process.env.LH_DATA_DIR = dataDir;
process.env.LH_AUTH_FILE = path.join(dataDir, "auth.json");
process.env.LH_IGNORE_ENV_KEYS = "1"; // T3 agents do the work, so keys on this PC stay unused
process.env.NODE_ENV ??= "production";
process.env.PORT = String(port);
setDefaultAutoSelectFamilyAttemptTimeout(2000); // the original sets this in instrumentation.ts

// Take the port first. If another session already started a host, this one is not needed.
let ready;
const started = new Promise(resolve => { ready = resolve; });
// A browser can use either address for the names of the cards, so no other program may have one of them.
for (const address of ["127.0.0.1", "::1"]) {
  // The address of a new lesson holds its topic, which can be long.
  const server = http.createServer({ maxHeaderSize: 256 * 1024 }, (req, res) => void started.then(() => handle(req, res)).catch(error => {
    console.error(req.method, req.url.split("?")[0], error);
    if (!res.headersSent) res.writeHead(500, cors);
    res.end();
  }));
  server.requestTimeout = 0;
  await new Promise(resolve => server.once("error", error => {
    if (address === "::1" && ["EADDRNOTAVAIL", "EAFNOSUPPORT"].includes(error.code)) return resolve(); // this PC has no IPv6
    console.error(error.code === "EADDRINUSE" ? "Port " + port + " is in use. If that isn't another LearnHarness, set LH_T3_PORT to a free port." : error);
    process.exit(error.code === "EADDRINUSE" ? 0 : 1);
  }).listen(port, address, resolve));
}

// T3 sessions use this token, also after a restart. Cards and panels get one that ends with this process.
const hostFile = path.join(dataDir, "t3-host.json");
// Two servers on different ports would overwrite each other's lessons. This lock ends with the process, also after a crash.
const lockFile = path.join(dataDir, "t3-lock.sqlite");
const lock = new DatabaseSync(lockFile, { timeout: 2000 });
try { lock.exec("BEGIN EXCLUSIVE"); } catch (error) {
  if (error.errcode !== 5) throw error; // 5: another process has it
  console.error("LearnHarness already runs with this data on port " + readRecord(hostFile).port + ".");
  process.exit(0);
}
process.on("exit", () => lock.close()); // without a use, Node would clean the lock up soon
const last = readRecord(hostFile);
const token = /^[0-9a-f]{64}$/.test(last.token) ? last.token : randomBytes(32).toString("hex");
const openWindow = createPanelLauncher(root, dataDir, origin);
const nativeMic = process.platform === "win32" && process.arch !== "ia32" ? microphone(dataDir) : undefined;
const pageToken = randomBytes(32).toString("hex");
writeFileSync(hostFile + ".tmp", JSON.stringify({ port, token, pid: process.pid }), { mode: 0o600 });
renameSync(hostFile + ".tmp", hostFile);
register({ tsconfig: path.join(root, "tsconfig.json") });
const { installT3Host, T3_MODEL, T3_PROVIDER } = await import("../../src/agent/t3.ts");
let lh;
const relay = new Relay({ file: path.join(dataDir, "t3-background.json"),
  titleOf: key => lh.getChat(key)?.title ?? "a deleted lesson",
  limit: () => lh.effectiveSettings().agent.workerRequestConcurrency,
  ...(process.env.LH_T3_IDLE_MS ? { idleMs: Number(process.env.LH_T3_IDLE_MS) } : {}) });
installT3Host(relay);
lh = await import("../../src/server/index.ts");
const { pendingQuestionOf, CONFIDENCE_STOPS } = await import("../../src/core/index.ts");
const drafts = questionDrafts(path.join(dataDir, "t3-drafts.json"),
  id => pendingQuestionOf(lh.getChat(id)?.messages ?? []), CONFIDENCE_STOPS.length);
// The original looks for its own provider sign-ins, also only to list models. T3's agents do the work here, so it never reads any.
const { setJobRespawn, setTurnRunner } = await import("../../src/server/jobs.ts");
const { configureWebSubscriptionRuntime } = await import("../../src/agent/subscription-runtime.ts");
configureWebSubscriptionRuntime(undefined);
const { configureWorkerRequestAdmission } = await import("../../src/agent/worker-request-admission.ts");
const { initializePlugins } = await import("../../src/server/plugins.ts");
const { isKnownAuthKey } = await import("../../src/core/auth-keys.ts");
const { DICTATION_ENGINES } = await import("../../src/core/dictation.ts");
const { fixedModel } = await import("../../src/core/settings-resolution.ts");
const { fileAccessPolicy } = await import("../../src/server/file-access.ts");
const { credentialFiles, isSensitivePath, otherPrivate, otherProfiles } = await import("../../src/agent/tools/fs-shared.ts");
const { setFileAccessPolicy } = await import("../../src/agent/tools/file-access.ts");
const { headlessOverride, realHeadless, resolveChromeExecutablePath, runDemoOnPage } = await import("../../src/agent/subagents/headless.ts");

// The original only finds Edge on macOS.
if (process.platform === "win32" && !resolveChromeExecutablePath())
  process.env.CHROME_PATH = [process.env["PROGRAMFILES(X86)"], process.env.PROGRAMFILES].map(dir => path.join(dir ?? "", "Microsoft/Edge/Application/msedge.exe")).find(existsSync) ?? "";
// Test demos in an installed Chrome. The original helper would download Electron on first use.
headlessOverride.current = { ...realHeadless,
  available: () => resolveChromeExecutablePath() !== null,
  unavailableReason: () => resolveChromeExecutablePath() ? null : "No Chrome was found, so the demo can't be tested. Install Chrome or set CHROME_PATH.",
  async runDemo(html, options) {
    const { default: puppeteer } = await import("puppeteer-core");
    const browser = await puppeteer.launch({ headless: true, executablePath: resolveChromeExecutablePath(), args: ["--disable-gpu"] });
    try { return await runDemoOnPage(await browser.newPage(), html, options); } finally { await browser.close(); }
  } };

// The relay applies this setting. Here a job that waits for permission would use up a place.
configureWorkerRequestAdmission(() => Number.MAX_SAFE_INTEGER);
// Saved lessons and settings can name other models. Here every role uses the T3 agent.
fixedModel.current = { provider: T3_PROVIDER, id: T3_MODEL };
// A damaged file stays as it is, so that it can be repaired.
const { settings, dictationRoutingValid: intact } = lh.readSettingsSnapshot();
if (intact && !lh.fileAccessConfigurationError() && ["strong", "cheap", "vision"].some(slot => settings?.models?.[slot]?.model?.provider !== T3_PROVIDER)) {
  const slot = { model: fixedModel.current };
  lh.writeSettingsRecord({ version: 1, ...settings, models: { strong: slot, cheap: slot, vision: slot } });
}
await initializePlugins().catch(error => console.error("Plugins failed to start:", error));
const { pages, isNotFound } = await import(pathToFileURL(path.join(dist, "pages.mjs")).href);

/** Match a path against Next's file routes. Fixed parts win over [name] parts. */
function router(entries) {
  const rank = parts => parts.map(p => p.startsWith("[...") ? 2 : p.startsWith("[") ? 1 : 0).join("");
  const routes = entries.map(([route, value]) => ({ parts: route.split("/").filter(Boolean), value }))
    .sort((a, b) => rank(a.parts) < rank(b.parts) ? -1 : 1);
  return pathname => {
    const given = pathname.split("/").filter(Boolean).map(decodeURIComponent);
    for (const { parts, value } of routes) {
      const params = {};
      const rest = parts.at(-1)?.startsWith("[...");
      if (rest ? given.length < parts.length : given.length !== parts.length) continue;
      if (parts.every((part, i) => {
        if (part.startsWith("[...")) params[part.slice(4, -1)] = given.slice(i);
        else if (part.startsWith("[")) params[part.slice(1, -1)] = given[i];
        else return part === given[i];
        return true;
      })) return { value, params };
    }
  };
}
const files = [];
for await (const file of glob("app/api/**/route.ts", { cwd: root })) files.push(file.replaceAll("\\", "/"));
const api = router(files.map(file => [path.posix.dirname(file).slice("app".length), pathToFileURL(path.join(root, file)).href]));
const page = router(Object.entries(pages));

// The original keeps lessons away from its own key files. Here that covers this data folder, so add the ones
// of the desktop app, of a copy of the repository, of the usual T3 folder, of the T3 lessons that an import replaced
// and of the folders that imports came from.
const apps = process.platform === "win32" ? process.env.APPDATA ?? path.join(homedir(), "AppData/Roaming") : process.platform === "darwin"
  ? path.join(homedir(), "Library/Application Support") : process.env.XDG_CONFIG_HOME ?? path.join(homedir(), ".config");
const real = file => { try { return realpathSync.native(file); } catch { return file; } };
const profiles = [dataDir, path.join(root, "integrations/t3/data/app")].flatMap(dir => [dir, ...(existsSync(path.dirname(dir)) ? readdirSync(path.dirname(dir)) : [])
  .filter(name => name.startsWith(path.basename(dir) + "-before-import-")).map(name => path.join(path.dirname(dir), name))]);
for (const [dir, data] of [...[root, path.join(apps, "LearnHarness"), path.join(apps, "LearnHarness-dev")].map(dir => [dir, path.join(dir, "data")]), ...profiles.map(dir => [dir, dir]),
  ...profiles.map(dir => readRecord(path.join(dir, "t3-imported.json")).from ?? []).flat().flatMap(from => [[from, from], [path.dirname(from), from]])]) {
  // The folder, its data and each file can be links.
  for (const place of new Set([dir, real(dir)])) otherProfiles.push({ authFile: path.join(place, "auth.json"), data: place === dir ? data : real(data) }, { authFile: path.join(place, "auth.json"), data: real(data) });
  for (const file of credentialFiles(path.join(dir, "auth.json"))) if (real(file) !== file) otherPrivate.push({ folder: real(file) });
}
// T3's own state holds secrets too. The files that the learner attached in T3 stay readable.
const t3Homes = [path.join(homedir(), ".t3"), path.resolve((process.env.T3CODE_HOME ?? "").trim().replace(/^~(?=$|[\\/])/, homedir()) || path.join(homedir(), ".t3"))];
for (const state of t3Homes.flatMap(home => ["userdata", "dev"].map(name => path.join(home, name))))
  otherPrivate.push({ folder: state, except: path.join(state, "attachments") }, { folder: real(state), except: path.join(real(state), "attachments") });

// On macOS and Linux, reading the lock file in this process would end the lock.
otherPrivate.push({ folder: lockFile }, { folder: real(lockFile) });

// The learner chose these files. When file access is limited to some folders, each stays readable in the lesson they sent it to.
const lessonWork = new AsyncLocalStorage(), sentFile = path.join(dataDir, "t3-sent.json");
const sent = readRecord(sentFile); // lesson -> the folders of its files
const attachments = path.join(dataDir, "t3-files");
mkdirSync(attachments, { recursive: true });
setFileAccessPolicy(() => {
  const policy = fileAccessPolicy();
  return policy.restricted && !policy.error ? { ...policy, folders: [...policy.folders, ...(sent[lessonWork.getStore()] ?? []).map(id => path.join(attachments, id))] } : policy;
});
// Turns and jobs that the original starts by itself, as after a restart, belong to their lesson too.
const { turnRunner, respawn } = globalThis.__lhWakePipeline;
setTurnRunner((lesson, ...rest) => lessonWork.run(lesson, () => turnRunner(lesson, ...rest)));
setJobRespawn((job, ...rest) => lessonWork.run(lh.stores.jobStore.getJob(job)?.chatId, () => respawn(job, ...rest)));
const storageFile = path.join(dataDir, "t3-browser.json");
const storage = readRecord(storageFile); // window sizes and open tabs
const tickets = new Map(); // one download each
const links = new Map(); // one panel each

const types = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html; charset=utf-8", ".woff2": "font/woff2",
  ".woff": "font/woff", ".ttf": "font/ttf", ".svg": "image/svg+xml", ".png": "image/png", ".wasm": "application/wasm", ".json": "application/json" };
// The card has no origin of its own, so every request is cross-origin. The token is what protects them.
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*",
  "access-control-expose-headers": "*", "access-control-max-age": "600", "x-content-type-options": "nosniff" };
const same = (given, known) => /^[0-9a-f]{64}$/.test(given) && timingSafeEqual(Buffer.from(given), Buffer.from(known));
/** What only T3 sessions and setup call. A card or panel has no access to it. */
const forSessions = pathname => /^\/__t3\/(agent\/|(session|stop|page-token)$)/.test(pathname);
/** Ways to connect another provider. T3's agents do the work here. Keys for search and speech services are welcome. */
const connectsProvider = (route, { id, section }) => /\/api\/(subscriptions|claude-code|antigravity|custom-provider)\//.test(route) ||
  ["claudeCode", "antigravity"].includes(section) || /\/api\/keys\/./.test(route) && !!id && !isKnownAuthKey(id) && !DICTATION_ENGINES.some(({ keyId }) => keyId === id);
/** The original keeps lessons away from files with keys by their place on this PC. A copy has another place, so its old one is guessed from its folders. */
const isSecret = parts => /credentials\.json/i.test(parts.at(-1)) || parts.some((_, i) => [homedir(), dataDir].some(dir => isSensitivePath(path.join(dir, ...parts.slice(i)))));
const LESSON = /chat_[\w-]+/;
const bodyOf = async req => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
};
const jsonOf = async req => JSON.parse((await bodyOf(req)).toString() || "{}");
function sendJson(res, data, status = 200) {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", ...cors });
  res.end(JSON.stringify(data));
}
const closed = res => {
  const controller = new AbortController();
  res.on("close", () => { if (!res.writableFinished) controller.abort(); });
  return controller.signal;
};

async function sendFile(res, pathname) {
  for (const dir of [path.join(dist, "app"), path.join(root, "public")]) {
    const file = path.join(dir, pathname);
    if (!file.startsWith(dir + path.sep)) continue;
    try {
      const data = await readFile(file);
      res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-cache", ...cors });
      res.end(data);
      return;
    } catch (error) { if (!["ENOENT", "EISDIR"].includes(error.code)) throw error; }
  }
  res.writeHead(404, cors);
  res.end();
}

/** Turn what an original page returns into data. The card renders it with the original components. */
const element = node => Array.isArray(node) ? node.map(element)
  : node?.$$typeof ? { type: node.type, key: node.key, props: Object.fromEntries(Object.entries(node.props).map(([k, v]) => [k, k === "children" ? element(v) : v])) } : node;
async function renderPage(res, href, client) {
  const url = new URL(href, origin);
  const found = page(url.pathname);
  const lesson = LESSON.exec(url.pathname)?.[0];
  if (client && lesson) relay.show(client, lesson);
  try {
    if (!found) return sendJson(res, { notFound: true });
    const searchParams = Object.fromEntries([...new Set(url.searchParams.keys())].map(k => {
      const all = url.searchParams.getAll(k);
      return [k, all.length > 1 ? all : all[0]];
    }));
    sendJson(res, { draft: lesson ? drafts.read(lesson) : undefined, page: element(await found.value({ params: Promise.resolve(found.params), searchParams: Promise.resolve(searchParams) })) });
  } catch (error) {
    if (!isNotFound(error)) throw error;
    sendJson(res, error.redirect ? { redirect: error.redirect } : { notFound: true });
  }
}

async function callApi(req, res, url, client) {
  const found = api(url.pathname);
  if (found && connectsProvider(found.value, found.params)) return sendJson(res, { error: "In T3 Code, LearnHarness only uses your T3 agent." }, 403);
  const handler = found && (await import(found.value))[req.method];
  if (!handler) { res.writeHead(found ? 405 : 404, cors); return res.end(); }
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers))
    if (!["origin", "referer", "x-lh-t3", "x-lh-client"].includes(name) && !name.startsWith("sec-")) headers.set(name, value);
  let body, key;
  if (!["GET", "HEAD"].includes(req.method)) {
    key = LESSON.exec(url.pathname)?.[0];
    if (req.headers["content-type"]?.startsWith("application/json")) {
      body = await bodyOf(req);
      try { key ??= JSON.parse(body).chatId; } catch { /* the route reports it */ }
    } else body = Readable.toWeb(req);
    // Renaming or deleting a lesson and turning a figure's colors are no work on it.
    if (client) relay.own(client);
  }
  const moves = client && req.method === "POST" && !url.pathname.endsWith("/artifact-ui") ? key : undefined;
  // A file belongs to the first lesson it is sent to. A message can quote the path of another lesson's file.
  const files = key && req.method === "POST" && Buffer.isBuffer(body) && body.includes("t3-files")
    ? readdirSync(attachments).filter(id => body.includes(id) && !Object.values(sent).flat().includes(id)) : [];
  if (files.length) sent[key] = [...sent[key] ?? [], ...files];
  let response;
  try {
    response = await lessonWork.run(key, () => relay.for(client, () => handler(new Request(url, { method: req.method, headers, body, duplex: "half", signal: closed(res) }),
      { params: Promise.resolve(found.params) }), moves));
  } finally {
    if (files.length) {
      if (!response?.ok) sent[key] = sent[key].filter(id => !files.includes(id)); // the original refused the message
      writeFileSync(sentFile + ".tmp", JSON.stringify(sent));
      renameSync(sentFile + ".tmp", sentFile);
    }
  }
  if (response.ok && key && (req.method === "DELETE" || url.pathname === "/api/chat" || url.pathname.endsWith("/dismiss"))) {
    // Check the saved question after the server accepts an answer or dismissal.
    drafts.read(key);
  }
  if (response.ok && req.method === "PUT" && url.pathname === "/api/settings/agent") relay.refreshLimit();
  res.writeHead(response.status, { ...Object.fromEntries(response.headers), ...cors });
  if (!response.body) return res.end();
  // This also ends the original stream when the card closes.
  await pipeline(Readable.fromWeb(response.body), res).catch(error => { if (error.code !== "ERR_STREAM_PREMATURE_CLOSE" && error.name !== "AbortError") console.error(req.method, url.pathname, error); });
}

/** A link that opens the app once in T3's browser panel. The agent sees it, so it doesn't hold the token. */
function panelLink(client, path) {
  const code = randomUUID();
  links.set(code, { client, path });
  setTimeout(() => links.delete(code), PANEL_LINK_MS).unref();
  return origin + "/panel#" + code;
}

const agentCalls = {
  next: (client, input) => relay.next(client, input),
  reply: (client, input) => relay.reply(client, input),
  read: (client, { request, offset }) => relay.read(client, request, offset),
  stop: (client, { job, reason, detail }) => relay.stop(client, job, reason, detail),
  async open(client, input) {
    const place = await lessonFor(input);
    relay.own(client, place.lesson);
    return { ...place, panel: panelLink(client, place.path) };
  },
  lessons(client, { offset = 0 }) {
    const lessons = [], rest = lh.listChats().slice(offset);
    // Antigravity moves a result above 10,240 bytes to a file.
    let room = 9000;
    for (const { id, title, kind } of rest.slice(0, 50)) {
      const entry = { lesson: id, title: String(title ?? "Untitled session").slice(0, 200), mode: kind ?? "teach" };
      if ((room -= Buffer.byteLength(JSON.stringify(entry))) < 0) break;
      lessons.push(entry);
    }
    return { lessons, ...(rest.length > lessons.length ? { older: "Call lesson_list with offset " + (offset + lessons.length) + "." } : {}) };
  },
};

async function lessonFor({ topic, mode, lesson }) {
  if (lesson) {
    const chat = lh.getChat(lesson);
    if (!chat) throw new Error("There is no saved lesson with that ID.");
    return { path: "/chat/" + lesson, title: chat.title, lesson };
  }
  if (!topic) return { path: mode ? "/chat/new?mode=" + mode : "/" };
  const response = await (await import(api("/api/chats").value)).POST(new Request(origin + "/api/chats", { method: "POST",
    headers: { "content-type": "application/json" }, body: JSON.stringify({ title: topic, ...(mode === "practice" ? { kind: mode } : {}) }) }));
  const { id, title } = await response.json();
  return { path: "/chat/" + id + "?prompt=" + encodeURIComponent(topic), title, lesson: id };
}

let users = 0; // T3 sessions and open cards and panels
let exit = setTimeout(() => process.exit(0), EXIT_AFTER);
function stayFor(res, leave) {
  users++;
  clearTimeout(exit);
  res.on("close", () => {
    leave();
    if (!--users) exit = setTimeout(() => process.exit(0), EXIT_AFTER);
  });
}

async function handle(req, res) {
  // A page on another site could point its own name at this PC.
  if (!["127.0.0.1:" + port, "localhost:" + port].includes(req.headers.host) && !(/^card[a-z0-9]*\.localhost:(\d+)$/.exec(req.headers.host)?.[1] === String(port))) { res.writeHead(421); return res.end(); }
  if (req.method === "OPTIONS") { res.writeHead(204, cors); return res.end(); }
  const url = new URL(req.url, origin);
  const { pathname } = url;
  if (pathname === "/") return sendFile(res, "/index.html");
  // Proves that this is LearnHarness before anyone sends the token here.
  if (pathname === "/__t3/hello") return sendJson(res, { proof: createHmac("sha256", token).update("hello " + url.searchParams.get("nonce")).digest("hex") });
  if (pathname === "/panel") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY" });
    return res.end(await readFile(new URL("./card.html", import.meta.url)));
  }
  if (pathname === "/__t3/panel" && req.method === "POST") {
    const { code } = await jsonOf(req);
    const link = links.get(code);
    links.delete(code);
    return link ? sendJson(res, { ...link, token: pageToken }) : sendJson(res, { error: "This link was already used or is too old." }, 403);
  }
  const ticket = /^\/__t3\/file\/([\w-]+)$/.exec(pathname)?.[1];
  if (ticket) {
    const file = tickets.get(ticket);
    tickets.delete(ticket);
    if (!file) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": file.type, "content-disposition": "attachment; filename*=UTF-8''" + encodeURIComponent(file.name), "x-content-type-options": "nosniff" });
    return res.end(file.data);
  }
  if (!pathname.startsWith("/api/") && !pathname.startsWith("/__t3/")) return sendFile(res, pathname);

  // Scripts and pictures of plugins load through plain links, which can't carry the token.
  const open = req.method === "GET" && (/^\/api\/plugins\/[^/]+\/assets\//.test(pathname) || /^\/api\/plugin-catalog\/[^/]+\/image$/.test(pathname));
  const given = req.headers["x-lh-t3"] ?? url.searchParams.get("t3token");
  if (!open && !same(given, token) && (forSessions(pathname) || !same(given, pageToken))) return sendJson(res, { error: "This card is no longer connected." }, 403);
  const client = req.headers["x-lh-client"] ?? url.searchParams.get("t3client") ?? undefined;
  url.searchParams.delete("t3token");
  url.searchParams.delete("t3client");
  if (pathname === "/__t3/microphone") {
    const desktopWindow = req.headers.origin === origin && req.headers["user-agent"]?.includes("LearnHarnessWindow/1");
    if (!nativeMic || (!desktopWindow && req.headers.origin !== "null") || !same(req.headers["x-lh-t3"], pageToken) || !client)
      return sendJson(res, { error: "Microphone access requires a connected Windows lesson card." }, 403);
    return nativeMic(req, res, client, cors);
  }
  if (pathname.startsWith("/api/")) return callApi(req, res, url, client);

  const agent = /^\/__t3\/agent\/(\w+)$/.exec(pathname)?.[1];
  if (agent) {
    try {
      const input = await jsonOf(req);
      relay.verify(client, decodeURIComponent(req.headers["x-lh-agent"] ?? ""));
      return sendJson(res, await agentCalls[agent](client, { ...input, signal: closed(res) }));
    } catch (error) {
      if (error.name === "AbortError") return res.end();
      return sendJson(res, { error: error.message }, 400);
    }
  }
  switch (pathname) {
    case "/__t3/session": { // open for as long as the T3 session runs
      stayFor(res, relay.connect(client, url.searchParams.get("name")));
      res.writeHead(200, { "content-type": "text/plain" });
      return res.write("ready\n");
    }
    case "/__t3/stop": // setup replaces this version
      res.on("finish", () => process.exit(0));
      return sendJson(res, { stopped: true });
    case "/__t3/page-token": return sendJson(res, { token: pageToken });
    case "/__t3/boot": return sendJson(res, { ...lh.readThemeBoot(), nativeMic: !!nativeMic, storage, files: { dir: attachments, separator: path.sep } });
    case "/__t3/attach": {
      const file = path.resolve(attachments, url.searchParams.get("path"));
      if (!file.startsWith(attachments + path.sep)) return sendJson(res, { error: "Not allowed" }, 400);
      await mkdir(path.dirname(file), { recursive: true });
      const secret = isSecret(path.relative(attachments, file).split(path.sep).slice(1));
      if (secret) req.resume();
      await pipeline(secret ? ["LearnHarness did not copy this file, because it can hold keys or passwords."] : req, createWriteStream(file, { flags: "wx" }));
      return sendJson(res, {});
    }
    case "/__t3/plugins-folder": {
      const dir = path.join(dataDir, "plugins");
      await mkdir(dir, { recursive: true });
      spawn({ win32: "explorer", darwin: "open" }[process.platform] ?? "xdg-open", [dir], { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
      return sendJson(res, {});
    }
    case "/__t3/page": return renderPage(res, url.searchParams.get("path"), client);
    case "/__t3/draft": {
      if (req.method !== "POST") return sendJson(res, {}, 405);
      return sendJson(res, {}, drafts.save(await jsonOf(req)) ? 200 : 409);
    }
    case "/__t3/storage": {
      const { key, value, partial } = await jsonOf(req);
      if (value === null) delete storage[key];
      else if (key === RIGHT_PANEL_LAYOUT_KEY) {
        try { storage[key] = updatePreference(key, storage[key] ?? null, value); }
        catch { return sendJson(res, { error: "Invalid panel layout." }, 400); }
      } else if (key === STRUCTURE_FILTERS_KEY) {
        // Older cards send their whole snapshot with the edited lesson last.
        const saved = readStructureFilters(storage[key] ?? null);
        const changes = readStructureFilters(value);
        if (!saved || !changes?.size) return sendJson(res, { error: "Invalid structure filters." }, 400);
        for (const [id, filters] of partial ? changes : [...changes].slice(-1)) {
          saved.delete(id);
          saved.set(id, filters);
        }
        storage[key] = writeStructureFilters(saved);
      } else storage[key] = String(value);
      writeFileSync(storageFile + ".tmp", JSON.stringify(storage));
      renameSync(storageFile + ".tmp", storageFile);
      return sendJson(res, {});
    }
    case "/__t3/wake": return sendJson(res, { first: relay.claim(client, (await jsonOf(req)).id) });
    case "/__t3/background": {
      const { key, on } = await jsonOf(req);
      relay.automate(client, key, on === true);
      return sendJson(res, relay.status(client));
    }
    case "/__t3/to-panel": {
      const { path } = await jsonOf(req);
      if (req.method !== "POST" || !client || !same(req.headers["x-lh-t3"], pageToken) || typeof path !== "string" || !path.startsWith("/"))
        return sendJson(res, { error: "Open the panel from the lesson card." }, 403);
      if (process.platform === "win32" && process.env.LH_T3_PREVIEW_ONLY !== "1") {
        const link = panelLink(client, path);
        const opened = await openWindow(client, path, link).catch(() => false);
        if (opened) return sendJson(res, {});
        links.delete(link.split("#")[1]);
      }
      relay.note(client, "Your reply was saved. The learner wants LearnHarness in T3's browser panel. Open " + panelLink(client, path) + " with T3's preview_open tool, then call lesson_next.");
      return sendJson(res, {});
    }
    case "/__t3/file": {
      const id = randomUUID();
      tickets.set(id, { data: await bodyOf(req), name: url.searchParams.get("name") || "download", type: req.headers["content-type"] ?? "application/octet-stream" });
      setTimeout(() => tickets.delete(id), 10 * 60_000).unref(); // T3 asks the learner first
      return sendJson(res, { id });
    }
    case "/__t3/status": {
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", ...cors });
      let queued = false;
      const send = () => { queued = false; if (!res.destroyed) res.write("data: " + JSON.stringify(relay.status(client)) + "\n\n"); };
      const off = relay.subscribe(() => { if (!queued) { queued = true; setImmediate(send); } });
      stayFor(res, off);
      return send();
    }
    default: return sendJson(res, { error: "Not found" }, 404);
  }
}

ready();
