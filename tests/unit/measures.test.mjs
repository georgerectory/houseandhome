import test from 'node:test';
import assert from 'node:assert/strict';
import { against, book, byUse, calendar, changed, compare, during, fair, measure, over, running, why } from '../../app/domain/measures.js';
import { bins, period } from '../../app/domain/period.js';
import { addDays } from '../../app/kernel/time.js';

const T = '2027-01-14'; const close = (a, b, by = 0.01) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const rate = (fuel, starts_on, unit_price, standing = 0) => ({ id: `${fuel}${starts_on}`, fuel, starts_on, unit_price, standing, confidence: 'quoted' });
const RATES = [rate('electricity', '2025-01-01', 0.2, 0.5), rate('electricity', '2027-01-01', 0.25, 0.5), rate('gas', '2025-01-01', 0.05, 0.3), rate('gas', '2027-01-01', 0.05, 0.3)];
const DAYS = Array.from({ length: 401 }, (_, i) => { const on_date = addDays(T, i - 400); const m = +on_date.slice(5, 7); const degree_days = [1, 2, 12].includes(m) ? (on_date >= '2027' ? 14 : 10) : 0; return { on_date, electricity_kwh: 10, gas_kwh: 8 + 4 * degree_days, degree_days, indoors_c: 19, by_use: { Fridge: 1, Lights: 2 } }; });
const pay = (id, on_date, amount, category = 'groceries', what = 'Supermarket', more = {}) => ({ id, on_date, amount, what, category, status: 'active', ...more });
const spend = []; for (let k = '2026-02-01'; k <= T; k = addDays(k, 7)) spend.push(pay(`g${k}`, k, 50)); spend.push(pay('big', '2027-01-06', 300, 'home', 'Sofa shop'));
const B = book({ days: DAYS, rates: RATES, money: { spend, bills: [{ id: 'tv', name: 'TV', amount: 14, cadence: 'monthly', due_day: 3, confidence: 'drafted' }], works: [{ id: 'w', spent_on: '2027-01-05', amount: 900, description: 'Tiles' }] }, logs: [{ done_on: '2027-01-02' }, { done_on: '2027-01-02', skipped: true }], cooked: [{ on_date: '2027-01-03', recipe_id: 'a' }, { on_date: '2027-01-04', label: 'Takeaway' }, { on_date: '2027-01-05', label: 'Soup' }] }, T);
const JAN = period('month', '2027-01', T); const of = (id, p = JAN) => during(B, measure(id), p).value;

test('money that nobody confirmed stays out of the total, and so does work on the house', () => {
  close(of('spend'), of('groceries') + 300); assert.equal(over(B, { id: 'unsure' }, JAN.from, JAN.upto).value, 14); assert.equal(of('bills'), 0); assert.equal(B.works.length, 1);
});
test('jobs passed over and dinners from outside are not counted', () => { assert.equal(of('jobs'), 1); assert.equal(of('meals'), 2); });
test('before anybody wrote anything down it is not known, never nought', () => { assert.equal(of('spend', period('month', '2025-06', T)), null); assert.equal(of('jobs', period('month', '2026-06', T)), null); });

test('today is left out of a comparison while it is still going', () => {
  const m = measure('electricity'); assert.equal(fair(m, JAN, T).upto, '2027-01-13'); assert.equal(fair(m, period('month', '2027-01', '2027-01-01'), '2027-01-01'), null);
  const c = compare(B, m, JAN); assert.equal(c.which, 'year'); close(c.now, 130); close(c.was, 130); close(c.share, 0);
});
test('a gap in the record is not a saving', () => {
  const holes = DAYS.map((d) => (d.on_date >= '2027-01-05' && d.on_date <= '2027-01-06' ? { ...d, electricity_kwh: null } : d)); const b = book({ days: holes, rates: RATES }, T); const c = compare(b, measure('electricity'), JAN); close(c.now, 110); close(c.was, 110);
  const gone = DAYS.map((d) => (d.on_date >= '2027-01-03' ? { ...d, electricity_kwh: null } : d)); assert.equal(compare(book({ days: gone, rates: RATES }, T), measure('electricity'), JAN).why, 'gaps');
});
test('usual needs three finished ones behind it', () => {
  assert.equal(compare(B, measure('groceries'), period('month', '2026-04', T)).why, 'soon'); const c = compare(B, measure('groceries'), JAN); assert.equal(c.which, 'usual'); assert.equal(c.n, 11); assert.equal(against(B, measure('groceries'), JAN, 'before').length, 1);
});

test('why a fuel cost more: price, weather and use, adding up', () => {
  const e = measure('electricity'); const w = why(B, 'electricity', JAN, compare(B, e, JAN)); close(w.price, 130 * 0.05); close(w.use, 0); close(w.by, w.price + w.weather + w.use);
  const g = why(B, 'gas', JAN, compare(B, measure('gas'), JAN)); close(g.price, 0); close(g.weather, 13 * 16 * 0.05, 0.05); close(g.use, 0, 0.05); assert.equal(g.colder, true);
});
test('what is out of the ordinary, biggest first, with one payment named', () => {
  const list = changed(B, JAN); assert.equal(list[0].m.id, 'home'); assert.deepEqual([list[0].because.is, list[0].because.of.id], ['one', 'big']); assert.ok(list.some((x) => x.m.id === 'gas' && x.because.is === 'fuel')); assert.ok(!list.some((x) => x.m.id === 'groceries'));
  assert.deepEqual(changed(book({}, T), JAN), []);
});

test('a running total stops where the period has got to, and ends on the figure', () => {
  const r = running(B, measure('spend'), JAN, bins(JAN, T)); assert.equal(r.mine.length, 31); close(r.mine[13], of('spend')); assert.equal(r.mine[14], null); assert.equal(r.which, 'usual'); assert.ok(r.was[30] >= r.was[13]);
  const y = period('year', '2027', T); assert.equal(running(B, measure('spend'), y, bins(y, T)).mine.length, 12);
});
test('a year on one page, and what used it', () => {
  const c = calendar(B, measure('electricity')); assert.equal(c.at(-1).key, '2027-01'); assert.equal(c.at(-1).cells[14], undefined); assert.equal(c.at(-1).cells[13], 10); assert.equal(c.find((r) => r.key === '2026-02').cells[28], undefined);
  assert.deepEqual(byUse(B, '2027-01-01', '2027-01-03'), { n: 3, list: [{ name: 'Lights', value: 6 }, { name: 'Fridge', value: 3 }] });
});
test('a household with nothing written down', () => { const b = book({}, T); for (const id of ['spend', 'gas', 'jobs']) { assert.equal(during(b, measure(id), JAN).value, null); assert.equal(compare(b, measure(id), JAN).which, null); } assert.deepEqual(calendar(b, measure('gas')), []); });
test('with bills and no payments, this month is what the bills say', () => { const b = book({ money: { bills: [{ id: 'c', name: 'Council', amount: 160, cadence: 'monthly', due_day: 1, confidence: 'confirmed' }] } }, T); assert.equal(b.billsOnly, true); assert.equal(during(b, measure('spend'), JAN).value, 160); });
