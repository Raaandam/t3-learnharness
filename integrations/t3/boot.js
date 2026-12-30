// Runs before the original app. T3 shows the card without an origin, so the browser blocks
// storage and history, and every request to the local server needs the token added.
const place = JSON.parse(decodeURIComponent(location.hash.slice(1)) || "{}");
const { token, client, card } = place;
const local = input => {
  const url = new URL(input instanceof Request ? input.url : input, location.href);
  return url.origin === new URL(location.href).origin ? url : undefined;
};
const nativeFetch = window.fetch.bind(window);
window.fetch = (input, init) => {
  if (!local(input)) return nativeFetch(input, init);
  const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  headers.set("x-lh-t3", token);
  headers.set("x-lh-client", client);
  return nativeFetch(input, { ...init, headers });
};
const post = (path, data) => fetch(path, { method: "POST", body: JSON.stringify(data) });
const NativeEventSource = window.EventSource;
window.EventSource = class extends NativeEventSource {
  constructor(input, options) {
    const url = local(input);
    url?.searchParams.set("t3token", token);
    url?.searchParams.set("t3client", client);
    super(url ?? input, options);
  }
};
for (const name of ["pushState", "replaceState"]) {
  const native = history[name].bind(history);
  history[name] = (state, title) => native(state, title); // the address can't change here
}

function storage(entries, save) {
  const map = new Map(entries);
  return { getItem: k => map.get(String(k)) ?? null, key: i => [...map.keys()][i] ?? null, get length() { return map.size; },
    setItem(k, v) { map.set(String(k), String(v)); save?.(String(k), String(v)); },
    removeItem(k) { if (map.delete(String(k))) save?.(String(k), null); },
    clear() { for (const k of [...map.keys()]) this.removeItem(k); } };
}
const tell = data => parent.postMessage(data, "*");

// T3 opens links and saves files on behalf of the card.
window.open = url => { if (/^https?:/.test(url)) tell({ learnharness: "open", url: String(url) }); return null; };
async function download(link) {
  const res = await fetch(link.href);
  if (!res.ok) throw new Error("The file could not be read.");
  const blob = await res.blob();
  const listed = /filename\*?=(?:UTF-8'')?"?([^";]+)/i.exec(res.headers.get("content-disposition") ?? "")?.[1];
  const name = link.download || (listed && decodeURIComponent(listed)) || "download";
  if (blob.size < 150_000) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    tell({ learnharness: "download", file: { type: "resource", resource: { uri: "file:///" + encodeURIComponent(name), name, mimeType: blob.type,
      blob: btoa(bytes.reduce((s, b) => s + String.fromCharCode(b), "")) } } });
  } else { // too large for a message to T3
    const { url } = await (await fetch("/__t3/file?name=" + encodeURIComponent(name), { method: "POST", body: blob })).json();
    tell({ learnharness: "download", file: { type: "resource_link", uri: url, name, mimeType: blob.type } });
  }
}
addEventListener("click", event => {
  const link = event.target instanceof Element && event.target.closest("a[href]");
  if (!link || event.defaultPrevented) return;
  if (link.hasAttribute("download")) { event.preventDefault(); void download(link); }
  else if (/^https?:$/.test(link.protocol) && !local(link.href)) { event.preventDefault(); window.open(link.href); }
});

const response = await fetch("/__t3/boot").catch(() => undefined);
if (!response?.ok) tell({ learnharness: "lost" });
else {
  const boot = await response.json();
  Object.defineProperty(window, "localStorage", { value: storage(Object.entries(boot.storage), (key, value) => void post("/__t3/storage", { key, value })) });
  Object.defineProperty(window, "sessionStorage", { value: storage([]) });
  document.documentElement.classList.add(boot.theme.mode);
  for (const [name, value] of Object.entries(boot.vars)) document.documentElement.style.setProperty(name, value);
  const saved = "t3-place:" + card;
  window.__t3 = { boot, tell, post, place: localStorage.getItem(saved) ?? place.path ?? "/",
    moved: path => localStorage.setItem(saved, path.split("?")[0]) };
  await import("./client.js");
}
