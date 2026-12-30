import { createProvider, type Api, type Provider, type SimpleStreamOptions, type StreamFunction } from "@earendil-works/pi-ai";
import type { ModelRole } from "../../config.ts";

/** The T3 Code integration (integrations/t3). A T3 agent takes the place of
 * a model API: every request is handed to `stream`, which waits for the
 * agent's reply. Nothing here is active unless the T3 server installs a host. */
export const T3_PROVIDER = "t3";
export const T3_MODEL = "agent";

/** One background run: a worker, a side question or a compaction. The
 * lesson can't continue without a foreground run, such as a compaction. */
export interface T3Run {
	role?: ModelRole; // plugins have none
	runId: string;
	sourceId?: string;
	foreground?: boolean;
}

export interface T3Host {
	stream: StreamFunction<Api, SimpleStreamOptions>;
	runOpened(run: T3Run): void;
	runClosed(run: T3Run): void;
}

// Route handlers can have separate module instances. They share one host.
const HOST_KEY = Symbol.for("lh.t3-host.v1");
const shared = globalThis as typeof globalThis & { [HOST_KEY]?: T3Host };

export function installT3Host(host: T3Host): void {
	shared[HOST_KEY] = host;
}

export function t3Host(): T3Host | undefined {
	return shared[HOST_KEY];
}

export function createT3Provider(host: T3Host): Provider {
	return createProvider({
		id: T3_PROVIDER,
		name: "T3 Code",
		auth: { apiKey: { name: "T3 Code agent", resolve: async () => ({ auth: {}, source: "T3 Code" }) } },
		models: [{
			id: T3_MODEL,
			name: "T3 agent",
			api: "t3-agent",
			provider: T3_PROVIDER,
			baseUrl: "",
			reasoning: false,
			input: ["text", "image"],
			// Placeholders, not prices. T3 bills through the user's own subscription.
			cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
			// Estimates for when the app shortens a long history. The interface shows no limit.
			contextWindow: 200_000,
			maxTokens: 32_000,
		}],
		api: { stream: host.stream, streamSimple: host.stream },
	});
}
