import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { buildDemoSrcDoc, DemoErrorChip, INITIAL_DEMO_BRIDGE_STATE, reduceDemoBridgeState } from "../../components/artifacts/demo-card";
import { SvgImage } from "../../components/artifacts/svg-image";

function Demo({ title, html }) {
  const frame = useRef(null);
  const [state, receive] = useReducer(reduceDemoBridgeState, INITIAL_DEMO_BRIDGE_STATE);
  const srcDoc = useMemo(() => buildDemoSrcDoc(html), [html]);
  useEffect(() => {
    const listen = event => { if (event.source === frame.current?.contentWindow) receive(event.data); };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);
  return <div className="rounded-xl border bg-card p-3">
    {state.error && <DemoErrorChip title={title} message={state.error} />}
    {/* Scripts only. The demo gets no access to the card or to T3. */}
    <iframe ref={frame} title={title} sandbox="allow-scripts" srcDoc={srcDoc} scrolling="no"
      className="w-full rounded-lg border bg-white" style={{ height: state.height ?? 360 }} />
  </div>;
}
export function Artifact({ item, read }) {
  const [open, setOpen] = useState(item.current);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open || data) return;
    let active = true;
    read(item.id).then(value => { if (active) setData(value); }, e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [open]);
  return <details className="text-sm" open={open} onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>{item.kind === "demo" ? "Demo" : "Figure"}{item.title !== "Figure" && " · " + item.title}</summary>
    {error ? <p role="alert">{error}</p> : !data ? <p>Loading...</p> : data.kind === "demo" ? <Demo {...data} /> :
      <div className="mx-auto w-fit max-w-full overflow-hidden rounded-lg bg-white"><SvgImage svg={data.svg} className="block h-auto max-w-full" /></div>}
  </details>;
}
