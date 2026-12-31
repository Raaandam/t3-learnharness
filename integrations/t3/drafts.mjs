import { writeFileSync, renameSync } from "node:fs";
import { z } from "zod";
import { readRecord } from "./relay.mjs";

const draft = z.object({
  chatId: z.string().regex(/^chat_[\w-]+$/),
  question: z.string(),
  edited: z.number().finite(),
  readingThinking: z.string().optional(),
  form: z.object({
    selection: z.object({
      selected: z.array(z.number().int().nonnegative()),
      otherSelected: z.boolean(),
      dontKnow: z.boolean(),
    }),
    confidenceIndex: z.number().int().nonnegative(),
    text: z.string(), thinking: z.string(), other: z.string(),
  }).optional(),
});

// Keep unfinished answers out of lesson history and model context.
export function questionDrafts(file, pending, confidenceCount) {
  const saved = new Map(Object.entries(readRecord(file)));
  const flush = () => {
    writeFileSync(file + ".tmp", JSON.stringify(Object.fromEntries(saved)), { mode: 0o600 });
    renameSync(file + ".tmp", file);
  };
  const matches = entry => {
    const call = pending(entry.chatId);
    return call?.key === entry.question && (!entry.form ||
      (entry.form.confidenceIndex < confidenceCount &&
       entry.form.selection.selected.every(i => i < (call.input?.options?.length ?? 0))));
  };
  return {
    read(chatId) {
      if (!saved.has(chatId)) return;
      const entry = draft.safeParse(saved.get(chatId));
      if (entry.success && entry.data.chatId === chatId && matches(entry.data)) return entry.data;
      saved.delete(chatId);
      flush();
    },
    save(body) {
      const result = draft.safeParse(body);
      if (!result.success || !matches(result.data)) return false;
      const entry = result.data;
      const prior = saved.get(entry.chatId);
      if (prior?.question === entry.question && prior.edited >= entry.edited) return true;
      saved.set(entry.chatId, entry);
      flush();
      return true;
    },
  };
}
