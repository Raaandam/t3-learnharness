import type { QuestionDraft } from "../src/core/question-core";

type SavedDraft = {
	chatId: string;
	question: string;
	edited: number;
	readingThinking?: string;
	form?: Omit<NonNullable<QuestionDraft["form"]>, "selection"> & {
		selection: { selected: number[]; otherSelected: boolean; dontKnow: boolean };
	};
};

let current: SavedDraft | undefined;
export function loadLessonDraft(draft?: SavedDraft) {
	current = draft;
}

export function restoreLessonDraft(chatId: string, question: string): QuestionDraft | undefined {
	if (current?.chatId !== chatId || current.question !== question) return;
	const { form, readingThinking } = current;
	return {
		readingThinking,
		form: form && { ...form, selection: { ...form.selection, selected: new Set(form.selection.selected) } },
	};
}

export function saveLessonDraft(chatId: string, question: string, { form, readingThinking }: QuestionDraft) {
	const edited = performance.timeOrigin + performance.now();
	const entry = { chatId, question, edited, readingThinking,
		form: form && { ...form, selection: { ...form.selection, selected: [...form.selection.selected] } },
	};
	current = entry;
	const body = JSON.stringify(entry);
	const write = (keepalive: boolean) => fetch("/__t3/draft", { method: "POST", body, keepalive });
	// Chromium limits the total size of outstanding keepalive requests.
	void write(true).catch(() => current === entry ? write(false) : undefined).then(response => {
		if (response && !response.ok && response.status !== 409) throw new Error("Draft write failed.");
	}).catch(() => {
		if (current === entry) window.dispatchEvent(new Event("lh:draft-save-failed"));
	});
}
