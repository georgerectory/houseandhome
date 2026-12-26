// The shopping list, read for a screen: what is in the sums, what each
// trip comes to, new against second-hand, and the stockpiles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AXES, hunted, nextUp, parked, parts, pile, prices, ready, runs, spread, sum, verdict } from '../../app/modules/buying/buy.js';

const d = JSON.parse(readFileSync(new URL('../../data/fixtures/demo.json', import.meta.url), 'utf8'));
const NOW = Date.parse('2027-01-14'); const say = (n) => `\u00a3${n}`;
const thing = (id, more = {}) => ({ id, title: id, kind: 'purchase', status: 'planned', demand_state: 'live', cost_expected: 100, cost_in_scope: 100, cost_confidence: 'confirmed', allocated_balance: 0, acquisition: 'new', priority: 1, ...more });

test('the parts leave nothing out, and the sums agree with the view that totals them', () => {
  const p = parts(d.shopping_list); assert.equal(p.work.length + p.house.length + p.waits.length + p.here.length, d.shopping_list.filter((i) => i.demand_state !== 'closed').length);
  const all = d.shopping_totals.reduce((n, t) => n + t.total_in_scope, 0); assert.equal(sum([...p.work, ...p.house]).total, all); assert.equal(sum(p.waits, parked).total, d.shopping_totals.reduce((n, t) => n + t.dormant_cost, 0)); assert.equal(sum(p.work).hire + sum(p.house).hire, d.shopping_totals.reduce((n, t) => n + t.hire_cost, 0));
});

test('every way of grouping adds up to the same list', () => {
  const p = parts(d.shopping_list); const want = [...p.work, ...p.house]; const whole = sum(want);
  for (const a of AXES) { const g = runs(want, a.id); assert.equal(g.reduce((n, r) => n + r.n, 0), want.length, a.id); assert.equal(Math.round(g.reduce((n, r) => n + r.total, 0) * 100), Math.round(whole.total * 100), a.id); }
});

test('money put aside for one thing does not pay for another, and one guess makes the sum a guess', () => {
  const s = sum([thing('a', { allocated_balance: 150 }), thing('b')]); assert.equal(s.left, 100); assert.equal(s.sure, true); assert.equal(sum([thing('a'), thing('b', { cost_confidence: 'drafted' })]).sure, false); assert.equal(sum([thing('a', { cost_expected: null, cost_in_scope: 0 })]).unpriced, 1);
  assert.deepEqual(ready([thing('a', { allocated_balance: 100 }), thing('b')]).map((i) => i.id), ['a']);
});

test('an old price is shown but never compared, and a looked-up one beats the profile', () => {
  const ref = (channel, typical, on) => ({ work_item_id: 'a', channel, price_low: typical - 10, price_typical: typical, price_high: typical + 10, captured_on: on }); const bench = [{ work_item_id: 'a', second_hand_good: 1, second_hand_fair: 2, second_hand_max: 3, cost_if_new: 4 }];
  const p = prices(thing('a'), [ref('online', 120, '2026-12-20'), ref('second_hand', 40, '2026-12-20'), ref('high_street', 900, '2026-01-01')], bench, NOW); assert.equal(p.saving, 80); assert.equal(p.stale.length, 1); assert.equal(p.fresh.high, 130); assert.equal(p.top, 130);
  assert.equal(prices(thing('a'), [], bench, NOW).used.typical, 2); assert.equal(prices(thing('z'), [], bench, NOW), null);
});

test('the list is told when its figure cannot be met', () => {
  const p = (target) => ({ target, used: { low: 60, typical: 90, high: 120 }, fresh: { low: 200, typical: 250, high: 300 } }); const either = thing('a', { acquisition: 'either' });
  assert.match(verdict(either, p(40), say), /less than even/); assert.equal(verdict(either, p(90), say), null); assert.match(verdict(either, p(150), say), /more than second-hand/); assert.match(verdict(either, p(220), say), /cheapest new one, \u00a3200, not for the usual \u00a3250/); assert.doesNotMatch(verdict(either, p(249), say), /enough to buy it new/); assert.match(verdict(either, p(250), say), /enough to buy it new/); assert.match(verdict(thing('a'), p(90), say), /Nobody sells it new/);
});

test('a trip says how far its price might go, and no range is made up', () => {
  const lounge = d.shopping_list.filter((i) => i.room_name === 'Lounge' && i.demand_state !== 'closed'); assert.deepEqual(spread(lounge), { low: 1270, high: 3690 }); assert.equal(spread([thing('a')]), null); assert.equal(spread([]), null);
});
test('next up is what matters most of what is still short, whatever it costs', () => {
  const list = [thing('paid', { priority: 1, allocated_balance: 100 }), thing('dear', { priority: 2, cost_expected: 9000 }), thing('later', { priority: 9 }), thing('soon', { priority: 3 })]; assert.deepEqual(nextUp(list, 2).map((i) => i.id), ['dear', 'soon']);
});
test('what is looked for second-hand is added up beside the list, and changes nothing on it', () => {
  const bench = (id, more = {}) => ({ work_item_id: id, second_hand_good: 40, second_hand_fair: 60, second_hand_max: 90, cost_if_new: 200, nothing_outstanding: false, is_unconfirmed: false, ...more }); const list = [thing('a', { acquisition: 'used', cost_expected: 30 }), thing('b', { acquisition: 'either', cost_expected: 80 }), thing('new'), thing('got', { acquisition: 'used' })];
  const h = hunted(list, [bench('a'), bench('b', { is_unconfirmed: true }), bench('new'), bench('got', { nothing_outstanding: true })]); assert.deepEqual([h.lines.length, h.listed, h.good, h.fair, h.sure], [2, 110, 80, 120, false]); assert.deepEqual(h.short.map((i) => i.id), ['a']); assert.equal(hunted(list, null).lines.length, 0);
});

test('a pile says how many are left and how fast, and rounds a brick to a brick', () => {
  const p = pile({ unit: 'bricks', quantity_to_collect: 660, quantity_held: 240, quantity_outstanding: 420, required_rate_per_month: 60.87, quantity_confidence: 'drafted' }); assert.deepEqual([p.goal, p.left, p.rate, p.sure, p.done], [660, 420, 61, false, false]);
  assert.equal(pile({ unit: 'm²', quantity_to_collect: 15.68, quantity_held: 5, quantity_outstanding: 10.68 }).left, 10.7); assert.equal(pile({ unit: 'slates', quantity_to_collect: 60, quantity_held: 60, quantity_outstanding: 0 }).done, true);
});
