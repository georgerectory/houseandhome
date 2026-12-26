// router.js - where the reader is, from the address after the #.
import { signal } from '../vendor/ui.js';

const read = () => { const raw = location.hash.replace(/^#\/?/, ''); const [path, query = ''] = raw.split('?'); const parts = path.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } }); return { id: parts[0] ?? 'today', rest: parts.slice(1), query: Object.fromEntries(new URLSearchParams(query)), path: `#/${path}` }; };
export const route = signal(read());
const kept = new Map(); let shown = location.hash; let back = false;
addEventListener('popstate', () => { back = true; });
addEventListener('hashchange', () => {
  kept.set(shown, scrollY); const before = route.value; shown = location.hash; route.value = read(); const same = before.id === route.value.id && before.rest[0] === route.value.rest[0];
  const y = back && kept.has(shown) ? kept.get(shown) : null; back = false;
  if (!same) requestAnimationFrame(() => { scrollTo(0, y ?? 0); land(route.value.path, y); });
});
/** A screen arrives a moment after its address. Once its title is there
 *  it takes the focus, which is what tells somebody who is listening where
 *  they are; coming back goes to where they were on it. */
function land(path, y, tries = 40) {
  if (route.value.path !== path || (y !== null && Math.abs(scrollY - y) < 2)) return; const h = document.querySelector(`.screen[data-screen="${CSS.escape(route.value.id)}"] h1`); const tall = document.documentElement.scrollHeight - innerHeight;
  if (h && (y === null || tall >= y || !tries)) { if (y === null) { if (document.activeElement === document.body || !document.activeElement?.isConnected || document.activeElement.closest('.places, .app__main')) h.focus({ preventScroll: true }); } else if (scrollY < 2) scrollTo(0, y); } else if (tries) setTimeout(land, 50, path, y, tries - 1);
}
export const go = (path) => { location.hash = path; };
export const link = (id, ...rest) => `#/${[id, ...rest].map(encodeURIComponent).join('/')}`;
/** Change what is after the ? without adding a step to Back. */
export function setQuery(changes) { const q = { ...route.value.query, ...changes }; for (const k of Object.keys(q)) if (q[k] === null || q[k] === undefined || q[k] === '') delete q[k]; const s = new URLSearchParams(q).toString(); history.replaceState(history.state, '', `${route.value.path}${s ? `?${s}` : ''}`); shown = location.hash; route.value = read(); }
