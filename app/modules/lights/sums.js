// sums.js - what is lit, what was forgotten, and what it comes to.
import { MIN, DAY } from '../../kernel/time.js';
import { spells, together, lasted } from '../../domain/spells.js';
import { isActive } from '../../kernel/capabilities.js';

export const LIGHTS = ['ceiling_light', 'lamp', 'strip_light', 'outdoor_light'];
export const pence = (v) => (v < 0.995 ? `${+(v * 100).toFixed(v < 0.0995 ? 1 : 0)}p` : `\u00a3${v.toFixed(2)}`);

/** Lights that have burned for nobody for `quiet` minutes: on, and the
 *  room still. `from` is when that began, whichever came second. */
export function leftOn(house, t, state = house.state, quiet = 15) {
  return house.devices.filter((d) => LIGHTS.includes(d.kind) && d.room && d.status === 'in_use' && state(d.id)?.on).map((d) => {
    const s = house.devices.find((x) => x.kind === 'motion' && x.room === d.room && x.status === 'in_use'); const m = s && state(s.id); if (!m || m.motion || m.lastMotion === null) return null;
    const on = spells(house.events, d.id, t - DAY, t, true).at(-1); const from = Math.max(m.lastMotion, on?.since ?? on?.from ?? 0); return t - from < quiet * MIN ? null : { device: d, from };
  }).filter(Boolean);
}
/** Each room's lights over the last day, as one line. */
export function litLines(house, rooms, t) {
  return rooms.map((r) => { const run = together(house.devices.filter((d) => LIGHTS.includes(d.kind) && d.status === 'in_use' && d.room === r.id).flatMap((d) => spells(house.events, d.id, t - DAY, t, isActive(d, house.state(d.id))))); return { ...r, spells: run, minutes: lasted(run) / MIN }; });
}
/** Electricity these used on one day, in kWh. */
export const usedOn = (history, devices, key) => devices.reduce((a, d) => a + (history.daily(`device:${d.id}`).get(key) ?? 0), 0);
