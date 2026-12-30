import { useEffect, useRef, useState } from "react";
import { GraphCanvasRenderer, CLUSTER_LIGHTNESS } from "../../components/graph-canvas.ts";
import { DEFAULT_RENDER_SETTINGS } from "../../src/core/render-settings.ts";
import { incrementalLayout } from "../../src/core/layout.ts";

export function KnowledgeMap({ read }) {
  const canvas = useRef(null);
  const renderer = useRef(null);
  const [snapshot, setSnapshot] = useState(null);
  const [selected, select] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    read().then(result => { if (active) setSnapshot(result); }).catch(e => setError(e.message));
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!snapshot?.nodes.length) return;
    const { nodes, edges, logicalEdges, impLinks, clusters } = snapshot;
    const points = incrementalLayout(nodes, edges, new Map(Object.entries(snapshot.positions ?? {})));
    const dark = document.documentElement.classList.contains("dark");
    const graph = new GraphCanvasRenderer(canvas.current, {
      onSelect(id) { select(nodes.find(n => n.id === id)); },
      onStageClick() { select(null); }, onCameraMove() {}, onContext() {}, onCommit() {},
    });
    renderer.current = graph;
    graph.setSettings(DEFAULT_RENDER_SETTINGS);
    graph.setData({
      nodes: nodes.map(n => ({ id: n.id, ...points.get(n.id), label: n.name })),
      edges, logicalEdges, impLinks, clusters,
      colors: { node: dark ? "#b2ceff" : "#264b84", edge: "#8292a8",
        label: dark ? "#d0d9e8" : "#38465a", hoverText: dark ? "#ffffff" : "#121922",
        clusterLightness: CLUSTER_LIGHTNESS[dark ? "dark" : "light"] },
      fontFamily: getComputedStyle(document.body).fontFamily,
    });
    return () => { graph.destroy(); renderer.current = null; };
  }, [snapshot]);
  if (error) return <p role="alert">{error}</p>;
  if (!snapshot) return <p>Loading the knowledge graph...</p>;
  if (!snapshot.nodes.length) return <p>No propositions recorded in the test profile yet.</p>;
  const label = id => snapshot.nodes.find(n => n.id === id)?.name;
  return <section className="space-y-2 text-sm">
    <button className="underline" onClick={() => renderer.current?.fit()}>Fit graph</button>
    <div className="relative h-72"><canvas ref={canvas} className="h-full w-full" aria-label="Knowledge graph" /></div>
    <select aria-label="Inspect a proposition" value={selected?.id ?? ""}
      onChange={e => select(snapshot.nodes.find(n => n.id === e.target.value))}>
      <option value="">Inspect a proposition</option>
      {snapshot.propositions.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
    </select>
    {selected && <article><b>{selected.name}</b><p>{selected.statement}</p>
      {selected.provenance.map(p => snapshot.sessions[p.chatId]).filter(Boolean).join(", ")}</article>}
    <details><summary>Reasoning chains</summary>
      {snapshot.chains.map(c => <p key={c.id}>{c.premises.map(label).join(" + ")} → {label(c.conclusion)}</p>)}
    </details>
  </section>;
}
