// well.js - which of the house's things are not well: gone quiet, did not
// do as asked, or about to run out of battery.
import { HOUR } from '../kernel/time.js';

/** Mains things report every few minutes; a battery one may sleep a day. */
const PATIENCE = { mains: 3 * HOUR, battery: 26 * HOUR };
/** Fitted things that have gone quiet, or have never spoken. */
export const silent = (devices, state, t) => devices.filter((d) => { if (d.status !== 'in_use') return false; const s = state(d.id); if (!s?.heard || s.online === false) return true; return d.source !== 'simulated' && t - s.heard > (d.battery ? PATIENCE.battery : PATIENCE.mains); });
/** Things whose latest instruction did not happen. */
export function undone(commands) { const last = new Map(); for (const c of commands) last.set(c.device, c); return [...last.values()].filter((c) => c.stage === 'failed').sort((a, b) => b.at - a.at); }
/** The next batteries to go, lowest first. */
export const batteries = (devices, state, under = 30) => devices.filter((d) => d.battery && d.status === 'in_use').map((d) => ({ device: d, level: state(d.id)?.battery })).filter((x) => Number.isFinite(x.level) && x.level <= under).map((x) => ({ ...x, level: Math.round(x.level) })).sort((a, b) => a.level - b.level);
/** A battery this low is worth changing the next time you pass. */
export const LOW = 12;
/** Names in a sentence: "one", "one and another", "one, another and 2 more". */
export const naming = (names, most = 2) => (names.length <= most ? names.join(' and ') : names.length === most + 1 ? `${names.slice(0, most).join(', ')} and ${names[most]}` : `${names.slice(0, most).join(', ')} and ${names.length - most} more`);
