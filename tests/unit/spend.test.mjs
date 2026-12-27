// What went out is counted once, from whichever list knows it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ledger, dueDays, moved, byShop, columns, total, unsure } from '../../app/domain/spend.js';
import { yearly, dueNext, coming } from '../../app/domain/bills.js';
import { period, beside, yearBefore, alike, called, bins, lately } from '../../app/domain/period.js';

const bill = (x) => ({ id: 'b', name: 'Water', amount: 41, cadence: 'monthly', next_due_on: '2027-01-31', is_active: true, confidence: 'drafted', ...x });

test('a bill falls due on its own day, and on the last of a short month', () => {
  assert.deepEqual(dueDays(bill(), '2026-10-15', '2027-01-14'), ['2026-10-31', '2026-11-30', '2026-12-31']);
  assert.deepEqual(dueDays(bill({ cadence: 'annual', next_due_on: '2027-03-02' }), '2025-01-01', '2027-01-14'), ['2025-03-02', '2026-03-02']);
  assert.deepEqual(dueDays(bill({ cadence: 'quarterly', next_due_on: '2027-02-10' }), '2026-07-01', '2027-01-14'), ['2026-08-10', '2026-11-10']);
  assert.deepEqual(dueDays(bill({ cadence: 'weekly', next_due_on: '2027-01-20' }), '2027-01-01', '2027-01-14'), ['2027-01-06', '2027-01-13']);
  assert.deepEqual(dueDays(bill({ starts_on: '2026-12-01' }), '2026-06-01', '2027-01-14'), ['2026-12-31']);
  assert.deepEqual(dueDays(bill({ next_due_on: null, due_day: 5 }), '2026-11-01', '2027-01-14'), ['2026-11-05', '2026-12-05', '2027-01-05']);
  assert.deepEqual(dueDays(bill({ next_due_on: null, due_day: null }), '2026-11-01', '2027-01-14'), []);
});

test('council tax in ten is not taken in February or March', () => {
  const c = bill({ next_due_on: '2027-02-21', amount: 186, free_months: [2, 3] }); assert.deepEqual(dueDays(c, '2026-01-01', '2026-06-30'), ['2026-01-21', '2026-04-21', '2026-05-21', '2026-06-21']);
  assert.equal(yearly(c), 1860); assert.equal(dueNext(c, '2027-01-25').on, '2027-04-21'); assert.deepEqual(coming([c], '2027-03-01', 60).map((x) => x.on), ['2027-04-21']);
});

test('a bill seen paid is counted as the payment, not twice', () => {
  const spend = [{ id: 's', on_date: '2026-12-29', amount: 43.5, what: 'WATER CO', category: 'bills', bill_id: 'b' }];
  const l = ledger({ spend, bills: [bill()] }, '2026-11-01', '2027-01-14'); assert.equal(l.length, 2); assert.equal(total(l), 43.5 + 41); assert.equal(unsure(l), 41); assert.equal(l[0].is, 'paid');
});

test('an order and its payment are one thing', () => {
  const orders = [{ id: 'o', shop: 'Amazon', placed_on: '2027-01-05', total: 15, status: 'arrived' }, { id: 'p', shop: 'Amazon', placed_on: '2027-01-06', total: 20, status: 'cancelled' }];
  const paid = [{ id: 's', on_date: '2027-01-07', amount: 15, what: 'AMAZON MKTPL', category: 'home' }];
  assert.equal(total(ledger({ orders }, '2027-01-01', '2027-01-14')), 15); assert.equal(total(ledger({ orders, spend: paid }, '2027-01-01', '2027-01-14')), 15);
});

test('money back takes away, and a closed line is gone', () => {
  const spend = [{ id: 'a', on_date: '2027-01-02', amount: 60, what: 'Coat', category: 'clothes' }, { id: 'b', on_date: '2027-01-09', amount: -60, what: 'Coat', category: 'clothes' }, { id: 'c', on_date: '2027-01-09', amount: 9, what: 'Typed twice', category: 'other', status: 'closed' }];
  const l = ledger({ spend }, '2027-01-01', '2027-01-31'); assert.equal(total(l), 0); assert.equal(byShop(l)[0].n, 2);
  assert.equal(moved(l, [{ kind: 'fun', amount: 10 }])[0].kind, 'fun');
});

test('columns hold everything in the period and no more', () => {
  const p = period('month', null, '2027-01-14'); const l = ledger({ spend: [{ id: 'a', on_date: '2027-01-02', amount: 60, what: 'x', category: 'fun' }] }, p.from, p.upto); const c = columns(l, bins(p, '2027-01-14')); assert.equal(c.length, 31); assert.equal(c[1].total, 60); assert.equal(c.reduce((a, x) => a + x.total, 0), 60); assert.ok(c[20].ahead);
});

test('periods: like meets like', () => {
  const t = '2027-01-14'; const m = period('month', null, t); assert.equal(called(m, t), 'January'); assert.equal(alike(yearBefore(m, t), m).upto, '2026-01-14'); assert.equal(called(beside(m, -1, t), t), 'December 2026');
  assert.equal(period('week', '2027-01-13', t).name, '2027-01-11'); assert.equal(yearBefore(period('week', null, t), t).from, '2026-01-12'); assert.equal(period('month', '2031-01', t).name, '2027-01', 'nothing after today');
  assert.deepEqual(lately(m, 3, t).map((p) => p.name), ['2026-11', '2026-12', '2027-01']); assert.equal(alike(period('month', '2027-02', '2027-03-31'), period('month', '2027-03', '2027-03-31')).upto, '2027-02-28');
});
