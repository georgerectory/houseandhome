// The money behind the work, read for a screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fillsFirst, otherwise, queue, shareOut, standing } from '../../app/modules/money/sums.js';
import { leftOut, missing, neverFits, rollup, spans, spareAt, whole, WAYS } from '../../app/home/plans/costs.js';
import { cashPlan } from '../../app/engine/cash-plan.js';

const d = JSON.parse(readFileSync(new URL('../../data/fixtures/demo.json', import.meta.url), 'utf8')); const pence = (n) => Math.round(n * 100);
const item = (id, more = {}) => ({ id, title: id, status: 'planned', priority: 1, cost_expected: 100, cost_confidence: 'confirmed', allocated_balance: 0, ...more });

test('the pot saves for what the database would: open, priced, from the pot, not yet paid for', () => {
  const x = { items: [item('a'), item('b', { status: 'done' }), item('c', { cost_expected: null }), item('d', { cost_expected: 0 }), item('e', { funding_stream: 'advance' }), item('f', { allocated_balance: 100 }), item('g', { allocated_balance: 40, priority: 2 })] };
  assert.deepEqual(queue(x).map((q) => q.id), ['a', 'g']); const s = standing(x); assert.deepEqual([s.cost, s.aside, s.left, s.paid], [300, 140, 160, 1]); assert.equal(otherwise(x)[0].value, 100);
});

test('to find, put aside and paid another way come to the cost of all the work', () => {
  const s = standing(d); const other = otherwise(d).reduce((n, o) => n + o.value, 0); const work = whole(rollup(d.cost_rollup, 'room', d.rooms)).base;
  assert.equal(pence(s.left + s.aside + other), pence(work)); assert.equal(pence(s.how.reduce((n, h) => n + h.value, 0)), pence(s.left));
});

test('the three ways to add up the work agree, and no key is shown raw', () => {
  const sums = WAYS.map((w) => pence(whole(rollup(d.cost_rollup, w.id, d.rooms)).base)); assert.equal(new Set(sums).size, 1);
  for (const w of WAYS) for (const r of rollup(d.cost_rollup, w.id, d.rooms)) assert.ok(!/_|^P\d/.test(r.label), r.label);
});

test('every penny of a deposit goes somewhere', () => { for (const n of [50, 400, 1750]) assert.equal(Math.round(shareOut(d, n).reduce((a, r) => a + r.amount, 0) * 1e6), n * 1e6); });

test('there are no months until the amount and every price are confirmed', () => {
  const x = (conf, pot) => ({ pot: { contribution_confidence: pot }, items: [item('a'), item('b', { priority: 2, cost_confidence: conf })] });
  assert.equal(fillsFirst(x('drafted', 'confirmed'), 50).dated, false); assert.equal(fillsFirst(x('confirmed', 'drafted'), 50).dated, false); assert.equal(fillsFirst(x('confirmed', 'confirmed'), 50).dated, true); assert.deepEqual(fillsFirst(x('drafted', 'drafted'), 50).list.map((r) => r.id), ['a', 'b']); assert.deepEqual(fillsFirst(d, 0).list, []);
});

test('over time each group follows the last, and what is left out is said', () => {
  const vars = [['income.net_pay_now', 2980], ['costs.planned_post_move', { total: 2480 }], ['cash.works_buffer', 4000], ['income.net_per_3k_gross', 125], ['income.pay_rise_month', [2027, 9]]].map(([key, value]) => ({ key, value }));
  const p = cashPlan(vars, d.cost_rollup, {}); const s = spans(p, p.plain); assert.equal(s.length, p.items.length); s.forEach((g, i) => { if (i) assert.equal(g.from, s[i - 1].to); assert.ok(g.to >= g.from); });
  assert.deepEqual(spareAt(p), { now: 500, next: { from: '2027-09', amount: 625 } }); assert.ok(leftOut(d.cost_rollup, p) > 0); assert.deepEqual(missing(cashPlan([], [], {})), ['take-home pay and the planned monthly costs', 'the cash kept for the work', 'work with prices']);
});

test('what never fits says so, and that the way round it is a choice', () => {
  const at = (label, to) => ({ label, to }); assert.equal(neverFits([at('Kitchen', 3)]), null); assert.match(neverFits([at('Kitchen', 3), at('Loft', null)]), /^Loft does not fit in 20 years\. .*yours to decide\.$/); assert.match(neverFits(['A', 'B', 'C', 'D'].map((x) => at(x, null))), /^A, B and 2 more do not fit/);
});
