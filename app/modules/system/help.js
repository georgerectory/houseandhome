// help.js - what is not well, and what a copy of everything holds.
import { HOUR } from '../../kernel/time.js';

/** Mains things report every few minutes; a battery one may sleep a day. */
const PATIENCE = { mains: 3 * HOUR, battery: 26 * HOUR };
/** Fitted things that have gone quiet, or have never spoken. */
export const silent = (devices, state, t) => devices.filter((d) => { if (d.status !== 'in_use') return false; const s = state(d.id); if (!s?.heard || s.online === false) return true; return d.source !== 'simulated' && t - s.heard > (d.battery ? PATIENCE.battery : PATIENCE.mains); });
/** Things whose latest instruction did not happen. */
export function undone(commands) { const last = new Map(); for (const c of commands) last.set(c.device, c); return [...last.values()].filter((c) => c.stage === 'failed').sort((a, b) => b.at - a.at); }
/** The next batteries to go, lowest first. */
export const batteries = (devices, state, under = 30) => devices.filter((d) => d.battery && d.status === 'in_use').map((d) => ({ device: d, level: state(d.id)?.battery })).filter((x) => Number.isFinite(x.level) && x.level <= under).map((x) => ({ ...x, level: Math.round(x.level) })).sort((a, b) => a.level - b.level);

/** Where one screen's facts come from: live, simulated, example, planned. */
export function comesFrom(place, { feed, example, source, line = null }) { if (place === 'house') return line?.state === 'planned' || !feed ? 'planned' : feed === 'hub' && !example ? 'live' : 'simulated'; return source === 'live' ? 'live' : 'example'; }
/** What most of a list is, so only the exceptions need marking. */
export const mostly = (list) => { const n = {}; for (const x of list) n[x] = (n[x] ?? 0) + 1; return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null; };

/** The file a copy is saved as, and what is in it. */
export const copyName = (today, source) => `house-and-home-${today}${source === 'example' ? '-example' : ''}.json`;
export const copyOf = (lists, { at, version, source, missing = {}, waiting = 0 }) => ({ whole: !Object.keys(missing).length, ...(Object.keys(missing).length ? { missing } : {}), ...(waiting ? { waiting } : {}), made: new Date(at).toISOString(), version, source, note: 'Presents and goals that are private to somebody else are never in a copy.', counts: Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.length])), lists });
