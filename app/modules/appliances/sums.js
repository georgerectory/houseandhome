// sums.js - when each machine ran, and what one go of it comes to.
import { DAY, addDays, atClock, dateKey } from '../../kernel/time.js';
import { isActive } from '../../kernel/capabilities.js';
import { spells } from '../../domain/spells.js';

/** The full days, newest last, that the record of events reaches back
 *  over: at most `n`, and never today, which is not finished. */
export function fullDays(house, t, n = 7) {
  const first = house.events[0]?.at ?? t; const today = dateKey(t);
  return Array.from({ length: n }, (_, i) => addDays(today, i - n)).filter((k) => atClock(k, 0) >= first);
}
/** Each go in the last week, oldest first. One still running is marked. */
export const goes = (house, d, t, state = house.state) => spells(house.events, d.id, t - 7 * DAY, t, isActive(d, state(d.id)));

/**
 * One device over the full days: { kwh, days, times, each }, in kWh.
 * What it draws doing nothing is taken off before the rest is shared
 * among the times it ran. `each` is null when it did not run, or when it
 * is busy now and so what it draws idle cannot be read.
 */
export function perGo(house, d, t, state = house.state) {
  const keys = fullDays(house, t); if (!keys.length) return { kwh: 0, days: 0, times: 0, each: null };
  const used = house.history.daily(`device:${d.id}`); const kwh = keys.reduce((a, k) => a + (used.get(k) ?? 0), 0);
  const from = atClock(keys[0], 0); const to = atClock(addDays(keys.at(-1), 1), 0); const s = state(d.id); const busy = isActive(d, s);
  const times = spells(house.events, d.id, from, to, busy).filter((x) => !x.cut).length; const idle = busy ? null : ((s?.watts ?? 0) * 24 * keys.length) / 1000;
  return { kwh, days: keys.length, times, each: times && idle !== null && kwh > idle ? (kwh - idle) / times : null };
}
/** A fridge is safe at 5 degrees or below (Food Standards Agency). */
export const fridgeSaid = (s) => (!s?.heard ? 'No reading' : s.open ? 'Door open' : s.temp <= 5 ? 'Cold enough' : 'Too warm. It should be 5\u00b0 or below.');
