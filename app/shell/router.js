// router.js - where the reader is, from the address after the #.
import { signal } from '../vendor/ui.js';

const read = () => { const raw = location.hash.replace(/^#\/?/, ''); const [path, query = ''] = raw.split('?'); const parts = path.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } }); return { id: parts[0] ?? 'today', rest: parts.slice(1), query: Object.fromEntries(new URLSearchParams(query)), path: `#/${path}` }; };
export const route = signal(read());
// Every step of the history is numbered as it is made, so a step that has
// its number already is one gone back to, and nothing else is.
const kept = new Map(); let steps = 0; let step = history.state?.step ?? null; const mark = () => { steps = Math.max(steps, step ?? 0) + 1; step = steps; history.replaceState({ ...history.state, step }, ''); }; if (step === null) mark();
addEventListener('hashchange', () => {
  kept.set(step, scrollY); const before = route.value; const back = !!history.state?.step; if (back) step = history.state.step; else mark(); route.value = read(); const same = before.id === route.value.id && before.rest[0] === route.value.rest[0];
  const y = back && kept.has(step) ? kept.get(step) : null;
  if (!same) requestAnimationFrame(() => { scrollTo(0, y ?? 0); land(route.value.path, y); });
});
/** A screen arrives a moment after its address. Once its title is there
 *  it takes the focus, which is what tells somebody who is listening where
 *  they are; coming back goes to where they were on it. */
function land(path, y, tries = 40) {
  if (route.value.path !== path || (y !== null && Math.abs(scrollY - y) < 2)) return; const h = document.querySelector(`.screen[data-screen="${CSS.escape(route.value.id)}"] h1`); const tall = document.documentElement.scrollHeight - innerHeight;
  if (h && (y === null || tall >= y || !tries)) { if (y === null) { if (document.activeElement === document.body || !document.activeElement?.isConnected || document.activeElement.closest('.block, .places, .app__main')) h.focus({ preventScroll: true }); } else if (scrollY < 2) scrollTo(0, y); } else if (tries) setTimeout(land, 50, path, y, tries - 1);
}
export const go = (path) => { location.hash = path; };
export const link = (id, ...rest) => `#/${[id, ...rest].map(encodeURIComponent).join('/')}`;
/** Change what is after the ?. It adds no step to Back, unless it is
 *  going in somewhere that Back should come out of again. */
export function setQuery(changes, into = false) { const q = { ...route.value.query, ...changes }; for (const k of Object.keys(q)) if (q[k] === null || q[k] === undefined || q[k] === '') delete q[k]; const s = new URLSearchParams(q).toString(); const to = `${route.value.path}${s ? `?${s}` : ''}`; if (into) { location.hash = to; return; } history.replaceState(history.state, '', to); route.value = read(); }
