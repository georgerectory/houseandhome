// The example's year: that it adds up, and that what happened in it shows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { example } from '../../app/data/example.js';
import { TABLES } from '../../app/data/tables.js';
import { composeBuilding } from '../../app/engine/building.js';
import { simulate } from '../../app/sim/run.js';
import { tariffOn } from '../../app/sim/prices.js';
import { addDays, atClock, daysBetween } from '../../app/kernel/time.js';
import { ledger, total } from '../../app/domain/spend.js';
import { costOf, daily, signature, stretches, tariffOf } from '../../app/domain/use.js';
import { book, changed } from '../../app/domain/measures.js';
import { period } from '../../app/domain/period.js';
import { paymentSeen } from '../../app/domain/private.js';

const T = '2027-01-14'; const e = example(T); const by = (list, f) => list.reduce((m, x) => m.set(f(x), [...(m.get(f(x)) ?? []), x]), new Map()); const sum = (list, f) => list.reduce((a, x) => a + f(x), 0); const mean = (list, f) => { const v = list.map(f).filter((x) => x !== null); return sum(v, (x) => x) / v.length; };
// What two people in a three-bed house use in each month: electricity and gas, kWh.
const ELEC = [260, 234, 247, 222, 209, 185, 182, 184, 189, 213, 226, 251]; const GAS = 9500; const close = (a, b, by_) => assert.ok(Math.abs(a / b - 1) <= by_, `${a} is not near ${b}`);
const J = (p) => JSON.parse(readFileSync(new URL(`../../data/buildings/larch-house/${p}`, import.meta.url))); const home = composeBuilding(J('building.json'), J('stages/post-extension.json'), J('variants/post-extension--lived-in.json'));

test('a year of days adds up to an ordinary home', () => {
  for (const [m, list] of by(e.days, (d) => d.on_date.slice(0, 7))) { if (list.length < 20) continue; const days = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate(); close(mean(list, (d) => d.electricity_kwh) * days, ELEC[+m.slice(5) - 1], 0.151); }
  const year = e.days.slice(-365); close(mean(year, (d) => d.gas_kwh) * 365, GAS, 0.15); close(mean(year, (d) => d.water_l) * 365, 100000, 0.1); close(mean(year, (d) => d.data_gb) * 30.4, 663, 0.12);
  for (const d of e.days) if (d.by_use) assert.ok(Math.abs(sum(Object.values(d.by_use), (v) => v) - d.electricity_kwh) < 0.002, d.on_date); else assert.equal(d.electricity_kwh, null);
});
test('no day is missing, none costs nothing, and four could not be read', () => {
  for (let i = 1; i < e.days.length; i++) assert.equal(daysBetween(e.days[i - 1].on_date, e.days[i].on_date), 1);
  assert.equal(e.days.filter((d) => d.electricity_kwh === null).length, 4); assert.ok(e.days.every((d) => d.cost === null ? d.electricity_kwh === null : d.cost > 1.2)); const c = costOf(daily(e, T, T)[0], e.rates); assert.equal(c.whole, false);
  const d = daily(e, e.days[40].on_date, e.days[40].on_date)[0]; assert.ok(Math.abs(costOf(d, e.rates).total - d.said) < 0.006, 'a day costs what its prices say');
});
test('before the house had a computer, its meters were read by hand, once by guess', () => {
  const s = stretches(e.readings, 'electricity'); assert.equal(s.length, 2); assert.ok(s.every((x) => x.estimated && !x.wrong && x.each > 5 && x.each < 12)); const first = e.readings[0].on_date; assert.equal(daysBetween(first, e.days[0].on_date), 60);
  const all = daily(e, first, addDays(T, -8)); assert.equal(all.filter((d) => d.electricity === null).length, 4, 'nothing else is a gap'); assert.ok(all.slice(0, 60).every((d) => d.spread.includes('gas')));
});
test('it joins the running house without a step', () => {
  for (const t of [T, '2027-04-20', '2027-10-06']) {
    const h = simulate(home, { start: atClock(t, 1100), days: 8 }).house.history; const seven = Array.from({ length: 7 }, (_, i) => addDays(t, -1 - i)); const x = example(t); assert.equal(x.days.at(-1).on_date, addDays(t, -8)); assert.ok(![...h.daily('kwh').keys()].includes(addDays(t, -9))); const month = x.days.slice(-28);
    const sig = signature(daily(x, month[0].on_date, addDays(t, -8))); const lately = (k) => mean(seven, (d) => h.daily(k).get(d)); close(lately('kwh'), mean(month, (d) => d.electricity_kwh), 0.2); close(lately('litres'), mean(month, (d) => d.water_l), 0.12); close(lately('gb'), mean(month, (d) => d.data_gb), 0.2);
    if (sig) close(lately('gas'), sig.base + sig.slope * lately('degreeDays'), 0.2);
  }
});
test('the week away is flat, and the loft shows', () => {
  const gone = e.days.filter((d) => d.gas_kwh === 0); assert.equal(gone.length, 7); assert.ok(gone.every((d) => d.on_date.slice(5, 7) === '07' && d.electricity_kwh < 3.7 && d.water_l === 0)); assert.equal(e.meals.filter((m) => m.label === 'Away').length, 7); assert.ok(e.chore_logs.filter((l) => l.done_on > gone[0].on_date && l.done_on < gone[6].on_date).every((l) => l.skipped));
  const slope = (a, b) => signature(daily(e, a, b)).slope; assert.ok(slope('2026-10-01', '2027-01-06') < slope('2026-01-01', '2026-05-31') * 0.95);
});
test('money out: once each, lumpy, and with quiet days', () => {
  const from = addDays(T, -365); const to = addDays(T, -1); const all = ledger(e, from, to); const paid = all.filter((x) => x.is === 'paid' && x.from !== 'works'); close(total(paid), 24900, 0.06);
  // Every bill that has been paid is there as its payment, and not as the bill too.
  for (const x of all.filter((y) => y.is === 'due')) assert.ok(daysBetween(x.on, T) < 6, `${x.what} on ${x.on}`); const orders = ledger({ orders: e.orders, spend: e.spend }, from, to).filter((x) => x.from === 'orders'); assert.equal(orders.length, 1, 'only the parcel still to be paid for');
  const quiet = 365 - new Set(paid.map((x) => x.on)).size; assert.ok(quiet > 35 && quiet < 110, `${quiet} days with nothing`); const m = [...by(paid, (x) => x.on.slice(0, 7)).values()].map(total).sort((a, b) => a - b); assert.ok(m.at(-1) > m[6] * 1.4);
  assert.ok(e.spend.every((s) => s.amount !== 0 && s.on_date < T && Number.isFinite(s.amount) && s.category !== 'works')); assert.ok(e.spend.some((s) => s.amount < 0 && s.category === 'clothes')); const ids = new Set(e.bills.map((b) => b.id)); assert.ok(e.spend.filter((s) => s.bill_id).every((s) => ids.has(s.bill_id)));
  const cleaner = e.spend.filter((s) => s.what.startsWith('Window cleaner,')); assert.equal(cleaner.length, 2); assert.equal(total(cleaner), 0); assert.ok(!e.spend.some((s) => s.what === 'Council tax' && ['02', '03'].includes(s.on_date.slice(5, 7))));
});
test('a present is hidden from the one it is for, and from nobody else', () => {
  const hid = e.spend.filter((s) => s.hidden_from); assert.equal(hid.length, 2); for (const who of ['alex', 'sam']) { const seen = e.spend.filter((s) => paymentSeen(s, who)); assert.equal(e.spend.length - seen.length, 1); assert.ok(seen.every((s) => s.hidden_from !== who)); } assert.ok(hid.every((s) => s.paid_by !== s.hidden_from));
});
test('January says two or three things, one the price and one a single payment', () => {
  const h = simulate(home, { start: atClock(T, 1100), days: 8 }).house.history; const lived = Array.from({ length: 7 }, (_, i) => addDays(T, -7 + i)).map((k) => ({ on_date: k, electricity_kwh: h.daily('kwh').get(k), gas_kwh: h.daily('gas').get(k), water_l: h.daily('litres').get(k), degree_days: h.daily('degreeDays').get(k) }));
  const b = book({ days: [...e.days, ...lived], readings: e.readings, rates: e.rates, money: { spend: e.spend, bills: e.bills, orders: e.orders, works: e.works } }, T); const said = changed(b, period('month', null, T)); assert.ok(said.length >= 2);
  assert.equal(said[0].because.is, 'one'); assert.equal(said[0].because.of.amount, 549); const gas = said.find((x) => x.because.is === 'fuel'); assert.ok(gas && gas.because.price > 15 && gas.because.use < 5, 'the price, not the use');
});
test('any day will do, quickly, and it is the same every time', () => {
  for (const t of ['2026-12-27', '2027-02-28', '2027-07-15', '2027-07-22', '2027-10-31', '2028-02-29', '2029-12-31']) { const x = example(t); for (const [name, list] of Object.entries(x)) { assert.ok(list.length, `${name} on ${t}`); assert.equal(new Set(list.map((r) => r.id)).size, list.length, `${name} on ${t}`); assert.ok(!/undefined|NaN|"on_date":null/.test(JSON.stringify(list)), `${name} on ${t}`); assert.ok(TABLES[name]); } assert.ok(x.spend.every((s) => s.on_date < t)); assert.ok(x.bills.every((b) => b.next_due_on >= t)); }
  const kept = ({ basket, inbox, ...rest }) => rest; assert.deepEqual(kept(example(T)), kept(example(T))); const ms = Math.min(...[1, 2, 3].map(() => { const at = performance.now(); example(T); return performance.now() - at; })); assert.ok(ms < 60, `${ms} ms`);
});
test('the running house is priced from the same list', () => { for (const d of ['2026-11-02', '2026-12-31', '2027-01-01', '2027-03-30']) assert.deepEqual(tariffOf(e.rates, d), tariffOn(d)); assert.ok(tariffOn('2027-01-01').gas.unit > tariffOn('2026-12-31').gas.unit * 1.3); });
