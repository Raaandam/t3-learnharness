// Stands in for next/link and next/navigation. The card has no address bar, so the current page is kept in memory.
import { useSyncExternalStore } from "react";

const { place, moved } = window.__t3;
const listeners = new Set();
const trail = [];
let current = { href: place, visit: 0 };
function show(href) {
  const url = new URL(href, "http://card");
  current = { href: url.pathname + url.search, visit: current.visit + 1 };
  if (url.hash || location.hash) location.replace("#" + url.hash.slice(1)); // a link to a message in a lesson
  moved(current.href);
  for (const listener of listeners) listener();
}
// The build puts this in the place of window.location.pathname.
Object.defineProperty(window.__t3, "path", { get: () => current.href.split("?")[0] });
export const router = {
  push(href) { trail.push(current.href); show(href); },
  replace: show,
  refresh: () => show(current.href),
  back() { if (trail.length) show(trail.pop()); },
  forward() {}, prefetch() {},
};
window.__t3.open = router.push; // for plain links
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
