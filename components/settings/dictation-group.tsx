"use client";

import { useEffect, useState, type RefObject } from "react";
import { isLocalDictationEngine, type AuthKeyStatus, type DictationEngineId } from "@/src/core";
import { DictationLanguageSetting } from "@/components/dictation-language";
import { DICTATION_KEY_IDS } from "@/components/dictation-engines";
import { CustomDictationSettings, DictationEngineSetting, GroqDictationModelSetting, ParakeetDictationSettings } from "./dictation-settings";
import { windowsMicrophone, microphoneUrl } from "../windows-microphone";
import { SettingsGroup, SettingsRow } from "./controls";
import { KeyTableRow } from "./key-table-row";

const KEY_ROWS = [
	{ engine: "deepgram", id: DICTATION_KEY_IDS.deepgram, row: "DEEPGRAM_API_KEY", label: "Deepgram API key", testid: "key-deepgram_api_key" },
	{ engine: "openai", id: DICTATION_KEY_IDS.openai, row: "dictation:OPENAI_API_KEY", label: "OpenAI API key", testid: "dictation-key-openai" },
	{ engine: "groq", id: DICTATION_KEY_IDS.groq, row: "dictation:GROQ_API_KEY", label: "Groq API key", testid: "dictation-key-groq" },
] as const;
const CUSTOM_ROW = "dictation:custom";
export const isDictationEditor = (row: string | null) => row === CUSTOM_ROW || KEY_ROWS.some(item => item.row === row);
export const dictationKeyForRow = (row: string | null) => KEY_ROWS.find(item => item.row === row)?.id;
export const dictationEditorTrigger = (row: string) => row === CUSTOM_ROW ? "dictation-custom-editor-toggle" : `${KEY_ROWS.find(item => item.row === row)?.testid}-field`;
export const dictationRowForEngine = (engine: DictationEngineId | null | undefined) => engine === "custom" ? CUSTOM_ROW : KEY_ROWS.find(item => item.engine === engine)?.row;

function MicrophonePermission() {
	const [allowed, setAllowed] = useState(false);
	const [error, setError] = useState("");
	useEffect(() => {
		if (!windowsMicrophone()) return;
		const controller = new AbortController();
		void fetch(microphoneUrl, { signal: controller.signal }).then(async response => {
			if (!response.ok) throw new Error();
			setAllowed((await response.json()).allowed);
		}).catch(() => { if (!controller.signal.aborted) setError("Could not check microphone access."); });
		return () => controller.abort();
	}, []);
	async function revoke() {
		try {
			if (!(await fetch(microphoneUrl, { method: "DELETE" })).ok) throw new Error();
			setAllowed(false);
			setError("");
		} catch { setError("Could not revoke microphone access."); }
	}
	if (!allowed && !error) return null;
	return <SettingsRow label="Windows microphone" hint={error || "Allowed for T3 lesson cards on this PC"}>
		{allowed && <button type="button" className="text-xs underline" onClick={revoke}>Revoke access</button>}
	</SettingsRow>;
}

/** These are the Settings controls, also available in place during setup. */
export function DictationGroup({ engine, statuses, openRow, toggleEditor, foldEditor, saveKey, deleteKey, engineFocus, onLocalModelReady, setup }: {
	engine: DictationEngineId | null | undefined;
	statuses: readonly AuthKeyStatus[] | null;
	openRow: string | null;
	toggleEditor: (row: string) => void;
	foldEditor: (row: string) => void;
	saveKey: (id: string, value: string) => Promise<string | null>;
	deleteKey: (id: string) => Promise<string | null>;
	engineFocus?: RefObject<HTMLButtonElement | null>;
	onLocalModelReady?: (ready: boolean) => void;
	setup?: boolean;
}) {
	const body = <>
		<DictationEngineSetting focusRef={engineFocus} />
		<MicrophonePermission />
		{statuses && KEY_ROWS.map(item => {
			const status = statuses.find(value => value.id === item.id) ?? { id: item.id, info: null, present: false, masked: null, source: "none" as const, shadowedByEnv: false };
			return <KeyTableRow key={item.row} visible={engine === item.engine}
				label={status.info?.label ?? item.label} docsUrl={status.info?.docsUrl} status={status}
				expanded={openRow === item.row} onToggle={() => toggleEditor(item.row)}
				onSave={value => saveKey(item.id, value)}
				onCancel={() => foldEditor(item.row)} onDelete={() => deleteKey(item.id)} testid={item.testid}
			/>;
		})}
		<CustomDictationSettings shown={engine === "custom"} expanded={openRow === CUSTOM_ROW}
			onToggle={() => toggleEditor(CUSTOM_ROW)} onFold={() => foldEditor(CUSTOM_ROW)} />
		{isLocalDictationEngine(engine) ? <ParakeetDictationSettings key={engine} engine={engine} onReadyChange={onLocalModelReady} /> : engine != null && <>
			{engine === "groq" && <GroqDictationModelSetting />}
			<DictationLanguageSetting />
			{engine === "deepgram" && statuses && !statuses.some(status => status.id === DICTATION_KEY_IDS.deepgram && status.source === "env") && <p data-testid="dictation-setup-hint" className="px-1 text-[11px] leading-relaxed text-muted-foreground/70">
				Create a <a href="https://console.deepgram.com/" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">Deepgram API key</a> with the Member role or higher, then add it above.
			</p>}
			{(engine === "openai" || engine === "groq") && <p className="text-[11px] text-muted-foreground/70">Audio is sent to {engine === "openai" ? "OpenAI" : "Groq"} using your API key.</p>}
		</>}
	</>;
	return setup ? <div data-testid="group-dictation" className="flex flex-col gap-2">{body}</div>
		: <SettingsGroup label="Dictation" testid="group-dictation">{body}</SettingsGroup>;
}
