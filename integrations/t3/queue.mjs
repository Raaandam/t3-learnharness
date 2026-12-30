// Background work for lessons. Rows are shared by every MCP process on this profile,
// because T3 may start a separate server process for each subagent.
import { randomUUID } from "node:crypto";
import { graphStore } from "../../src/store/graph.ts";
import { getGraph } from "../../src/core/graph.ts";
import { graphCoverage } from "../../src/store/coverage.ts";
import { batchRuns, coverageOf } from "../../src/core/coverage.ts";
import { FACTORY_SETTINGS } from "../../src/core/settings.ts";
import { buildAbortSteer, buildJobFailureSteer } from "../../src/core/contracts/jobs.ts";
import { requireState } from "./domain.mjs";

const GRAPH = ["extract", "audit"];
const START_MS = 5 * 60_000;
export const SILENT_MS = 10 * 60_000;
const CHUNK = FACTORY_SETTINGS.graph.extractionChunkTokens;

export function workQueue(db, transaction, read) {
  db.exec(`CREATE TABLE IF NOT EXISTS automation (lesson TEXT PRIMARY KEY, client TEXT, active INTEGER, reason TEXT);
    CREATE TABLE IF NOT EXISTS jobs (seq INTEGER PRIMARY KEY, id TEXT UNIQUE, lesson TEXT, kind TEXT, call TEXT,
      input TEXT, status TEXT, run TEXT, touched INTEGER, attempts INTEGER DEFAULT 0, result TEXT);`);
  const one = (sql, ...args) => db.prepare(sql).get(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const setting = lesson => one("SELECT * FROM automation WHERE lesson = ?", lesson);
  const isOn = lesson => setting(lesson)?.active === 1;
  const settle = (job, steer) => run("UPDATE jobs SET status='done', run=NULL, result=? WHERE id=?", JSON.stringify(steer), job.id);
  const steerJob = job => ({ id: job.id, kind: job.kind, toolCallId: job.call });

  /** Stop all work for one lesson. The teacher is told about each specialist job that will not arrive. */
  function stop(lesson, reason, byLearner = false) {
    run("UPDATE automation SET active=0, reason=? WHERE lesson=?", reason, lesson);
    for (const job of all("SELECT * FROM jobs WHERE lesson=? AND status IN ('queued','issued','running')", lesson)) {
      if (GRAPH.includes(job.kind)) run("UPDATE jobs SET status='stopped', run=NULL WHERE id=?", job.id);
      else settle(job, byLearner ? buildAbortSteer(steerJob(job)) : buildJobFailureSteer(steerJob(job), reason));
    }
  }
  function sweep() {
    const now = Date.now();
    run("UPDATE jobs SET status='queued' WHERE status='issued' AND touched < ?", now - START_MS);
    // T3 does not report a cancelled subagent to the server. Silence means it was stopped.
    for (const { lesson } of all("SELECT DISTINCT lesson FROM jobs WHERE status='running' AND touched < ?", now - SILENT_MS)) {
      stop(lesson, "A background worker stopped before it finished.");
    }
  }
  function add(lesson, kind, input, call = null, id = randomUUID()) {
    run("INSERT INTO jobs (id, lesson, kind, call, input, status, touched) VALUES (?,?,?,?,?,'queued',?)",
      id, lesson, kind, call, JSON.stringify(input), Date.now());
    return id;
  }
  const coverage = r => coverageOf(r.messages, graphCoverage.read(), r.id);
  /** The original trigger: queue extraction once enough uncovered teacher prose exists. */
  function considerExtraction(r, minimum = CHUNK) {
    if (!isOn(r.id) || one("SELECT 1 FROM jobs WHERE lesson=? AND kind IN ('extract','audit') AND status IN ('queued','issued','running')", r.id)) return;
    const state = coverage(r);
    if (state.uncovered.length && state.uncoveredTokens >= minimum) {
      add(r.id, "extract", { fps: state.uncovered.map(i => state.slots[i].fp) });
    }
  }
  /** The oldest unprocessed batch of an extraction job. */
  function batchOf(r, fps) {
    const { slots, uncovered } = coverage(r);
    const wanted = new Set(fps);
    return batchRuns(slots, uncovered.filter(i => wanted.has(slots[i].fp)), CHUNK)[0];
  }
  function live(id, token) {
    const job = one("SELECT * FROM jobs WHERE id=?", id);
    requireState(job?.status === "running" && job.run === token && isOn(job.lesson), "This job was stopped. End your task now.");
    return job;
  }

  return {
    add, stop, considerExtraction, batchOf, isOn,
    status(r) {
      sweep();
      const state = coverage(r);
      const jobs = all("SELECT kind, status FROM jobs WHERE lesson=? AND status IN ('queued','issued','running')", r.id);
      const s = setting(r.id);
      return { active: s?.active === 1, reason: s?.reason ?? undefined, jobs, propositions: getGraph(graphStore).nodes.length,
        coveredTokens: state.coveredTokens, uncoveredTokens: state.uncoveredTokens, threshold: CHUNK };
    },
    waiting(lesson) {
      sweep();
      return isOn(lesson) && one("SELECT count(*) AS n FROM jobs WHERE lesson=? AND status='queued'", lesson).n > 0;
    },
    enable: (lesson, client) => run("INSERT OR REPLACE INTO automation VALUES (?,?,1,NULL)", lesson, client),
    /** A lesson resumed through another provider needs a new opt-in. */
    checkClient(lesson, client) {
      if (isOn(lesson) && setting(lesson).client !== client) stop(lesson, "The lesson moved to a different provider.");
    },
    finished: lesson => all("SELECT id, result FROM jobs WHERE lesson=? AND status='done' ORDER BY seq", lesson)
      .map(row => ({ id: row.id, steer: JSON.parse(row.result) })),
    deliver(ids) { for (const id of ids) run("UPDATE jobs SET status='delivered' WHERE id=? AND status='done'", id); },
    issue: lesson => transaction(() => {
      sweep();
      if (!isOn(lesson)) return [];
      const graphBusy = one("SELECT 1 FROM jobs WHERE kind IN ('extract','audit') AND status IN ('issued','running')");
      const jobs = [];
      let graphTaken = !!graphBusy;
      for (const job of all("SELECT * FROM jobs WHERE lesson=? AND status='queued' ORDER BY seq", lesson)) {
        // One graph writer for the whole profile. Every audit sees the previous merge.
        if (GRAPH.includes(job.kind)) { if (graphTaken) continue; graphTaken = true; }
        if (jobs.length === 3) break;
        run("UPDATE jobs SET status='issued', touched=? WHERE id=?", Date.now(), job.id);
        jobs.push(job);
      }
      return jobs;
    }),
    start: (id, client) => transaction(() => {
      sweep();
      const job = one("SELECT * FROM jobs WHERE id=?", id);
      requireState(job && ["queued", "issued"].includes(job.status) && isOn(job.lesson), "This job is not available. End your task now.");
      requireState(setting(job.lesson).client === client, "This job belongs to a different provider. End your task now.");
      const token = randomUUID();
      run("UPDATE jobs SET status='running', run=?, touched=? WHERE id=?", token, Date.now(), id);
      return { ...job, run: token, input: JSON.parse(job.input) };
    }),
    touch(id, token) {
      live(id, token);
      run("UPDATE jobs SET touched=? WHERE id=?", Date.now(), id);
    },
    /** Commit one worker result. Nothing is written if the job was stopped in the meantime. */
    complete: (job, commit) => transaction(async () => {
      live(job.id, job.run);
      const steer = await commit(read(job.lesson));
      if (steer) settle(job, steer);
      else run("UPDATE jobs SET status='delivered', run=NULL WHERE id=?", job.id);
    }),
    /** A quota error, a cancellation or a provider change stops the lesson's automation. Other errors get one retry. */
    fail: (id, lesson, reason, detail) => transaction(() => {
      const job = one("SELECT * FROM jobs WHERE id=? AND lesson=?", id, lesson);
      if (!job || !["issued", "running"].includes(job.status)) return;
      if (reason === "error" && job.attempts === 0) {
        run("UPDATE jobs SET status='queued', run=NULL, attempts=1 WHERE id=?", id);
      } else if (reason === "error" && !GRAPH.includes(job.kind)) settle(job, buildJobFailureSteer(steerJob(job), detail));
      else stop(lesson, { quota: "The provider reported a usage limit.", cancelled: "Background work was cancelled.",
        provider: "The provider or model was unavailable.", error: "Knowledge extraction failed twice." }[reason]);
    }),
  };
}
