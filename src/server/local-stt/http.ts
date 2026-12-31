import { sharedModelLookup, UNIFIED } from "./unified.ts";
import { isLocalDictationEngine, type LocalDictationEngine } from "../../core/dictation.ts";
import path from "node:path";
import { DICTATION_MODELS_DIR } from "../../../config.ts";
import type { LocalSttStatus } from "../../core/local-stt.ts";
import { createLocalSttModel, PARAKEET_V3, type LocalSttModel } from "./model.ts";
import { createLocalTranscriber, type LocalTranscriber } from "./runtime.ts";

export interface LocalSttDeps {
	model: LocalSttModel;
	transcriber: LocalTranscriber;
	shared?: () => Promise<string | null>;
	removal?: Promise<void>;
}

// The gate and child must be shared across route bundles and dev reloads.
function localSttDeps(engine: LocalDictationEngine = "parakeet"): LocalSttDeps {
	const key = Symbol.for("learnharness.localStt." + engine);
	const spec = engine === "parakeet" ? PARAKEET_V3 : UNIFIED;
	const store = globalThis as unknown as Record<symbol, LocalSttDeps | undefined>;
	return (store[key] ??= {
		model: createLocalSttModel({ spec, dir: path.join(/* turbopackIgnore: true */ DICTATION_MODELS_DIR, spec.id) }),
		transcriber: createLocalTranscriber(),
		shared: engine === "parakeet-unified" ? sharedModelLookup() : undefined,
	});
}

const headers = { "Cache-Control": "no-store" };

export async function localModelRequest(request: Request, injected?: LocalSttDeps): Promise<Response> {
	const engine = new URL(request.url).searchParams.get("engine") ?? "parakeet";
	if (!isLocalDictationEngine(engine)) return Response.json({ error: "Unknown local model" }, { status: 400, headers });
	const deps = injected ?? localSttDeps(engine);
	// A managed installation stays visible so its owner can always remove it.
	const state = deps.model.status();
	if (state.state === "missing" && await deps.shared?.() && deps.model.status().state === "missing") {
		const { id, label } = deps.model.spec;
		const status: LocalSttStatus = { model: { id, label, state: "ready", shared: true, totalBytes: state.totalBytes } };
		return Response.json(status, { headers });
	}
	if (request.method === "POST") return localSttDownloadResponse(deps);
	if (request.method === "DELETE") return localSttRemoveResponse(deps);
	return localSttStatusResponse(deps);
}

export function localSttStatusResponse(deps: LocalSttDeps = localSttDeps()): Response {
	const status: LocalSttStatus = { model: { ...deps.model.status(), id: deps.model.spec.id, label: deps.model.spec.label } };
	return Response.json(status, { headers });
}

/** Only the explicit model-download action starts network I/O. */
export function localSttDownloadResponse(deps: LocalSttDeps = localSttDeps()): Response {
	if (deps.removal) return Response.json({ error: "Model removal is in progress" }, { status: 409, headers });
	// Errors and progress are exposed in model status, not this response.
	deps.model.download().catch(() => {});
	return localSttStatusResponse(deps);
}

/** Fence admission before waiting for worker exit and pending download cleanup. */
export async function localSttRemoveResponse(deps: LocalSttDeps = localSttDeps()): Promise<Response> {
	deps.removal ??= (async () => {
		await deps.transcriber.stop();
		await deps.model.remove();
	})().finally(() => { deps.removal = undefined; });
	try {
		await deps.removal;
		return localSttStatusResponse(deps);
	} catch {
		return Response.json({ error: "Could not remove the on-device speech model" }, { status: 500, headers });
	}
}

export async function transcribeParakeet(pcm: Uint8Array, signal: AbortSignal, deps: LocalSttDeps = localSttDeps()): Promise<string> {
	signal.throwIfAborted();
	if (deps.removal) throw new Error("Model removal is in progress");
	const managed = deps.model.directory();
	const dir = managed && deps.shared ? path.join(managed, deps.model.spec.files[0]!.name) : managed ?? await deps.shared?.();
	signal.throwIfAborted();
	if (deps.removal) throw new Error("Model removal is in progress");
	if (!dir) throw new Error("The on-device speech model is not downloaded");
	return deps.transcriber.transcribe(dir, pcm, signal);
}

export function transcribeLocal(pcm: Uint8Array, signal: AbortSignal, engine: LocalDictationEngine) {
	return transcribeParakeet(pcm, signal, localSttDeps(engine));
}
