// Stands in for next/link and next/navigation. The card has no address bar, so the current page is kept in memory.
import { useSyncExternalStore } from "react";

const { place, moved } = window.__t3;
const listeners = new Set();
const trail = [];
let current = { href: place, visit: 0 };
function show(href) {
  const url = new URL(href, "http://card");
  current = { href: url.pathname + url.search, visit: current.visit + 1 };
  moved(current.href);
  for (const listener of listeners) listener();
}
export const router = {
  push(href) { trail.push(current.href); show(href); },
  replace: show,
  refresh: () => show(current.href),
  back() { if (trail.length) show(trail.pop()); },
  forward() {}, prefetch() {},
};
export const usePlace = () => useSyncExternalStore(listener => (listeners.add(listener), () => listeners.delete(listener)), () => current);
export const useRouter = () => router;
export const usePathname = () => usePlace().href.split("?")[0];
export const useSearchParams = () => new URLSearchParams(usePlace().href.split("?")[1]);
export default function Link({ href, onClick, prefetch, replace, scroll, ...props }) {
  return <a {...props} href={href} onClick={event => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    event.preventDefault();
    router[replace ? "replace" : "push"](href);
  }} />;
}
