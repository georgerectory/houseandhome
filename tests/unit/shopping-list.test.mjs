// The shopping list's sums: reading a line, the shops, when to ask again,
// and whether a bigger pack is really cheaper. (shopping.test.mjs is the
// engine behind buying for the house.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asUsual, askAgain, bigger, byShop, each, gotToday, guess, inTime, lasts, names, pack, pence, readList, split, waiting } from '../../app/modules/shopping/sums.js';
import { atClock } from '../../app/kernel/time.js';

const T = '2027-01-14';
const milk = { id: 'milk', name: 'Milk', aisle: 'Dairy', shop: 'Corner shop', typical_price: 1.5 }; const rolls = { id: 'rolls', name: 'Toilet rolls', aisle: 'Household', shop: 'Amazon', shop_ref: 'B000000001', typical_price: 9, pack_qty: 9, pack_label: '9', unit: 'roll', reorder_interval_days: 30, keeps_days: 999 }; const products = [milk, rolls];

test('a typed line is a list, and what is not known is still bought', () => {
  assert.deepEqual(readList('milk, 2 toilet rolls; drill bits', products, T).map((x) => [x.product?.id ?? null, x.label, x.quantity]), [['milk', 'Milk', 1], ['rolls', 'Toilet rolls', 2], [null, 'Drill bits', 1]]);
  assert.deepEqual(readList(' , ', products, T), []);
});
test('guessing looks at the last thing typed', () => { assert.deepEqual(guess('bread, 2 ro', products).map((p) => p.id), ['rolls']); assert.deepEqual(guess('', products), []); });
test('a shop at a time, the one that takes a link first, and nothing left out of a total unsaid', () => {
  const items = [{ product_id: 'milk', label: 'Milk', quantity: 2 }, { product_id: 'rolls', label: 'Toilet rolls', quantity: 1 }, { product_id: null, label: 'Drill bits', quantity: 1 }]; const by = byShop(items, products);
  assert.deepEqual(by.map((g) => [g.shop, g.total, g.unpriced]), [['Amazon', 9, 0], ['Corner shop', 3, 0], ['Anywhere', 0, 1]]);
  const s = split('Amazon', [items[1], items[2]], products); assert.deepEqual([s.can.length, s.cannot.length], [1, 1]); assert.ok(JSON.stringify(s.link).includes('B000000001'));
});
test('not now asks again in a third of its own time, never tomorrow, never next season', () => {
  assert.equal(askAgain({ reorder_interval_days: 30 }, T), '2027-01-25'); assert.equal(askAgain({ reorder_interval_days: 3 }, T), '2027-01-16'); assert.equal(askAgain({ reorder_interval_days: 365 }, T), '2027-02-13'); assert.equal(askAgain(null, T), null);
  assert.deepEqual(waiting([{ id: 1, state: 'not_now', until: '2027-02-01' }, { id: 2, state: 'not_now', until: T }, { id: 3, state: 'not_now', until: null }, { id: 4, state: 'wanted' }], T).map((b) => b.id), [1, 3]);
  assert.equal(gotToday([{ state: 'bought', at: atClock(T, 600) }, { state: 'bought', at: atClock('2027-01-13', 600) }], T).length, 1);
});
test('unit prices are said the way a shelf says them', () => {
  assert.deepEqual(each(4, 500, 'g'), { value: 8, per: 'a kilo' }); assert.equal(each(9, 9, 'roll').per, 'a roll'); assert.equal(pence(0.045), '4.5p'); assert.equal(pence(0.42), '42p'); assert.equal(pence(8), '\u00a38.00'); assert.deepEqual([lasts(10), lasts(30), lasts(120)], ['10 days', '4 weeks', '4 months']); assert.equal(pack({ pack_label: '12' }), 'pack of 12'); assert.equal(pack({ pack_label: '1 kg' }), '1 kg'); assert.equal(pack({}), null);
});
test('a bigger pack shows its working, and a small saving is not worth saying', () => {
  const offer = (price) => [{ product_id: 'rolls', shop: 'Warehouse', price, pack_qty: 36, pack_label: '36', seen_on: T, url: 'https://example.com/dp/B0ABCDEFGH?x=1', status: 'active' }];
  // Nine a month at a pound each: 109.5 rolls a year, so 25p off each is 27.
  const b = bigger(rolls, offer(27), T); assert.ok(b); assert.equal(Math.round(b.yearly), 27); assert.match(b.line, /75p a roll, not \u00a31\.00/); assert.equal(b.working.length, 4); const now = asUsual(b); assert.deepEqual([now.reorder_interval_days, now.shop_ref, now.pack_qty], [120, 'B0ABCDEFGH', 36]);
  assert.equal(bigger(rolls, offer(34), T), null); assert.equal(bigger(null, [], T), null);
});
test('names and times', () => { assert.equal(names([{ label: 'Milk' }, { label: 'Bread' }]), 'Milk and bread'); assert.equal(names(['A', 'B', 'C', 'D'].map((label) => ({ label }))), 'A, B and 2 more'); assert.deepEqual([inTime(-3), inTime(5), inTime(20), inTime(90), inTime(null)], ['now', 'week', 'month', 'later', 'later']); });
