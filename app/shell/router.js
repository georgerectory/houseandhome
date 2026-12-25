// router.js - where the reader is, from the address after the #.
import { signal } from '../vendor/ui.js';

const read = () => { const raw = location.hash.replace(/^#\/?/, ''); const [path, query = ''] = raw.split('?'); const parts = path.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } }); return { id: parts[0] ?? 'today', rest: parts.slice(1), query: Object.fromEntries(new URLSearchParams(query)), path: `#/${path}` }; };
export const route = signal(read());
const kept = new Map(); let shown = location.hash; let back = false;
addEventListener('popstate', () => { back = true; });
addEventListener('hashchange', () => {
  kept.set(shown, scrollY); const before = route.value; shown = location.hash; route.value = read(); const same = before.id === route.value.id && before.rest[0] === route.value.rest[0];
  const y = back && kept.has(shown) ? kept.get(shown) : null; back = false;
  requestAnimationFrame(() => { if (same) return; scrollTo(0, y ?? 0); if (y === null) document.querySelector('.app__main h1')?.focus({ preventScroll: true }); });
});
export const go = (path) => { location.hash = path; };
export const link = (id, ...rest) => `#/${[id, ...rest].map(encodeURIComponent).join('/')}`;
/** Change what is after the ? without adding a step to Back. */
export function setQuery(changes) { const q = { ...route.value.query, ...changes }; for (const k of Object.keys(q)) if (q[k] === null || q[k] === undefined || q[k] === '') delete q[k]; const s = new URLSearchParams(q).toString(); history.replaceState(history.state, '', `${route.value.path}${s ? `?${s}` : ''}`); shown = location.hash; route.value = read(); }
