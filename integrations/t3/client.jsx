// The original LearnHarness screens for the T3 lesson card.
import { createElement, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { loadLessonDraft } from "@/components/lesson-draft";
import { AppShell, SidebarProvider } from "@/components/sidebar";
import { ActivityProvider } from "@/components/activity-dock";
import { ServerEventsProvider } from "@/components/server-events";
import { AppearanceProvider } from "@/components/settings/appearance";
import { PluginsProvider } from "@/components/plugins";
import { Button } from "@/components/ui/button";
import * as screens from "lh:screens"; // every component the original pages show
import { router, usePlace } from "./next.jsx";

const { boot, tell, again } = window.__t3;
// Without a connection the bar says so by itself.
const post = (...args) => window.__t3.post(...args).catch(() => {});

function draw(node) {
  if (Array.isArray(node)) return node.map(draw);
  if (!node?.type) return node;
  const { children, ...props } = node.props;
  return createElement(screens[node.type], { key: node.key, ...props }, ...[children].flat().map(draw));
}

function Page() {
  const { href, visit } = usePlace();
  const [page, setPage] = useState();
  useEffect(() => {
    let live = true;
    fetch("/__t3/page?path=" + encodeURIComponent(href)).then(res => res.json()).then(next => {
      if (!live) return;
      if (next.redirect) router.replace(next.redirect);
      else {
        loadLessonDraft(next.draft);
        setPage({ ...next, href, visit });
      }
    }).catch(() => live && setPage({ failed: true }));
    return () => { live = false; };
  }, [href, visit]);
  if (!page) return null;
  if (page.failed) return <p className="p-6">This page did not load. <Button variant="outline" size="sm" onClick={router.refresh}>Try again</Button></p>;
  return page.notFound ? <p className="p-6">This page does not exist.</p> : draw(page.page);
}

/** Keeps the card's bar informed. The bar is outside this page, so the original layout stays as it is. */
function CardBar() {
  const { href } = usePlace();
  const [status, setStatus] = useState();
  const [look, setLook] = useState();
  const [failedSave, setFailedSave] = useState(false);
  useEffect(() => {
    const failed = () => setFailedSave(true);
    window.addEventListener("lh:draft-save-failed", failed);
    return () => window.removeEventListener("lh:draft-save-failed", failed);
  }, []);
  const at = useRef();
  at.current = again(href);
  useEffect(() => {
    const events = new EventSource("/__t3/status");
    let failures = 0;
    events.onmessage = ({ data }) => { failures = 0; setStatus(JSON.parse(data)); };
    events.onerror = () => { if (events.readyState === EventSource.CLOSED || ++failures > 2) { events.close(); tell({ learnharness: "lost" }); } };
    const choose = ({ source, data }) => {
      if (source !== parent) return;
      if (data?.learnharness === "background") void post("/__t3/background", { key: data.key, on: data.on });
      if (data?.learnharness === "wake") void post("/__t3/wake", { id: data.id }).then(res => res?.ok ? res.json() : undefined).then(answer => { if (answer?.first) tell({ learnharness: "wake" }); });
      if (data?.learnharness === "panel") void post("/__t3/to-panel", { path: at.current });
    };
    addEventListener("message", choose);
    return () => { events.close(); removeEventListener("message", choose); };
  }, []);
  useEffect(() => { // the bar follows the app's theme
    const observer = new MutationObserver(() => setLook({}));
    observer.observe(document.documentElement, { attributes: true });
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!status) return;
    const { backgroundColor, color, colorScheme } = getComputedStyle(document.body);
    tell({ learnharness: "status", status, lesson: /^\/chat\/(chat_[\w-]+)/.exec(href)?.[1], style: { backgroundColor, color, colorScheme } });
  }, [status, href, look]);
  return failedSave ? <div role="alert" className="fixed top-2 left-2 z-50 rounded bg-background p-2 text-destructive">
    Could not save your draft. Copy it before leaving.
    <button className="ml-2 underline" onClick={() => setFailedSave(false)}>Dismiss</button>
  </div> : null;
}

createRoot(document.querySelector("#root")).render(
  <ServerEventsProvider><PluginsProvider>
    <AppearanceProvider initialAppearance={boot.appearance} initialTheme={boot.theme}><SidebarProvider><ActivityProvider>
      <CardBar />
      <AppShell><Page /></AppShell>
    </ActivityProvider></SidebarProvider></AppearanceProvider>
  </PluginsProvider></ServerEventsProvider>);
