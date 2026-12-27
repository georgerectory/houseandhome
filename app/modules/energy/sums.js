// sums.js - the meter's arithmetic. Everything comes from the readings
// and the tariff; nothing here is a typical figure from elsewhere.
import { HOUR, MIN, DAY, addDays, atClock, local, clockMinutes, dateKey } from '../../kernel/time.js';
import { KINDS, activity, known } from '../../kernel/capabilities.js';
import { days, alwaysOn, sum, whole as covered } from '../../domain/energy.js';

const Q = 15 * MIN; const YEAR = 365;
/** Each fuel: its reading, and what a quarter of an hour of it amounts to. */
export const FUELS = {
  electricity: { meter: 'elec_meter', key: 'watts', daily: 'kwh', name: 'Electricity', unit: 'kWh', tint: 'power', icon: 'energy', of: (w) => w / 4000 },
  gas: { meter: 'gas_meter', key: 'gas', daily: 'gas', name: 'Gas', unit: 'kWh', tint: 'heat', icon: 'climate', of: (kw) => kw / 4 },
  water: { meter: 'water_meter', key: 'lpm', daily: 'litres', name: 'Water', unit: 'L', tint: 'water', icon: 'water', of: (lpm) => lpm * 15 },
};
/** The prices that can be used: a fuel needs a meter and a price, or
 *  nothing it cost can be said. */
export const priced = (house, tariff) => Object.fromEntries(Object.entries(FUELS).filter(([id, f]) => tariff[id] && house.devices.some((d) => d.kind === f.meter && d.status === 'in_use')).map(([id]) => [id, tariff[id]]));
/** Pounds for one unit at a moment. A tariff that varies carries
 *  electricity.rates: [{ from: '00:30', to: '05:30', unit }]. */
export function priceAt(tariff, fuel, t) {
  if (fuel === 'water') return tariff.water.perLitre; if (fuel === 'gas') return tariff.gas.unit; const m = local(t).minutes;
  const r = tariff.electricity.rates?.find((x) => { const a = clockMinutes(x.from); const b = clockMinutes(x.to); return a <= b ? m >= a && m < b : m >= a || m < b; }); return r?.unit ?? tariff.electricity.unit;
}
/** One day in quarters of an hour: [[start, amount]], up to `until`. An
 *  hour more is asked for, so history answers in quarters, not minutes. */
export function quarters(history, fuel, key, until = Infinity) {
  const from = atClock(key, 0); const end = Math.min(until, atClock(addDays(key, 1), 0)); const f = FUELS[fuel];
  return history.range(f.key, from - HOUR, from + DAY + HOUR).filter(([t, v]) => t >= from && t < end && v !== null).map(([t, v]) => [t, f.of(v) * Math.min(1, (end - t) / Q)]);
}
/** 24 amounts, one an hour; null for an hour nothing was read in. */
export function hours(list) { const out = Array(24).fill(null); for (const [t, v] of list) { const h = Math.floor(local(t).minutes / 60); out[h] = (out[h] ?? 0) + v; } return out; }

/** What a day has cost as it went along, standing charges first. */
export function running(history, tariff, key, until = Infinity) {
  const from = atClock(key, 0); const fuels = Object.keys(FUELS).filter((f) => tariff[f]); let c = fuels.reduce((a, f) => a + tariff[f].standing, 0); const at = new Map();
  for (const fuel of fuels) for (const [t, v] of quarters(history, fuel, key, until)) at.set(t, (at.get(t) ?? 0) + v * priceAt(tariff, fuel, t));
  const out = [[from, c]]; for (const t of [...at.keys()].sort((a, b) => a - b)) { c += at.get(t); out.push([t + Q, c]); } return out;
}
/** Whether the readings of each fuel cover a day, midnight to midnight. */
export const whole = (history, key, fuels = ['electricity']) => covered(history, key, fuels.map((f) => FUELS[f].key));
/** The average of the full days before today: { n, line, hours, total }.
 *  A day the readings do not cover from midnight is left out. */
export function usual(history, tariff, today, n = 7) {
  const keys = Array.from({ length: n }, (_, i) => addDays(today, -i - 1)).filter((k) => whole(history, k, Object.keys(tariff))); if (!keys.length) return null;
  const all = keys.map((k) => { const from = atClock(k, 0); return running(history, tariff, k).map(([t, v]) => [t - from, v]); }); const line = Array.from({ length: 97 }, (_, i) => { const v = all.map((d) => d.find((p) => p[0] === i * Q)?.[1]).filter((x) => x !== undefined); return v.length ? v.reduce((a, x) => a + x, 0) / v.length : null; });
  const hour = Object.fromEntries(Object.keys(FUELS).map((f) => { const d = keys.map((k) => hours(quarters(history, f, k))); return [f, Array.from({ length: 24 }, (_, h) => mean(d.map((x) => x[h]).filter(known)))]; }));
  return { n: keys.length, line, hours: hour, total: line.findLast((v) => v !== null) };
}
/** A usual day's cost by this point in it, read between two quarters. */
export const usualBy = (u, from, t) => { const x = Math.min(96, Math.max(0, (t - from) / Q)); const i = Math.floor(x); const a = u.line[i]; const b = u.line[i + 1] ?? a; return a + (b - a) * (x - i); };

/** What is drawing power this moment, most first, the unnamed rest last.
 *  One that has stopped answering is not still drawing what it last said. */
export function drawing(house, watts, state = house.state) {
  const kit = ['router', 'access_point', 'hub', 'nas', 'camera']; let net = 0; let n = 0; const list = [];
  for (const d of house.devices) { if (d.status !== 'in_use' || d.kind === 'elec_meter') continue; const s = state(d.id); const w = s?.online === false ? 0 : s?.watts ?? 0; if (w <= 0) continue; if (kit.includes(d.kind)) { net += w; n += 1; } else list.push({ id: d.id, device: d, name: d.name, watts: w }); }
  if (n) list.push({ id: 'network', name: 'Network and cameras', watts: net, count: n }); const named = list.reduce((a, x) => a + x.watts, 0);
  const big = list.filter((x) => x.watts >= 5).sort((a, b) => b.watts - a.watts); const small = list.filter((x) => x.watts < 5);
  return { list: big, idle: { count: small.length, watts: small.reduce((a, x) => a + x.watts, 0) }, rest: Math.max(0, watts - named) };
}

/** The cheapest stretch of so many hours in the next day, or null when
 *  every hour costs the same. */
export function cheapest(tariff, t, need = 2) {
  if (!tariff.electricity.rates?.length) return null; const start = Math.ceil(t / Q) * Q; const n = need * 4; let best = null;
  for (let i = 0; i + n <= 96; i++) { let c = 0; for (let k = 0; k < n; k++) c += priceAt(tariff, 'electricity', start + (i + k) * Q); if (!best || c / n < best.price - 1e-9) best = { from: start + i * Q, to: start + (i + n) * Q, price: c / n }; }
  return best;
}

const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
/**
 * What the readings say could be spent less, largest first:
 * [{ id, title, week, working, href, fixed }], in pounds a week. What is
 * `fixed` is what never sleeps: worth knowing, but it does not all come off.
 * `folk(t)` says who was in, when that is known.
 */
export function savings({ house, tariff, t, folk = null, rooms = [] }) {
  const out = []; const key = dateKey(t); const unit = tariff.electricity.unit; const week = days(house.history, tariff, key, 8).slice(0, 7).filter((d) => whole(house.history, d.key)); const full = week.length; if (!full) return out;
  // Said by the week throughout: gas follows the cold, so a week of it is
  // no guide to a year, and two periods in one list cannot be compared.
  const add = ({ year, ...x }) => { const w = x.week ?? year / 52; if (w >= 0.06) out.push({ ...x, week: w }); };
  const on = alwaysOn(house, t); const p = (v) => `${Math.round(v * 1000) / 10}p`;
  add({ id: 'always', fixed: true, title: `${Math.round(on.kw * 1000)} W, day and night`, year: on.kw * 24 * YEAR * unit, href: '#/network', working: `At ${p(unit)} a kWh.${on.top ? ` The largest part with a name is the ${on.top}.` : ''} Each 10 W left on costs \u00a3${(0.01 * 24 * YEAR * unit).toFixed(0)} a year.` });
  const off = house.devices.filter((d) => d.status === 'in_use' && KINDS[d.kind].caps.includes('power') && !['fridge', 'boiler', 'vacuum', 'camera', 'router', 'access_point', 'hub', 'nas'].includes(d.kind) && house.state(d.id)?.online !== false && activity(d, house.state(d.id)) === false).map((d) => ({ d, w: house.state(d.id).watts ?? 0 })).filter((x) => x.w > 0.3); const standby = off.reduce((a, x) => a + x.w, 0);
  if (off.length) add({ id: 'standby', title: `Switched off, still drawing ${standby.toFixed(0)} W`, year: (standby / 1000) * 24 * YEAR * unit, working: `${off.length} things. The most: ${[...new Map([...off].sort((a, b) => b.w - a.w).map((x) => [x.d.name, x])).values()].slice(0, 3).map((x) => `${x.d.name.toLowerCase()} at ${x.w.toFixed(1)} W`).join(', ')}.` });
  const inside = mean(rooms.map((r) => mean(house.history.range(`temp:${r.id}`, t - 7 * DAY, t).map((q) => q[1]).filter((v) => v !== null))).filter((v) => v !== null)); const outside = mean(house.history.range('outside', t - 7 * DAY, t).map((q) => q[1]).filter((v) => v !== null)); const gas = (mean(week.map((d) => d.gas).filter(known)) ?? 0) * 7;
  if (tariff.gas && inside !== null && outside !== null && inside - outside > 4 && gas > 20) add({ id: 'degree', title: 'One degree cooler', week: (gas * tariff.gas.unit) / (inside - outside), href: '#/climate', working: `Indoors averaged ${inside.toFixed(1)}\u00b0, outside ${outside.toFixed(1)}\u00b0, so a degree is ${Math.round(100 / (inside - outside))}% of ${Math.round(gas)} kWh of gas. At most: some of it heats water.` });
  if (folk && tariff.gas) { let empty = 0; let hrs = 0; for (const [at, kw] of house.history.range('gas', t - 7 * DAY, t)) if (kw !== null && !folk(at).some((q) => q.home)) { empty += kw / 4; hrs += 0.25; } if (hrs > 1) add({ id: 'empty', title: 'Heating while nobody is in', week: empty * tariff.gas.unit, href: '#/automations', working: `${Math.round(empty)} kWh of gas in the ${Math.round(hrs)} hours the house was empty.` }); }
  const rails = house.devices.filter((d) => d.kind === 'towel_rail' && d.status === 'in_use'); const rail = rails.reduce((a, d) => a + week.reduce((b, w) => b + (house.history.daily(`device:${d.id}`).get(w.key) ?? 0), 0), 0); const hour = rails.reduce((a, d) => a + (d.watts ?? 0), 0) / 1000;
  if (rail > 1 && hour > 0) add({ id: 'rails', title: 'Towel rails, an hour less', year: hour * YEAR * unit, href: '#/automations', working: `${rails.length} rails, on ${(rail / full / hour).toFixed(1)} hours a day. An hour of them all is ${hour.toFixed(2)} kWh.` });
  return out.sort((a, b) => b.week - a.week);
}
/** Whether any water ran in the small hours: a slow leak never sleeps. */
export function nightWater(history, key) { const from = atClock(key, 60); const v = history.range('lpm', from, from + 4 * HOUR).map((p) => p[1]).filter((x) => x !== null); return v.length ? Math.min(...v) : null; }
export { sum };
