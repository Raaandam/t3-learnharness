import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

const lesson = process.argv.includes("--lesson");
const base = fileURLToPath(new URL("../", import.meta.url));
const from = fileURLToPath(new URL("../app/globals.css", import.meta.url));
const styles = (await readFile(from, "utf8")).replace('@import "tailwindcss";',
  '@import "tailwindcss" source(none);\n@source "../components";\n@source "../integrations/t3/*.jsx";');
const { css } = await postcss([tailwind({ base })]).process(styles, { from });
const card = await build({
  absWorkingDir: base, entryPoints: [lesson ? "integrations/t3/app.jsx" : "scripts/phase2-card.jsx"],
  define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
  minify: true, platform: "browser", bundle: true, write: false, jsx: "automatic",
  plugins: [{
    name: "omit-unused-builtins",
    setup(builder) {
      builder.onResolve({ filter: /^node:crypto$/ }, ({ path }) => ({ path, external: true, sideEffects: false }));
    },
  }], logLimit: 5,
});
const script = card.outputFiles[0].text;
assert(!script.includes("node:crypto"), "Node-only coverage code reached the card");
// Only the local bundle goes into the script. Tool inputs never supply code.
const payload = gzipSync(script, { level: 9 }).toString("base64");
const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head>
<body><div id="status" role="status">Opening LearnHarness...</div><div id="root"></div>
<script>
  (async () => {
    const bytes = Uint8Array.from(atob("${payload}"), c => c.charCodeAt(0));
    const body = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    const bundle = document.createElement("script");
    bundle.textContent = await new Response(body).text();
    document.head.appendChild(bundle);
  })().catch(() => { document.querySelector("#status").textContent = "The LearnHarness card failed to load."; });
</script></body></html>`;
assert(Buffer.byteLength(html) <= 5 * 1024 * 1024, "Card exceeds T3's resource limit");
const dir = new URL(lesson ? "../integrations/t3/dist/" : "../.phase2-tools/dist/", import.meta.url);
await mkdir(dir, { recursive: true });
await writeFile(new URL(lesson ? "lesson.html" : "question.html", dir), html);
console.log("LearnHarness card bytes", Buffer.byteLength(html));
