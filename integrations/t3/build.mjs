// Builds the original LearnHarness app for the T3 lesson card. Next.js is not needed.
// Run it with npm run t3:build, which prepares the plugins first.
import { glob, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

const root = fileURLToPath(new URL("../../", import.meta.url));
const here = fileURLToPath(new URL("./", import.meta.url));
const out = path.join(here, "dist/app");
const pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
const define = { "process.env.NODE_ENV": '"production"', "process.env.LH_VERSION": JSON.stringify(pkg.version), "process.env.LH_HOMEPAGE": JSON.stringify(pkg.homepage) };

// Pages run on the server and return plain data. Their components become names,
// and the card draws those names with the real components.
const pages = [];
for await (const file of glob("app/**/page.tsx", { cwd: root })) pages.push(file.replaceAll("\\", "/"));
const screens = {}; // module -> names
for (const file of pages) for (const [, names, from] of (await readFile(path.join(root, file), "utf8")).matchAll(/import \{([^}]+)\} from "(@\/components\/[^"]+)"/g))
  if (!from.endsWith("/session-seed")) for (const name of names.split(",")) (screens[from] ??= new Set()).add(name.trim());

async function buildPages() {
  await build({
    stdin: { resolveDir: root, contents: pages.map((file, i) => `import p${i} from "./${file}";`).join("\n") + `
      export const pages = {${pages.map((file, i) => JSON.stringify(path.posix.dirname(file).slice("app".length) || "/") + ": p" + i)}};
      export const isNotFound = error => error?.t3 === true;` },
    outfile: path.join(here, "dist/pages.mjs"), bundle: true, format: "esm", platform: "node", jsx: "automatic", define, logLimit: 5,
    plugins: [{ name: "pages", setup(b) {
      // The server code must be the same copy the API routes use.
      b.onResolve({ filter: /^@\/src\/|^@\/components\/session-seed$/ }, async ({ path: from }) => {
        const { path: file } = await b.resolve("./" + from.slice(2), { resolveDir: root, kind: "import-statement" });
        return { path: pathToFileURL(file).href, external: true };
      });
      b.onResolve({ filter: /^@\/components\// }, ({ path }) => ({ path, namespace: "names" }));
      b.onLoad({ filter: /.*/, namespace: "names" }, ({ path }) => ({ contents: [...screens[path]].map(name => `export const ${name} = "${name}";`).join("\n") }));
      b.onResolve({ filter: /^next\// }, ({ path }) => ({ path, namespace: "next" }));
      b.onLoad({ filter: /.*/, namespace: "next" }, () => ({ contents: `
        export const notFound = () => { throw Object.assign(new Error("Not found"), { t3: true }); };
        export const redirect = redirect => { throw Object.assign(new Error("Redirect"), { t3: true, redirect }); };` }));
    } }],
  });
}

async function buildClient() {
  await rm(out, { recursive: true, force: true });
  const { metafile } = await build({
    absWorkingDir: root, entryPoints: [path.join(here, "client.jsx"), path.join(here, "boot.js")], outdir: out,
    bundle: true, splitting: true, format: "esm", target: "es2022", platform: "browser", minify: true, jsx: "automatic", metafile: true, logLimit: 5,
    define: { ...define, "process.env": "{}", "process.env.LH_T3": '"1"', "window.location.pathname": "window.__t3.path" }, loader: { ".woff2": "file", ".woff": "file", ".ttf": "file" },
    external: ["./client.js"],
    plugins: [{ name: "card", setup(b) {
      b.onResolve({ filter: /^next\/(navigation|link)$/ }, () => ({ path: path.join(here, "next.jsx") }));
      b.onResolve({ filter: /^lh:screens$/ }, ({ path }) => ({ path, namespace: "screens" }));
      b.onLoad({ filter: /.*/, namespace: "screens" }, () => ({ resolveDir: root,
        contents: Object.entries(screens).map(([from, names]) => `export { ${[...names].join(", ")} } from "${from}";`).join("\n") }));
      b.onResolve({ filter: /^node:/ }, ({ path }) => ({ path, external: true, sideEffects: false }));
      // A plugin can name any icon. Imported one by one, each of the 1,700 icons would be a file that every card loads.
      b.onLoad({ filter: /[\\/]esm[\\/]dynamicIconImports\.mjs$/ }, async ({ path: file }) => {
        const icons = [];
        const list = (await readFile(file, "utf8")).replace(/import\((['"][^'"]+['"])\)/g, (_, from) => "Promise.resolve(icon" + (icons.push(from) - 1) + ")");
        return { contents: icons.map((from, i) => "import * as icon" + i + " from " + from + ";\n").join("") + list, resolveDir: path.dirname(file) };
      });
    } }],
  });
  const scripts = Object.entries(metafile.outputs).filter(([file]) => file.endsWith(".js"));
  const node = scripts.flatMap(([, { imports }]) => imports).filter(({ path }) => path.startsWith("node:"));
  if (node.length) throw new Error("Server code reached the card: " + node.map(({ path }) => path));
  console.log("App:", scripts.length, "files,", Math.round(scripts.reduce((sum, [, { bytes }]) => sum + bytes, 0) / 1024), "KB");
}

/** The fonts next/font would add. Without a connection the card uses system fonts. */
async function fonts() {
  const agent = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36" };
  setDefaultAutoSelectFamilyAttemptTimeout(2000); // the original app does this too, for slow connections
  try {
    const css = await (await fetch("https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@100..800&family=Source+Sans+3:ital,wght@0,200..900;1,200..900&display=swap",
      { headers: agent, signal: AbortSignal.timeout(20_000) })).text();
    const latin = [...css.matchAll(/\/\* latin \*\/\s*(@font-face \{[^}]+\})/g)].map(([, face]) => face);
    if (!latin.length) throw new Error("No fonts in the reply.");
    return (await Promise.all(latin.map(async face => {
      const url = /url\(([^)]+)\)/.exec(face)[1];
      const data = Buffer.from(await (await fetch(url, { signal: AbortSignal.timeout(20_000) })).arrayBuffer());
      return face.replace(url, "data:font/woff2;base64," + data.toString("base64"));
    }))).join("\n") + '\n:root { --font-jetbrains: "JetBrains Mono"; --font-sans3: "Source Sans 3"; }\n';
  } catch (error) {
    console.warn("The original fonts were not added:", error.message);
    return "";
  }
}

async function buildStyles() {
  const from = path.join(root, "app/globals.css");
  const [faces, { css }] = await Promise.all([fonts(), readFile(from, "utf8").then(source => postcss([tailwind({ base: root, optimize: true })]).process(source, { from }))]);
  const katex = await build({ absWorkingDir: root, stdin: { contents: '@import "katex/dist/katex.min.css";', resolveDir: root, loader: "css" }, bundle: true, write: false,
    minify: true, outdir: out, loader: { ".woff2": "dataurl", ".woff": "empty", ".ttf": "empty" } });
  return faces + katex.outputFiles.find(({ path }) => path.endsWith(".css")).text + css;
}

const [, , styles] = await Promise.all([buildPages(), buildClient(), buildStyles()]);
await mkdir(out, { recursive: true });
await writeFile(path.join(out, "app.css"), styles);
await writeFile(path.join(out, "index.html"), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>LearnHarness</title>
<link rel="stylesheet" href="/app.css" onerror="parent.postMessage({ learnharness: 'failed' }, '*')"></head>
<body class="min-h-dvh antialiased"><div id="root" style="display:contents"></div><script type="module" src="/boot.js"></script></body></html>`);
