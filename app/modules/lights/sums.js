// sums.js - what is lit, what was forgotten, and what it comes to.
import { MIN, DAY } from '../../kernel/time.js';
import { spells, together, lasted } from '../../domain/spells.js';
import { isActive, known } from '../../kernel/capabilities.js';

export const LIGHTS = ['ceiling_light', 'lamp', 'strip_light', 'outdoor_light'];
export const pence = (v) => (v < 0.995 ? `${+(v * 100).toFixed(v < 0.0995 ? 1 : 0)}p` : `\u00a3${v.toFixed(2)}`);

/** What a light draws, by its size and how bright it is; null when that
 *  is not known. One that has not said how bright is taken as full. */
export const drawOf = (d, s) => (known(s?.watts) ? s.watts : known(d.watts) ? d.watts * (0.12 + 0.88 * ((s?.level ?? 100) / 100)) : null);
/** Rooms in a few words: "Living room, Outside and 2 more". */
export const sayPlaces = (names, most = 3) => { const all = [...new Set(names)]; const n = all.length > most ? most - 1 : all.length; return `${all.slice(0, n).join(', ')}${all.length > n ? ` and ${all.length - n} more` : ''}`; };
/** Lights that have burned for nobody for `quiet` minutes: on, and the
 *  room still. `from` is when that began, whichever came second. */
export function leftOn(house, t, state = house.state, quiet = 15) {
  return house.devices.filter((d) => LIGHTS.includes(d.kind) && d.room && d.status === 'in_use' && state(d.id)?.on && state(d.id).online !== false).map((d) => {
    const s = house.devices.find((x) => x.kind === 'motion' && x.room === d.room && x.status === 'in_use'); const m = s && state(s.id); if (!m || m.motion !== false || !known(m.lastMotion)) return null;
    const on = spells(house.events, d.id, t - DAY, t, true).at(-1); const from = Math.max(m.lastMotion, on?.since ?? on?.from ?? 0); return t - from < quiet * MIN ? null : { device: d, from };
  }).filter(Boolean);
}
/** Each room's lights over the last day, as one line. */
export function litLines(house, rooms, t) {
  return rooms.map((r) => { const run = together(house.devices.filter((d) => LIGHTS.includes(d.kind) && d.status === 'in_use' && d.room === r.id).flatMap((d) => spells(house.events, d.id, t - DAY, t, isActive(d, house.state(d.id))))); return { ...r, spells: run, minutes: lasted(run) / MIN }; });
}
/** Electricity these used on one day, in kWh. */
export const usedOn = (history, devices, key) => devices.reduce((a, d) => a + (history.daily(`device:${d.id}`).get(key) ?? 0), 0);
