// help.js - bills split by whether anybody has checked them, a month laid
// out by day, and what is paid held against what is used.
import { yearly, coming, sure, live, PER_YEAR } from '../../domain/bills.js';
import { perDegree } from '../../domain/energy.js';

export { splitTotals, sure } from '../../domain/bills.js';
export const DAYS = 30;
/** What leaves in the next thirty days, and how much of it is checked. */
export function month(bills, today, days = DAYS) { const list = coming(bills, today, days).map((x) => ({ ...x, id: `${x.bill.id}-${x.on}` })); const add = (l) => l.reduce((a, x) => a + (x.bill.amount ?? 0), 0); return { list, sure: add(list.filter((x) => sure(x.bill))), unsure: add(list.filter((x) => !sure(x.bill))), unknown: list.filter((x) => x.bill.amount === null || x.bill.amount === undefined).length }; }
/** Where each payment stands: { x 0..1, h 0..1 }, two on one day side by side. */
export function stand(list, days = DAYS) { const top = Math.max(1, ...list.map((x) => x.bill.amount ?? 0)); const seen = {}; return list.map((x) => { const nth = seen[x.on] = (seen[x.on] ?? -1) + 1; return { ...x, x: x.days / days, h: (x.bill.amount ?? 0) / top, nth }; }); }
/** Which amounts have room to be written, largest first, on a line this wide. */
export function labelled(stems, width, height) {
  const kept = []; const out = new Set(); const box = (s) => { const w = 9 * (String(Math.round(s.bill.amount ?? 0)).length + 1); const x = s.x * width + s.nth * 6; const y = s.h * height; return { a: x - w / 2, b: x + w / 2, y0: y, y1: y + 18, x, y }; };
  for (const s of [...stems].sort((p, q) => q.h - p.h)) { const b = box(s); if (kept.some((k) => (b.a < k.b && b.b > k.a && b.y0 < k.y1 && b.y1 > k.y0) || (k.x > b.a - 2 && k.x < b.b + 2 && k.y > b.y0))) { kept.push({ ...b, a: b.x, b: b.x, y1: b.y0 }); continue; } kept.push(b); out.add(s.id); }
  return out;
}

const EACH = { weekly: 'a week', monthly: 'a month', variable: 'a month', quarterly: 'a quarter', biannual: 'every six months', annual: 'a year', one_off: 'once' };
export const each = (b) => EACH[b.cadence ?? 'monthly'];
const p = (v) => `\u00a3${Number.isInteger(v) ? v.toLocaleString('en-GB') : v.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; const times = (v, b) => (PER_YEAR[b.cadence] === 1 ? `${p(v)} a year` : `${p(v)} x ${PER_YEAR[b.cadence]} is ${p(Math.round(v * PER_YEAR[b.cadence] * 100) / 100)} a year`);
/** How a suggestion got its number, in one line. */
export function working(s, bill) {
  if (s.id.startsWith('end-')) return `${times(bill.amount, bill)}. If moving took a fifth off, ${p(s.about)}.`;
  if (s.id.startsWith('rise-')) return `Was ${p(bill.previous_amount)}, now ${p(bill.amount)}. ${times(Math.round((bill.amount - bill.previous_amount) * 100) / 100, bill)}.`;
  return `${times(bill.amount, bill)}.`;
}
/** Every bill as a share of a month, dearest first. */
export const byMonth = (bills, today = null) => { const l = live(bills, today).map((b) => ({ bill: b, month: b.amount === null || b.amount === undefined ? null : yearly(b) / 12 })).sort((a, b) => (b.month ?? 1e9) - (a.month ?? 1e9)); const top = Math.max(1, ...l.map((x) => x.month ?? 0)); return l.map((x) => ({ ...x, v: (x.month ?? 0) / top })); };

/** Degree days in an ordinary year in the south of England, below 15.5
 *  degrees. A round figure, and an assumption: it is always shown. */
export const DEGREE_YEAR = 2000;
/** What a year would cost at the use in `week`, against what is paid.
 *  Gas follows the cold, so it is scaled by degree days and not by weeks. */
export function against({ bills, week, tariff }) {
  const full = week.filter((d) => d.kwh > 0); const n = full.length; if (n < 5) return []; const avg = (k) => { const l = full.filter((d) => d[k] !== null); return l.length ? l.reduce((a, d) => a + d[k], 0) / l.length : 0; }; const paid = (c) => live(bills).filter((b) => b.category === c); const out = [];
  const per = perDegree(full); const e = paid('energy');
  if (e.length && per) { const kwh = avg('kwh') * 365; const gas = per * DEGREE_YEAR; const used = kwh * tariff.electricity.unit + gas * tariff.gas.unit + 365 * (tariff.electricity.standing + tariff.gas.standing); out.push({ id: 'energy', title: 'Gas and electricity', used, paid: e.reduce((a, b) => a + yearly(b), 0), sure: e.every(sure), kwh, gas, how: [`Electricity: ${avg('kwh').toFixed(1)} kWh a day, for 365 days.`, `Gas: ${per.toFixed(1)} kWh for each degree day, for the ${DEGREE_YEAR.toLocaleString('en-GB')} assumed in an ordinary year.`] }); }
  const w = paid('water'); if (w.length && avg('litres') > 0) out.push({ id: 'water', title: 'Water', used: 365 * (avg('litres') * tariff.water.perLitre + tariff.water.standing), paid: w.reduce((a, b) => a + yearly(b), 0), sure: w.every(sure), how: [`${Math.round(avg('litres'))} litres a day, for 365 days.`] });
  return out;
}
