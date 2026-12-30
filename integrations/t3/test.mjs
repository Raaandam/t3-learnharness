// Runs every check in check.mjs against T3's own card code, read from a clone of T3 Code.
// It uses no T3 settings, no account and no model.
// node integrations/t3/test.mjs <T3 clone> <Chrome> <node_modules with effect> [--only=checkLesson,checkPanel]
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { build } from "esbuild";

const revision = "ebfba7879195ab4d3e75bec0995c851ce61c3e08";
const [repo, chrome, deps] = process.argv.slice(2);
assert(repo && chrome && deps, "Expected T3 source clone, headless Chrome executable, Effect node_modules");
const source = (path) => execFileSync("git", ["-C", repo, "show", revision + ":" + path], { encoding: "utf8" });
const shared = "@t3tools/shared/mcpApp";
const hostBundle = await build({
  stdin: {
    contents: source("packages/client-runtime/src/mcpApps/host.ts") + '\nexport * from "@t3tools/shared/mcpApp";',
    loader: "ts", resolveDir: process.cwd(),
  },
  plugins: [{
    name: "read-pinned-t3",
    setup(builder) {
      builder.onResolve({ filter: /^@t3tools\/shared\/mcpApp$/ }, () => ({ path: shared, namespace: "pinned" }));
      builder.onLoad({ filter: /.*/, namespace: "pinned" }, () => ({
        contents: source("packages/shared/src/mcpApp.ts"), loader: "ts", resolveDir: process.cwd(),
      }));
    },
  }],
  nodePaths: [resolve(deps)], bundle: true, write: false, format: "esm", platform: "node",
});
const t3 = await import("data:text/javascript;base64," + Buffer.from(hostBundle.outputFiles[0].contents).toString("base64"));
const adapter = (name) => source("apps/server/src/orchestration-v2/Adapters/" + name + "Adapter.ts");
// Static checks are separate from live provider probes and the common frame test.
for (const name of ["Codex", "Claude"]) {
  assert.match(adapter(name), /snapshotMcpApp\(/);
  assert.match(adapter(name), /\bmcpApps:/);
}
assert.match(adapter("Antigravity"), /makeAcpAdapter\(/);
for (const ts of [adapter("Antigravity"), source("packages/provider-acp/src/server/adapter.ts")]) {
  assert.doesNotMatch(ts, /\bmcpApps\b|snapshotMcpApp\(/);
}
assert.match(source("apps/web/src/components/chat/McpAppFrame.tsx"), /sandbox="allow-scripts allow-forms"/);
console.log("Source checks passed. App capture present on Codex and Claude, absent on agy.");

const checks = await import("./check.mjs");
const shot = process.argv.find(a => a.startsWith("--screenshot="))?.slice(13);
const only = process.argv.find(a => a.startsWith("--only="))?.slice(7).split(",");
// Each check runs its own server and browser. More than two at a time makes slow PCs time out.
const waiting = Object.entries(checks).filter(([name]) => /^check[A-Z]/.test(name) && (!only || only.includes(name)));
const work = async () => { for (let next; (next = waiting.shift());) await next[1](t3, chrome, shot); };
const failed = (await Promise.allSettled([work(), work()])).filter(r => r.status === "rejected");
for (const { reason } of failed) console.error(reason);
process.exitCode = failed.length ? 1 : 0;
