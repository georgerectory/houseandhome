// use.js - what the house used each day, from whichever source knows: its
// own computer's daily totals, or meters somebody read and typed in.
//
// A typed reading says how much was used since the last one and nothing
// about which day, so it is spread evenly over them and marked `spread`.
// A day nobody measured is null and is never drawn as nought.
import { addDays, daysBetween } from '../kernel/time.js';

export const FUELS = { electricity: { name: 'Electricity', daily: 'electricity_kwh', unit: 'kWh', tint: 'power', digits: 1 }, gas: { name: 'Gas', daily: 'gas_kwh', unit: 'kWh', tint: 'heat', digits: 0 }, water: { name: 'Water', daily: 'water_l', unit: 'L', tint: 'water', digits: 0 } };
const open = (r) => r.status !== 'closed';
/** One cubic metre of gas in kWh: volume, by the usual correction 1.02264
 *  and a calorific value of 39.5, over 3.6 (the sum printed on a bill). */
export const GAS_M3 = (1.02264 * 39.5) / 3.6; const FT3 = 0.0283168 * 100;
/** A difference between two readings, in kWh, or litres for water. */
export function amount(meter, diff, unit) { if (meter === 'water') return unit === 'm3' ? diff * 1000 : diff; if (meter === 'gas') return unit === 'm3' ? diff * GAS_M3 : unit === 'ft3' ? diff * FT3 * GAS_M3 : diff; return diff; }

/** One meter's readings, oldest first. */
export const reads = (readings, meter) => readings.filter((r) => open(r) && r.meter === meter).sort((a, b) => (a.on_date < b.on_date ? -1 : a.on_date > b.on_date ? 1 : 0));
/** Each stretch between two readings: { fuel, from, to, days, used, each,
 *  estimated }. One that went backwards is a meter that was changed or a
 *  figure typed wrong: it is reported, and nothing is made up for it. */
export function stretches(readings, meter) {
  const list = reads(readings, meter); const out = [];
  for (let i = 1; i < list.length; i++) { const a = list[i - 1]; const b = list[i]; const days = daysBetween(a.on_date, b.on_date); if (b.new_meter || days < 1) continue; const used = amount(meter, b.value - a.value, b.unit); out.push({ fuel: meter === 'electricity_night' ? 'electricity' : meter, from: a.on_date, to: b.on_date, days, used, each: used / days, estimated: !!(a.estimated || b.estimated), wrong: used < 0 }); }
  return out;
}

/** Every day from `from` to `to`: { on, electricity, gas, water, indoors,
 *  outdoors, humidity, cold, gb, by, spread }, unknown where unknown. */
export function daily({ days = [], readings = [] }, from, to) {
  const have = new Map(days.map((d) => [d.on_date, d])); const typed = {}; for (const m of ['electricity', 'electricity_night', 'gas', 'water']) for (const s of stretches(readings, m)) if (!s.wrong) for (let k = s.from, i = 0; i < s.days; i += 1, k = addDays(k, 1)) if (k >= from && k <= to) { typed[k] ??= {}; typed[k][s.fuel] = (typed[k][s.fuel] ?? 0) + s.each; }
  const out = []; for (let k = from; k <= to; k = addDays(k, 1)) {
    const d = have.get(k); const t = typed[k] ?? {}; const of = (f) => d?.[FUELS[f].daily] ?? t[f] ?? null; const spread = Object.keys(FUELS).filter((f) => (d?.[FUELS[f].daily] ?? null) === null && t[f] !== undefined);
    out.push({ on: k, electricity: of('electricity'), gas: of('gas'), water: of('water'), said: d?.cost ?? null, indoors: d?.indoors_c ?? null, outdoors: d?.outdoors_c ?? null, humidity: d?.humidity ?? null, cold: d?.degree_days ?? null, gb: d?.data_gb ?? null, up: d?.online_share ?? null, by: d?.by_use ?? null, spread });
  }
  return out;
}

const trusted = (r) => ['confirmed', 'actual', 'quoted'].includes(r.confidence);
/** The price of a fuel on a day. Before the first one written down, the
 *  first is used and `guess` says so. */
export function rateOn(rates, fuel, day) {
  const list = rates.filter((r) => open(r) && r.fuel === fuel).sort((a, b) => (a.starts_on < b.starts_on ? -1 : 1)); if (!list.length) return null;
  const at = list.findLast((r) => r.starts_on <= day); const r = at ?? list[0]; return { unit: r.unit_price, standing: r.standing, guess: !at || (!!r.ends_on && r.ends_on < day), sure: trusted(r) };
}
/** The prices in force on a day, in the shape a running house carries. A
 *  fuel with no price is left out. */
export const tariffOf = (rates, day) => Object.fromEntries(Object.keys(FUELS).map((f) => [f, rateOn(rates, f, day)]).filter(([, r]) => r).map(([f, r]) => [f, f === 'water' ? { perLitre: r.unit, standing: r.standing } : { unit: r.unit, standing: r.standing }]));
/** What a day cost, fuel by fuel: { electricity, gas, water, total, whole }.
 *  `whole` is false when a fuel this house has was not read or has no price. */
export function costOf(d, rates, has = ['electricity', 'gas', 'water']) {
  const out = { total: 0, whole: true, guess: false }; for (const f of has) { const r = rateOn(rates, f, d.on); if (d[f] === null || !r) { out[f] = null; out.whole = false; continue; } out[f] = d[f] * r.unit + r.standing; out.total += out[f]; out.guess ||= r.guess; }
  return out;
}
/** Which fuels a house has: any that was ever read. */
export const fuelsIn = (list) => Object.keys(FUELS).filter((f) => list.some((d) => d[f] !== null));

const sum = (list, key) => { const v = list.map((d) => d[key]).filter((x) => x !== null && x !== undefined); return v.length ? { value: v.reduce((a, x) => a + x, 0), n: v.length } : { value: null, n: 0 }; };
/** A stretch of days as one figure: what was read, over how many of them. */
export const sumOf = (list, key) => sum(list, key);
export const meanOf = (list, key) => { const s = sum(list, key); return s.n ? s.value / s.n : null; };

/** Gas against cold, the honest way to ask whether the house has got
 *  warmer to live in: `slope` is kWh for each degree-day, `base` is hot
 *  water and cooking. Null without enough cold days to say. */
export function signature(list) {
  const p = list.filter((d) => d.gas !== null && d.cold !== null); if (p.length < 20 || p.filter((d) => d.cold > 3).length < 8) return null;
  const n = p.length; const mx = p.reduce((a, d) => a + d.cold, 0) / n; const my = p.reduce((a, d) => a + d.gas, 0) / n; const sxx = p.reduce((a, d) => a + (d.cold - mx) ** 2, 0); if (sxx < 1) return null; const sxy = p.reduce((a, d) => a + (d.cold - mx) * (d.gas - my), 0); const slope = sxy / sxx; const base = Math.max(0, my - slope * mx);
  const left = p.reduce((a, d) => a + (d.gas - base - slope * d.cold) ** 2, 0); const all = p.reduce((a, d) => a + (d.gas - my) ** 2, 0); return { slope, base, fits: all ? 1 - left / all : 0, n };
}
/** What the gas would have been in the other stretch's weather, so a mild
 *  month is not mistaken for a saving. */
export const forWeather = (sig, list) => (sig ? list.filter((d) => d.cold !== null).reduce((a, d) => a + sig.base + sig.slope * d.cold, 0) : null);
