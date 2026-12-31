// Runs the upstream tests that cover what the T3 integration relies on, in three parallel groups.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const tests = [
  "compaction", "compaction-service", "compaction-reasoning", "worker-request-admission", "background-capture",
  "golden-fixtures", "session-core", "side-chat", "extraction", "probe-done", "prompt-overrides",
  "model-catalog", "settings-resolution", "file-access", "fs-tools", "plugin-credential-access", "plugin-inference", "plugin-agents", "plugin-workers",
].map(name => "tests/" + name + ".test.ts");
tests.push("tests/settings-dialog-interaction.test.tsx");
if (process.platform !== "win32") tests.push("tests/source-access.test.ts"); // Windows only lets developers create its links

const GROUPS = 3;
const scratch = mkdtempSync(join(tmpdir(), "learnharness-tests-"));
try {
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
  rmSync(scratch, { recursive: true, force: true });
}
