// Runs the upstream tests that cover what the T3 integration relies on, in three parallel groups.
// They also run on Windows, without a real agy process.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const tests = [
  "claude-code-tool-bridge", "antigravity-mcp", "antigravity-conversation-continuation",
  "antigravity-host-settlement", "compaction-service", "worker-request-admission",
  "golden-fixtures", "session-core", "side-chat", "extraction", "probe-done", "prompt-overrides",
].map(name => "tests/" + name + ".test.ts");
tests.push("tests/quiz-option-overflow.test.tsx");

// The upstream fixture writes a shell script and uses a Unix PATH delimiter.
// Redirect only the temporary executable to the same generated fixture.cjs.
function windowsCopy(input) {
  const start = input.indexOf('writeFileSync(join(path, "agy")');
  const end = input.indexOf("process.env.LH_DATA_DIR = scratch;");
  assert(start >= 0 && end > start);
  const replaced = input.slice(start, end).trim().split(/\r?\n/);
  assert.equal(replaced.length, 2);
  assert.match(replaced[0], /#!\/bin\/sh/);
  assert.match(replaced[1], /^process.env.PATH = /);
  const launcher = `
import child from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { mock } from "node:test";
const windowsFixture = join(path, "agy.exe");
writeFileSync(windowsFixture, "");
process.env.PATH = path + ";" + oldPath;
for (const method of ["spawn","execFile"] as const) {
  const original = child[method];
  mock.method(child, method, (file: string, args: string[], ...rest: unknown[]) => {
    if (file === windowsFixture) return Reflect.apply(original, child, [process.execPath, [script,...args], ...rest]);
    if (/agy[.]exe$/i.test(file)) throw new Error("Fixture cannot run an installed agent");
    return Reflect.apply(original, child, [file, args, ...rest]);
  });
}
syncBuiltinESMExports();
`;
  return input.slice(0, start) + launcher + input.slice(end);
}

const GROUPS = 3;
const scratch = mkdtempSync(join(tmpdir(), "learnharness-tests-"));
let fixture;
try {
  if (process.platform === "win32") {
    const index = tests.indexOf("tests/antigravity-host-settlement.test.ts");
    const input = readFileSync(join(root, tests[index]), "utf8");
    const copy = join(root, "tests", "t3-settlement-" + process.pid + ".win-fixture.ts");
    writeFileSync(copy, windowsCopy(input), { flag: "wx" });
    tests[index] = fixture = copy;
  }
  const auth = join(scratch, "empty.json");
  writeFileSync(auth, "{}");
  const env = { NODE_ENV: "test", LH_AUTH_FILE: auth };
  for (const key of ["SystemRoot", "TEMP", "TMP", "TMPDIR", "PATH", "PATHEXT", "ComSpec"]) {
    if (process.env[key]) env[key] = process.env[key];
  }
  env.HOME = env.USERPROFILE = scratch;
  env.APPDATA = env.LOCALAPPDATA = scratch;
  const codes = await Promise.all(Array.from({ length: GROUPS }, (_, group) => new Promise((resolve, reject) => spawn(process.execPath, [
    "--import", "tsx", "--import", "./tests/helpers/short-element-diffs.mjs",
    "--test", "--test-concurrency=1", "--test-reporter=tap", ...tests.filter((_, i) => i % GROUPS === group),
  ], { cwd: root, env: { ...env, LH_DATA_DIR: join(scratch, "data-" + group) }, stdio: "inherit", windowsHide: true })
    .once("error", reject).once("close", resolve))));
  process.exitCode = codes.every(code => code === 0) ? 0 : 1;
} finally {
  if (fixture) rmSync(fixture, { force: true });
  rmSync(scratch, { recursive: true, force: true });
}
