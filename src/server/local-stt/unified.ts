import { createHash } from "node:crypto";
import { createReadStream, promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { LocalSttModelSpec } from "./model.ts";

export const UNIFIED = {
	id: "parakeet-unified-en-0.6b-Q8_0",
	label: "Parakeet Unified English 0.6B",
	repo: "handy-computer/parakeet-unified-en-0.6b-gguf",
	revision: "7e948f21b7bdbac698d3318db9d350f1096f3b6c",
	files: [{
		name: "parakeet-unified-en-0.6b-Q8_0.gguf",
		size: 731357568,
		sha256: "4b50b6dd862bf6e346929aaf4f5eaacec003bfa3f56462d6c874b41ef2f38795",
	}],
} as const satisfies LocalSttModelSpec;

// The T3 directory is never passed to the managed downloader or remover.
// Share one streaming hash between concurrent polls until the file changes.
export function sharedModelLookup(
	dir = path.join(/* turbopackIgnore: true */ os.homedir(), ".t3", "userdata", "speech", "models"),
	file: LocalSttModelSpec["files"][number] = UNIFIED.files[0],
) {
	const target = path.join(dir, file.name);
	async function identity() {
		const stat = await fs.lstat(target, { bigint: true });
		if (!stat.isFile() || stat.size !== BigInt(file.size)) return null;
		return [stat.dev, stat.ino, stat.mtimeNs, stat.ctimeNs].join(":");
	}
	async function verify(key: string) {
		const hash = createHash("sha256");
		for await (const chunk of createReadStream(target)) hash.update(chunk);
		return hash.digest("hex") === file.sha256 && await identity() === key ? target : null;
	}
	let cached: { key: string; result: Promise<string | null> } | undefined;
	return async () => {
		try {
			const key = await identity();
			if (!key) return null;
			if (cached?.key !== key) cached = { key, result: verify(key) };
			return await cached.result;
		} catch {
			cached = undefined;
			return null;
		}
	};
}
