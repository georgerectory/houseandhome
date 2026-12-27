// energy.js - from watts to pounds, and to what can be done about it.
import { addDays, atClock, DAY, HOUR } from '../kernel/time.js';

const last = (m, n) => [...m].slice(-n);
/** A day's cost in pounds from its meters. A fuel with no price, or that
 *  was not read (null), is left out, never counted as free. */
export const dayCost = ({ kwh = 0, gas = 0, litres = 0 }, t) => ({ ...(kwh !== null && { electricity: kwh * t.electricity.unit + t.electricity.standing }), ...(t.gas && gas !== null && { gas: gas * t.gas.unit + t.gas.standing }), ...(t.water && litres !== null && { water: litres * t.water.perLitre + t.water.standing }) });
/** What a cost leaves out, in words: ", electricity only". */
export const only = (fuels) => (fuels.length === 3 ? '' : `, ${fuels.join(' and ')} only`);
export const sum = (o) => Object.values(o).reduce((a, v) => a + v, 0);

/** Whether the readings cover a day from midnight to midnight. */
export const whole = (history, key, series = ['watts']) => { const from = atClock(key, 0); return series.every((s) => history.range(s, from - HOUR, from + DAY + HOUR).filter(([t, v]) => t >= from && t < from + DAY && v !== null).length >= 92); };
/** Each day's use and cost, oldest first; null where nothing was read. */
export function days(history, tariff, today, n = 7) {
  return Array.from({ length: n }, (_, i) => addDays(today, i - n + 1)).map((key) => { const v = Object.fromEntries(['kwh', 'gas', 'litres', 'degreeDays', 'gb'].map((k) => [k, history.daily(k).get(key) ?? null])); const c = dayCost(v, tariff); return { key, ...v, cost: c, total: sum(c) }; });
}
/** The load that never goes away: the middle of the night, and what it is. */
export function alwaysOn(house, t) {
  const night = house.history.range('watts', t - DAY, t).map((p) => p[1]).filter((v) => v !== null).sort((a, b) => a - b); if (!night.length) return { kw: 0, top: '' };
  const kw = night[Math.floor(night.length * 0.08)] / 1000;
  const fixed = house.devices.filter((d) => d.status === 'in_use' && ['router', 'access_point', 'hub', 'nas', 'camera', 'fridge'].includes(d.kind)); const by = {}; for (const d of fixed) { const k = d.kind === 'fridge' ? 'fridge' : d.kind === 'camera' ? 'cameras' : 'network kit'; by[k] = (by[k] ?? 0) + (d.kind === 'fridge' ? 37 : d.watts ?? 0); }
  return { kw, top: Object.entries(by).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '' };
}
/** What used it: devices over a span of days, the rest as "Everything else". */
export function byDevice(house, today, n = 7, keep = 8) {
  const keys = Array.from({ length: n }, (_, i) => addDays(today, -i)); const total = (id) => { const m = house.history.daily(`device:${id}`); return keys.reduce((a, k) => a + (m.get(k) ?? 0), 0); };
  const groups = {}; for (const d of house.devices) { const v = total(d.id); if (!v) continue; const g = ['ceiling_light', 'lamp', 'strip_light', 'outdoor_light'].includes(d.kind) ? 'Lights' : ['router', 'access_point', 'hub', 'nas', 'camera'].includes(d.kind) ? 'Network and cameras' : d.kind === 'computer' ? 'Computers' : d.name; groups[g] = (groups[g] ?? 0) + v; }
  const list = Object.entries(groups).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value); const rest = list.slice(keep).reduce((a, x) => a + x.value, total('other'));
  return [...list.slice(0, keep), { name: 'Everything else', value: rest }];
}
/** Gas used for each degree of cold: the measure of a leaky house, and
 *  the proof that insulation worked. */
export const perDegree = (list) => { const d = list.filter((x) => x.degreeDays > 2 && x.gas !== null); const g = d.reduce((a, x) => a + x.gas, 0); const c = d.reduce((a, x) => a + x.degreeDays, 0); return c ? g / c : null; };
export { last, HOUR };
/** One finished day as a line of the record, in the columns of home_days:
 *  what the meters added up to, how warm and damp the rooms were on
 *  average, and what the electricity went on. What was not measured is
 *  null. The hour before is asked for too, so the quarter hours answer:
 *  the minutes go back only a day. */
export function dayLine(house, rooms, key) {
  const { history } = house; const to3 = (v) => Math.round(v * 1000) / 1000; const of = (k) => { const v = history.daily(k).get(key); return v === undefined || v === null ? null : to3(v); }; const from = atClock(key, 0);
  const mean = (names) => { let a = 0; let n = 0; for (const name of names) for (const [t, v] of history.range(name, from - HOUR, from + DAY)) if (v !== null && t >= from) { a += v; n += 1; } return n > 8 ? Math.round((a / n) * 100) / 100 : null; }; const kwh = of('kwh');
  return { on_date: key, electricity_kwh: kwh, gas_kwh: of('gas'), water_l: of('litres'), data_gb: of('gb'), degree_days: of('degreeDays'), indoors_c: mean(rooms.map((r) => `temp:${r}`)), humidity: mean(rooms.map((r) => `humidity:${r}`)), outdoors_c: mean(['outside']), by_use: kwh === null ? null : Object.fromEntries(byDevice(house, key, 1, 99).filter((x) => x.value > 0.0005).map((x) => [x.name, to3(x.value)])) };
}
