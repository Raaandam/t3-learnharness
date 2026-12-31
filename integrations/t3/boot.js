// Runs before the original app. T3 shows the card without an origin, so the browser blocks
// storage and history, and every request to the local server needs the token added.
const place = JSON.parse(decodeURIComponent(location.hash.slice(1)) || "{}");
const { token, client, card } = place;
const tell = data => parent.postMessage(data, "*");
tell({ learnharness: "started" });
// T3's desktop app is an Electron window too. The original would take it for its own, and keep the side panels
// of a narrow card shut until that window grows.
Object.defineProperty(navigator, "userAgent", { value: navigator.userAgent.replace(/ ?Electron\/\S+/, "") });
const uploads = new Map(); // attached files on their way to the local server, by the ID in their path
// A browser opens at most six connections to one address, and every card keeps some open. So each one uses
// a name of its own for this PC. Browsers keep every name that ends in .localhost on the same computer.
let name = "card" + Math.random().toString(36).slice(2) + ".localhost";
const local = input => {
  const url = new URL(input instanceof Request ? input.url : input, location.href);
  return url.origin === new URL(location.href).origin ? url : undefined;
};
const nativeFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = local(input);
  if (!url) return nativeFetch(input, init);
  // A message waits for the files it mentions, and fails if one could not be copied.
  if (url.pathname.startsWith("/api/") && typeof init?.body === "string") for (const [id, sent] of uploads) if (init.body.includes(id)) await sent;
  const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  headers.set("x-lh-t3", token);
  headers.set("x-lh-client", client);
  const send = () => {
    if (name) url.hostname = name;
    return nativeFetch(input instanceof Request ? new Request(url, input) : url, { ...init, headers });
  };
  if ((init?.method ?? input.method ?? "GET") !== "GET") return send();
  // The browser drops running requests when the network changes, also those to this PC.
  return send().catch(async error => {
    if (error.name === "AbortError") throw error;
    await new Promise(resolve => setTimeout(resolve, 500));
    return send();
  });
};
const post = (path, data) => fetch(path, { method: "POST", body: JSON.stringify(data) });
const NativeEventSource = window.EventSource;
window.EventSource = class extends NativeEventSource {
  constructor(input, options) {
    const url = local(input);
    url?.searchParams.set("t3token", token);
    url?.searchParams.set("t3client", client);
    if (url && name) url.hostname = name;
    super(url ?? input, options);
  }
};
for (const name of ["pushState", "replaceState"]) {
  const native = history[name].bind(history);
  history[name] = (state, title) => native(state, title); // the address can't change here
}

function storage(entries, save, shared = false) {
  const map = new Map(entries);
  const filters = new Set();
  let pending = Promise.resolve();
  const store = { getItem: k => map.get(String(k)) ?? null, key: i => [...map.keys()][i] ?? null, get length() { return map.size; },
    setItem(k, v) { map.set(String(k), String(v)); save?.(String(k), String(v)); },
    removeItem(k) { if (map.delete(String(k))) save?.(String(k), null); },
    clear() { for (const k of [...map.keys()]) this.removeItem(k); } };
  if (shared) store.savePreference = (key, value, changes) => {
    map.set(key, value);
    const write = pending.then(async () => {
      const body = { key, value: changes };
      if (key === "lh:session-structure-filters") {
        // The app puts the edited lesson last. Retry earlier failed saves without sending unrelated lessons.
        const data = JSON.parse(changes);
        filters.add(data.sessions.at(-1)[0]);
        body.value = JSON.stringify({ ...data, sessions: data.sessions.filter(([id]) => filters.has(id)) });
        body.partial = true;
      }
      const res = await post("/__t3/storage", body);
      if (!res.ok) throw new Error("Could not save the preference.");
      if (body.partial) filters.clear();
    });
    pending = write.catch(() => {});
    return write;
  };
  return store;
}

// Without an origin a page can only start classic workers from its own text. A plugin has a module worker.
const NativeWorker = window.Worker;
window.Worker = class extends NativeWorker {
  constructor(input, options) {
    const url = local(input);
    if (url) super(URL.createObjectURL(new Blob(["const early = [], hold = event => early.push(event); addEventListener('message', hold); import(" + JSON.stringify(url.href) +
      ").then(() => { removeEventListener('message', hold); for (const { data, ports } of early) dispatchEvent(new MessageEvent('message', { data, ports: [...ports] })); }," +
      " error => setTimeout(() => { throw error; }));"], { type: "text/javascript" })));
    else super(input, options);
  }
};

// T3 opens links and saves files on behalf of the card.
window.open = url => { if (/^https?:/.test(url)) tell({ learnharness: "open", url: String(url) }); return null; };
const blobs = new Map(); // the original code removes a file's address right after it asks to save it
const { createObjectURL, revokeObjectURL } = URL;
URL.createObjectURL = blob => { const url = createObjectURL.call(URL, blob); blobs.set(url, blob); return url; };
URL.revokeObjectURL = url => { blobs.delete(url); revokeObjectURL.call(URL, url); };
async function download(link) {
  let { download: name } = link, blob = blobs.get(link.href);
  if (!blob) {
    const res = await fetch(link.href);
    if (!res.ok) throw new Error("The file could not be read.");
    blob = await res.blob();
    const listed = /filename\*?=(?:UTF-8'')?"?([^";]+)/i.exec(res.headers.get("content-disposition") ?? "")?.[1];
    name ||= listed && decodeURIComponent(listed);
  }
  name ||= "download";
  if (blob.size < 150_000) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    tell({ learnharness: "download", file: { type: "resource", resource: { uri: "file:///" + encodeURIComponent(name), name, mimeType: blob.type,
      blob: btoa(bytes.reduce((s, b) => s + String.fromCharCode(b), "")) } } });
  } else { // too large for a message to T3
    const { id } = await (await fetch("/__t3/file?name=" + encodeURIComponent(name), { method: "POST", body: blob })).json();
    tell({ learnharness: "download", file: { type: "resource_link", uri: "learnharness://file/" + id, name, mimeType: blob.type } });
  }
}
// A link that is not in the page sends no click event to the window.
const nativeClick = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function () {
  if (this.isConnected || !this.hasAttribute("download")) nativeClick.call(this);
  else void download(this);
};
addEventListener("click", event => {
  const link = event.target instanceof Element && event.target.closest("a[href]");
  if (!link || event.defaultPrevented) return;
  if (link.hasAttribute("download")) { event.preventDefault(); void download(link); }
  else if (/^https?:$/.test(link.protocol) && !local(link.href)) { event.preventDefault(); window.open(link.href); }
  else if (/^\/chat\//.test(link.getAttribute("href"))) { event.preventDefault(); window.__t3.open(link.getAttribute("href")); }
});

// The original desktop app attaches files by their path. A page can't see paths, so the local
// server keeps a copy of each attached file, and the original code gets the path of that copy.
let attached = 0;
function attach(folder, files) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + attached++;
  const sent = Promise.resolve(files).then(files => Promise.all(files.map(async ([name, file]) => {
    const res = await fetch("/__t3/attach?path=" + encodeURIComponent(id + "/" + name), { method: "POST", body: file });
    if (!res.ok) throw new Error(name + " could not be attached.");
  })));
  uploads.set(id, sent);
  sent.then(() => uploads.delete(id), () => {}); // the message with this file reports a failure
  return { path: [boot.files.dir, id, folder].join(boot.files.separator), sent };
}
const MAX_FILES = 2000;
async function filesIn(entry, path = entry.name, found = []) {
  if (entry.isFile) found.push([path, await new Promise((resolve, reject) => entry.file(resolve, reject))]);
  else for (const reader = entry.createReader(), next = () => new Promise((resolve, reject) => reader.readEntries(resolve, reject));;) {
    const entries = await next();
    if (!entries.length) break;
    for (const child of entries) await filesIn(child, path + "/" + child.name, found);
    if (found.length > MAX_FILES) throw new Error("This folder has too many files.");
  }
  return found;
}
const dropped = new Map(); // folder name -> entry
addEventListener("drop", event => {
  dropped.clear();
  for (const item of event.dataTransfer?.items ?? []) {
    const entry = item.webkitGetAsEntry?.();
    if (entry?.isDirectory) dropped.set(entry.name, entry);
  }
  setTimeout(() => dropped.clear()); // the original asks for the paths during this event
}, true);
const desktop = {
  expandWindow() {},
  openPluginsFolder: async () => { if (!(await post("/__t3/plugins-folder", {})).ok) throw new Error("The folder did not open."); },
  getPathForFile(file) {
    const folder = dropped.get(file.name);
    dropped.delete(file.name);
    return attach(file.name, folder ? filesIn(folder) : [[file.name, file]]).path;
  },
  chooseAttachmentFolder: () => new Promise((resolve, reject) => {
    const input = Object.assign(document.createElement("input"), { type: "file", webkitdirectory: true });
    input.oncancel = () => resolve(null);
    input.onchange = () => {
      const files = [...input.files].map(file => [file.webkitRelativePath, file]);
      if (!files.length) return resolve(null);
      if (files.length > MAX_FILES) return reject(new Error("This folder has too many files."));
      const { path, sent } = attach(files[0][0].split("/")[0], files);
      sent.then(() => resolve(path), reject);
    };
    input.click();
  }),
};

let boot, response;
try {
  // A proxy can answer with a page of its own.
  const first = fetch("/__t3/boot").then(async res => {
    const answer = await res.clone().json();
    if (!(res.status === 403 ? answer.error === "This card is no longer connected." : answer.theme)) throw new Error("Something else answered.");
    return res;
  });
  response = await first.catch(async () => {
    const own = name;
    name = undefined;
    const answer = await fetch("/__t3/boot");
    // Either this browser has no such names, or the network just changed.
    name = await nativeFetch("http://" + own + ":" + location.port + "/__t3/hello").then(res => res.json()).then(({ proof }) => proof && own).catch(() => undefined);
    return answer;
  });
  if (response.ok) boot = await response.json();
} catch { /* the browser dropped it */ }
if (!boot) tell({ learnharness: response?.ok === false ? "lost" : "failed" });
else {
  window.lh = desktop;
  if (boot.nativeMic && (window.origin === "null" || navigator.userAgent.includes("LearnHarnessWindow/1"))) window.lhWindowsMic = true;
  const kept = Object.entries(boot.storage), tab = "t3-tab:" + card + ":", save = (key, value) => void post("/__t3/storage", { key, value });
  Object.defineProperty(window, "localStorage", { value: storage(kept, save, true) });
  // A first message that was not sent yet survives a reload of this card, as in a browser tab.
  Object.defineProperty(window, "sessionStorage", { value: storage(kept.filter(([key]) => key.startsWith(tab)).map(([key, value]) => [key.slice(tab.length), value]), (key, value) => save(tab + key, value)) });
  document.documentElement.classList.add(boot.theme.mode);
  for (const [name, value] of Object.entries(boot.vars)) document.documentElement.style.setProperty(name, value);
  const saved = "t3-place:" + card;
  // Without ?prompt=, which would send the topic again.
  const again = href => { const url = new URL(href, location.origin); url.searchParams.delete("prompt"); return url.pathname + url.search; };
  window.__t3 = { boot, tell, post, again, place: localStorage.getItem(saved) ?? place.path ?? "/", moved: href => localStorage.setItem(saved, again(href)) };
  await import("./client.js").catch(() => tell({ learnharness: "failed" }));
}
