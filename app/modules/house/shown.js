// shown.js - what has been hidden from the drawing. Remembered on this
// device: it is how somebody likes to look at the house, not a fact about
// it. A thing that is new, or not known here, is shown.
import { signal, computed } from '../../vendor/ui.js';
import * as prefs from '../../data/prefs.js';

const KEY = 'hh-hidden'; const read = () => { try { const v = JSON.parse(prefs.get(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; } };
/** Ids of things, and of parts of the house written `part:roof`. */
export const hidden = signal(new Set(read()));
export const hiddenThings = computed(() => new Set([...hidden.value].filter((x) => !x.startsWith('part:'))));
export const hiddenParts = computed(() => new Set([...hidden.value].filter((x) => x.startsWith('part:')).map((x) => x.slice(5))));
const keep = (set) => { hidden.value = set; prefs.set(KEY, set.size ? JSON.stringify([...set]) : null); };

/** How much of these is showing: 'all', 'some' or 'none'. */
export function showing(ids, set = hidden.value) { const n = ids.filter((id) => !set.has(id)).length; return n === ids.length ? 'all' : n ? 'some' : 'none'; }
/** Show or hide them. Left to itself: if any of them is hidden, show. */
export function show(ids, on = showing(ids) !== 'all') { const set = new Set(hidden.value); for (const id of ids) if (on) set.delete(id); else set.add(id); keep(set); }
/** These, and nothing else that could be hidden. */
export function only(ids, every) { const want = new Set(ids); const set = new Set(hidden.value); for (const id of every) if (want.has(id)) set.delete(id); else set.add(id); keep(set); }
