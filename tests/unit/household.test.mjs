import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { example } from '../../app/data/example.js';
import { RECIPES } from '../../app/data/cookbook.js';
import { TABLES } from '../../app/data/tables.js';
import { composeBuilding } from '../../app/engine/building.js';
import * as chores from '../../app/domain/chores.js';
import * as shop from '../../app/domain/shopping.js';
import * as cook from '../../app/domain/recipes.js';
import * as dates from '../../app/domain/dates.js';
import * as bills from '../../app/domain/bills.js';
import * as goals from '../../app/domain/goals.js';
import { read } from '../../app/domain/capture.js';
import { local } from '../../app/kernel/time.js';

const today = '2027-01-13'; const d = example(today); // a Wednesday
const J = (p) => JSON.parse(readFileSync(new URL(`../../data/buildings/48-ameysford-road/${p}`, import.meta.url)));
const home = composeBuilding(J('building.json'), J('stages/post-extension.json'), J('variants/post-extension--lived-in.json'));

test('the example fills every collection, with ids that are its own', () => {
  for (const t of Object.keys(TABLES)) { assert.ok(d[t]?.length, t); assert.equal(new Set(d[t].map((r) => r.id)).size, d[t].length, t); }
});
test('every recipe step names an ingredient that exists, and reads as a sentence', () => {
  for (const r of d.recipes) for (const s of r.steps) { for (const [, i] of s.text.matchAll(/\{(\d+)\}/g)) assert.ok(r.ingredients[+i], `${r.name}: {${i}}`); const said = cook.sayStep(s, r, 1.5).map((p) => p.text).join(''); assert.ok(!/undefined|null|NaN|\{/.test(said), said); }
  assert.ok(RECIPES.length >= 20); const used = RECIPES.flatMap((r) => r.ingredients.map((i) => i[3])).filter(Boolean); for (const u of new Set(used)) assert.ok(d.products.some((p) => p.name === u), `no product called ${u}`);
});
test('amounts are said the way a cook says them', () => {
  assert.equal(cook.amount(0.5, 'head'), '\u00bd head'); assert.equal(cook.amount(1.5, ''), '1\u00bd'); assert.equal(cook.amount(3, 'tbsp'), '3 tbsp'); assert.equal(cook.amount(1200, 'g'), '1.2 kg'); assert.equal(cook.amount(333, 'g'), '330 g'); assert.equal(cook.amount(null, null), '');
});
test('need rises with lateness, sleeps out of season, and a skip buys time', () => {
  const c = { id: 'c', every_days: 10, importance: 3, minutes: 10, status: 'active' }; const log = (on, x = {}) => ({ chore_id: 'c', done_on: on, ...x });
  assert.equal(chores.need(c, [log('2027-01-13')], today), 0); assert.equal(chores.need(c, [log('2027-01-03')], today), 1); assert.equal(chores.need(c, [log('2026-12-24')], today), 2);
  assert.equal(chores.need({ ...c, months: [6] }, [log('2026-01-01')], today), 0); assert.equal(chores.need(c, [log('2026-12-24'), log('2027-01-12', { skipped: true })], today), 0); assert.equal(chores.need(c, [log('2027-01-13', { undone: true })], today), 1);
});
test('a round fits the time, does floors last, and never revisits a floor needlessly', () => {
  for (const minutes of [10, 20, 40, 90]) {
    const r = chores.planRound({ chores: d.chores, logs: d.chore_logs, today, minutes, building: home }); assert.ok(r.minutes <= minutes, `${r.minutes} of ${minutes}`); assert.ok(r.jobs.length > 0);
    const kinds = r.jobs.map((j) => (j.chore.order >= 4 ? 1 : 0)); assert.deepEqual(kinds, [...kinds].sort());
    const up = r.jobs.filter((j) => j.chore.order < 4).map((j) => (j.level === 'first' ? 0 : 1)); assert.deepEqual(up, [...up].sort()); assert.ok(Number.isFinite(r.metres)); assert.ok(r.path.every((p) => Number.isFinite(p.x)));
  }
});
test('shopping: what runs out is offered once, and not when already wanted', () => {
  const l = shop.likely({ products: d.products, basket: d.basket, today }); assert.ok(l.length > 3); assert.ok(l.every((x, i) => !i || x.left >= l[i - 1].left)); assert.ok(!l.some((x) => x.p.name === 'Spinach'));
});
test('bulk is only suggested when it is cheaper and will be used in time', () => {
  const p = { id: 'x', pack_qty: 9, typical_price: 5.4, reorder_interval_days: 18, keeps_days: 720 }; const o = (price, pack_qty) => [{ product_id: 'x', price, pack_qty, seen_on: today }];
  const b = shop.bulk(p, o(24.5, 54), today); assert.ok(Math.abs(b.saves - 7.9) < 0.01); assert.equal(Math.round(b.lasts), 108);
  assert.equal(shop.bulk(p, o(32, 54), today), null); assert.equal(shop.bulk({ ...p, keeps_days: 30 }, o(24.5, 54), today), null); assert.equal(shop.bulk(p, [{ product_id: 'x', price: 24.5, pack_qty: 54, seen_on: '2026-01-01' }], today), null);
});
test('a basket link holds only well-formed shop codes', () => {
  const products = [{ id: 'a', shop_ref: 'B000000001' }, { id: 'b', shop_ref: 'x&evil=1' }]; const l = shop.basketLink('Amazon', [{ product_id: 'a', quantity: 2 }, { product_id: 'b' }], products);
  assert.equal(l.covers, 1); assert.match(l.url, /ASIN\.1=B000000001&Quantity\.1=2$/); assert.equal(shop.basketLink('Amazon', [{ product_id: 'b' }], products), null);
});
test('occasions come with a day to buy by and a day to post by', () => {
  const o = dates.occasions({ people: d.people, occasions: d.occasions, today }); const x = o.find((q) => q.kind === 'christmas'); assert.equal(x.on, '2027-12-25'); assert.equal(x.buyBy, '2027-12-11'); assert.equal(x.postBy, '2027-12-18'); assert.equal(o[0].person.name, 'Priya'); assert.equal(o[0].turning, 36); assert.ok(o.every((q, i) => !i || q.days >= o[i - 1].days));
});
test('good days are free days, and two together say so', () => {
  const g = dates.goodDays({ events: d.events, today, days: 40 }); assert.ok(g.length > 4); for (const q of g) assert.ok(dates.isFree(q.key)); assert.ok(g.some((q) => q.run >= 2)); assert.ok(dates.isFree('2027-03-29'));
  const trip = d.events.find((e) => e.title.startsWith('Weekend by')); assert.ok(!g.some((q) => dates.onDay(d.events, q.key).includes(trip)));
});
test('what is typed is read as what was meant', () => {
  const r = (t) => read(t, { products: d.products, today });
  assert.equal(r('milk').product.name, 'Milk'); assert.equal(r('2 coffee beans').quantity, 2); assert.equal(r('buy drill bits').label, 'Drill bits');
  const e = r('Dentist Tuesday 3pm'); assert.deepEqual([e.kind, e.title, e.key, e.minutes], ['event', 'Dentist', '2027-01-19', 900]); assert.equal(r('Lunch with Rosa 14 Feb at 1').key, '2027-02-14'); assert.equal(r('Lunch with Rosa 14 Feb at 1').minutes, 780); assert.equal(r('call plumber tomorrow').key, '2027-01-14');
  assert.deepEqual([r('Clean the grill every 3 weeks').kind, r('Clean the grill every 3 weeks').every_days], ['chore', 21]); assert.equal(r('is the roof meant to creak').kind, 'inbox'); assert.equal(r('  '), null);
});
test('bills: a year adds up, payments land on real days, savings show their sum', () => {
  assert.equal(bills.totals([{ amount: 10, cadence: 'monthly' }, { amount: 52, cadence: 'annual' }, { amount: null }]).year, 172); assert.equal(bills.totals([{ amount: null }]).unknown, 1);
  const c = bills.coming([{ name: 'x', amount: 1, cadence: 'monthly', next_due_on: '2026-12-31' }], '2027-01-31', 60); assert.deepEqual(c.map((q) => q.on), ['2027-01-31', '2027-02-28', '2027-03-28'].slice(0, c.length));
  const s = bills.savings({ bills: d.bills, today }); assert.ok(s.length >= 3); assert.ok(s.every((x, i) => x.assumed && (!i || x.about <= s[i - 1].about)));
});
test('a goal to stop is counted in clear days; a missed week loses one week', () => {
  const g = { id: 'g', kind: 'avoid', target: 30, starts_on: '2027-01-01' }; assert.equal(goals.progress(g, [], today).line, '12 clear days'); assert.equal(goals.progress(g, [{ goal_id: 'g', on_date: '2027-01-12' }], today).line, '1 clear day');
  const w = goals.progress(d.goals[0], d.goal_logs, today); assert.equal(w.weeks.length, 12); assert.ok(w.weeks.filter((x) => x > 0).length > 8); const m = goals.progress({ id: 'm', kind: 'measure', start_value: 100, target: 80 }, [{ goal_id: 'm', on_date: today, value: 90 }], today); assert.equal(m.value, 0.5);
});
test('the calendar reads local days', () => { const e = d.events[0]; assert.equal(local(e.starts_at).minutes, 1110); assert.equal(dates.onDay(d.events, today)[0].title, 'Sam at choir'); });
