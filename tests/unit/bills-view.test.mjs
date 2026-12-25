// Bills on the screen: what is checked is kept apart from what is not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { splitTotals, month, stand, labelled, working, byMonth, against, DEGREE_YEAR } from '../../app/modules/bills/help.js';
import { savings } from '../../app/domain/bills.js';

const B = (id, amount, x = {}) => ({ id, name: id, amount, cadence: 'monthly', is_active: true, confidence: 'drafted', next_due_on: '2027-01-20', ...x });
const T = '2027-01-14';

test('only confirmed and actual count as checked; every other word does not', () => {
  const s = splitTotals([B('a', 100, { confidence: 'confirmed' }), B('b', 120, { confidence: 'actual', cadence: 'annual' }), B('c', 50), B('d', 60, { confidence: 'researched' }), B('e', 70, { confidence: 'carried_over' }), B('f', 999, { is_active: false, confidence: 'confirmed' })]);
  assert.equal(s.sure.month, 110); assert.equal(s.sure.n, 2); assert.equal(s.unsure.month, 180); assert.equal(s.unsure.n, 3);
});
test('the next thirty days add up the same way, and leave out a stopped bill', () => {
  const m = month([B('a', 100, { confidence: 'confirmed' }), B('w', 5, { cadence: 'weekly', next_due_on: '2027-01-15' }), B('x', 40, { is_active: false }), B('n', null)], T);
  assert.equal(m.sure, 100); assert.equal(m.unsure, 25); assert.equal(m.unknown, 1); assert.ok(!m.list.some((x) => x.bill.id === 'x'));
});
test('stems keep to the line, and two on one day stand side by side', () => {
  const s = stand(month([B('a', 100), B('b', 50)], T).list); assert.deepEqual(s.map((x) => x.nth), [0, 1]); assert.ok(s.every((x) => x.x >= 0 && x.x <= 1)); assert.equal(s[0].h, 1); assert.equal(s[1].h, 0.5);
});
test('the dearest is always labelled, and labels never land on each other', () => {
  const days = [1, 1, 2, 3, 4, 9, 9, 20]; const s = stand(days.map((d, i) => ({ id: `i${i}`, on: `d${d}`, days: d, bill: B(`b${i}`, 100 - i * 7) }))); const got = labelled(s, 330, 88);
  assert.ok(got.has('i0')); assert.ok(got.size < s.length); assert.ok(labelled(s, 2000, 88).size > got.size);
});
test('each suggestion shows the sum it came from', () => {
  const bills = [B('en', 142, { deal_ends_on: '2027-02-14' }), B('br', 34, { previous_amount: 29.5 }), B('film', 10.99, { last_used_on: '2026-10-10' })]; const by = Object.fromEntries(savings({ bills, today: T }).map((s) => [s.id, working(s, bills.find((b) => s.id.endsWith(b.id)))]));
  assert.match(by['end-en'], /\u00a3142 x 12 is \u00a31,704 a year\. If moving took a fifth off, \u00a3341/); assert.match(by['rise-br'], /\u00a34\.50 x 12 is \u00a354 a year/); assert.match(by['idle-film'], /\u00a310\.99 x 12 is \u00a3131\.88 a year/);
});
test('a bill with no amount is not a bill of nothing', () => { const l = byMonth([B('n', null), B('a', 30)]); assert.equal(l[0].month, null); assert.equal(l[1].month, 30); });
test('a year of use: electricity by the day, gas by the cold', () => {
  const tariff = { electricity: { unit: 0.25, standing: 0.5 }, gas: { unit: 0.06, standing: 0.3 }, water: { perLitre: 0.004, standing: 0.2 } }; const week = Array.from({ length: 7 }, () => ({ kwh: 10, gas: 50, litres: 300, degreeDays: 10 }));
  const [e, w] = against({ bills: [B('en', 100, { category: 'energy' }), B('wa', 40, { category: 'water' })], week, tariff });
  assert.ok(Math.abs(e.used - (3650 * 0.25 + 5 * DEGREE_YEAR * 0.06 + 365 * 0.8)) < 1e-6); assert.equal(e.paid, 1200); assert.ok(Math.abs(w.used - 365 * 1.4) < 1e-6);
  assert.deepEqual(against({ bills: [B('en', 100, { category: 'energy' })], week: week.slice(0, 4), tariff }), []);
});
