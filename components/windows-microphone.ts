import type { DictationSession } from "./dictation-engines";

export const microphoneUrl = "/__t3/microphone";
export function windowsMicrophone() {
	return typeof window !== "undefined" && (window as Window & { lhWindowsMic?: boolean }).lhWindowsMic === true;
}

export async function recordWindows(session: DictationSession, signal: AbortSignal,
	onReady: (stop: () => void) => void, onLevel: (level: number) => void) {
	const headers = { "x-lh-recording": crypto.randomUUID() };
	const capture = new AbortController();
	const live = AbortSignal.any([signal, capture.signal]);
	const response = await fetch(microphoneUrl, { method: "POST", headers, signal: live });
	if (!response.ok || !response.body) {
		const body = await response.json().catch(() => ({}));
		throw new Error(body.error || "Could not start the Windows microphone.");
	}
	const stream = response.body.getReader();
	onReady(() => {
		void fetch(microphoneUrl, { method: "PUT", headers, signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]) })
			.then(res => { if (!res.ok) capture.abort(); }, () => capture.abort());
	});
	session.connect();
	// HTTP chunks can split a 16-bit sample.
	let tail: number | undefined;
	try {
		for (;;) {
			const { value, done } = await stream.read();
			live.throwIfAborted();
			if (done) break;
			const bytes = new Uint8Array(value.length + (tail === undefined ? 0 : 1));
			if (tail !== undefined) bytes[0] = tail;
			bytes.set(value, bytes.length - value.length);
			tail = bytes.length % 2 ? bytes.at(-1) : undefined;
			const frame = new Int16Array(bytes.buffer, 0, Math.floor(bytes.length / 2));
			if (!frame.length) continue;
			let sum = 0;
			for (const sample of frame) sum += sample * sample;
			onLevel(Math.sqrt(sum / frame.length) / 32768);
			session.push(frame);
		}
		if (tail !== undefined) throw new Error();
		session.finish();
	} catch {
		capture.abort();
		throw new Error("Windows microphone disconnected. Try Dictate again.");
	}
}
