import { fork } from "node:child_process";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

function launch() {
  return fork(new URL("./windows-mic.mjs", import.meta.url), [], {
    windowsHide: true, serialization: "advanced", execArgv: [], stdio: ["ignore", "ignore", "ignore", "ipc"],
  });
}

export function microphone(dataDir, spawn = launch) {
  const permission = path.join(dataDir, "t3-microphone.allowed");
  let active;
  return function handle(req, res, client, cors) {
    const reply = (status, body) => {
      res.writeHead(status, { ...cors, "cache-control": "no-store", "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    const allowed = existsSync(permission);
    if (req.method === "GET") return reply(200, { allowed });
    if (req.method === "DELETE") {
      rmSync(permission, { force: true });
      active?.abort();
      return reply(200, { allowed: false });
    }
    const id = req.headers["x-lh-recording"];
    if (!client || !/^[a-f0-9-]{36}$/.test(id)) return reply(400, {});
    if (req.method === "PUT") {
      if (active?.id !== id || active.client !== client) return reply(404, {});
      active.stop();
      return reply(200, {});
    }
    if (req.method !== "POST") return reply(405, {});
    if (active) return reply(409, { error: "Another lesson is using the microphone." });

    const child = spawn();
    let finished = false, stopping = false;
    let deadline = setTimeout(() => abort("Microphone permission timed out."), 90_000);
    function end() {
      finished = true;
      clearTimeout(deadline);
      active = undefined;
      child.kill();
    }
    function abort(error = "Windows could not record audio. Check microphone access for desktop apps.") {
      if (finished) return;
      end();
      if (res.destroyed) return;
      if (res.headersSent) res.destroy();
      else reply(403, { error });
    }
    function stop() {
      if (finished || stopping) return;
      stopping = true;
      clearTimeout(deadline);
      deadline = setTimeout(abort, 3000);
      child.send("stop");
    }
    active = { client, id, abort, stop };
    res.once("close", () => abort());
    child.on("error", () => abort());
    child.once("exit", () => abort());
    child.on("message", message => {
      if (finished) return;
      if (message === "denied") return abort("Microphone permission declined.");
      if (message === "allowed") {
        try { writeFileSync(permission, "allowed", { mode: 0o600 }); }
        catch { abort("Could not save microphone permission."); }
      } else if (message === "ready") {
        clearTimeout(deadline);
        deadline = setTimeout(stop, 600_000);
        res.writeHead(200, { ...cors, "cache-control": "no-store", "content-type": "application/octet-stream" });
        res.flushHeaders();
      } else if (message === "done") {
        end();
        res.end();
      } else if (Buffer.isBuffer(message) && res.headersSent) {
        if (res.writableLength > 320000) return abort();
        res.write(message);
      }
    });
    child.send(allowed ? "start" : "ask");
  };
}
