// Starts host.mjs outside the T3 session that needs it first. T3 ends everything a session
// started, on Windows with a job object and on Linux with a systemd scope, and the lessons of
// other sessions would stop with it.
import path from "node:path";
import { createHmac, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { closeSync, mkdirSync, openSync } from "node:fs";
import { fileURLToPath } from "node:url";

const here = file => fileURLToPath(new URL(file, import.meta.url));
// Windows starts this through WMI, so the new process has no tie to the session. The command and
// the environment travel in variables, which need no quoting.
const WMI = `$ErrorActionPreference = 'Stop'
$command = $env:LH_T3_START; Remove-Item Env:LH_T3_START
$start = New-CimInstance -ClassName Win32_ProcessStartup -ClientOnly -Property @{ ShowWindow = [uint16]0
  EnvironmentVariables = [string[]](Get-ChildItem Env: | ForEach-Object { $_.Name + '=' + $_.Value }) }
exit (Invoke-CimMethod Win32_Process -MethodName Create -Arguments @{ CommandLine = $command; ProcessStartupInformation = $start }).ReturnValue`;

const succeeds = child => new Promise(resolve => child.once("error", () => resolve(false)).once("exit", code => resolve(code === 0)));

/** Another program can use the port while LearnHarness is not running. It must not get the token. */
export async function isHost({ port, token }) {
  const nonce = randomUUID();
  const res = await fetch("http://127.0.0.1:" + port + "/__t3/hello?nonce=" + nonce, { signal: AbortSignal.timeout(3000) });
  return (await res.json().catch(error => { if (error.name === "TimeoutError") throw error; return {}; })).proof === createHmac("sha256", token).update("hello " + nonce).digest("hex");
}

/** Whether the server that a data folder names runs on another port. Two servers would overwrite each other's lessons. */
export async function runsElsewhere(host, port) {
  if (!host.port || host.port === port) return false;
  return isHost(host).catch(error => {
    if (error.name !== "TimeoutError") return false;
    try { return host.pid > 0 && process.kill(host.pid, 0); } catch { return false; } // it still starts, or another program has its port
  });
}

/** Run host.mjs in the background. The caller waits until it answers. */
export async function startHost(dataDir, port) {
  const args = [path.resolve(dataDir), String(port)];
  mkdirSync(args[0], { recursive: true });
  if (process.platform === "win32") {
    const command = [process.execPath, here("./start.mjs"), ...args].map(part => '"' + part + '"').join(" ");
    if (await succeeds(spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(WMI, "utf16le").toString("base64")],
      { env: { ...process.env, LH_T3_START: command }, windowsHide: true, stdio: "ignore" }))) return;
  } else if (process.platform === "linux") {
    if (await succeeds(spawn("systemd-run", ["--user", "--quiet", "--collect", "--service-type=exec", ...Object.keys(process.env).filter(name => /^\w+$/.test(name)).map(name => "--setenv=" + name),
      process.execPath, here("./start.mjs"), ...args, "--stay"], { stdio: "ignore" }))) return;
  }
  // On macOS, and wherever the way above is missing. The extra step leaves host.mjs without a parent.
  spawn(process.execPath, [here("./start.mjs"), ...args], { detached: true, windowsHide: true, stdio: "ignore" }).unref();
}

if (process.argv[1] && path.resolve(process.argv[1]) === here("./start.mjs")) {
  const [dataDir, port, stay] = process.argv.slice(2);
  const log = openSync(path.join(dataDir, "t3-host.log"), "a");
  // The original code finds its own files from the current folder, but T3 uses the thread's folder.
  const host = spawn(process.execPath, [here("./host.mjs"), dataDir, port], { cwd: here("../../"), detached: !stay, windowsHide: true, stdio: ["ignore", log, log] });
  closeSync(log);
  if (!stay) host.unref();
}
