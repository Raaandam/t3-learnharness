import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function createPanelLauncher(root, dataDir, origin) {
  const electron = path.join(root, "node_modules/electron/dist/electron.exe");
  const entry = fileURLToPath(new URL("./panel.cjs", import.meta.url));
  let child;
  const pending = new Map();
  let next = 0;
  function launch() {
    const env = { ...process.env };
    for (const key of ["NODE_OPTIONS", "NODE_PATH", "ELECTRON_RUN_AS_NODE", "ELECTRON_NO_SANDBOX"]) delete env[key];
    const proc = spawn(electron, [entry, origin, "--user-data-dir=" + path.join(dataDir, "t3-window")], {
      env, windowsHide: true, stdio: ["ignore", "ignore", "ignore", "ipc"],
    });
    proc.on("message", ({ id, opened }) => pending.get(id)?.(opened === true));
    const closed = () => {
      if (child !== proc) return;
      child = undefined;
      for (const finish of pending.values()) finish(false);
    };
    proc.on("error", closed);
    proc.once("exit", closed);
    return proc;
  }
  return async (client, page, link) => {
    if (process.platform !== "win32" || !existsSync(electron)) return false;
    child ??= launch();
    const id = ++next;
    return new Promise(resolve => {
      const finish = opened => {
        clearTimeout(timer);
        pending.delete(id);
        resolve(opened);
      };
      const timer = setTimeout(() => finish(false), 20000);
      pending.set(id, finish);
      child.send({ id, key: JSON.stringify([client, page]), link }, error => { if (error) finish(false); });
    });
  };
}
