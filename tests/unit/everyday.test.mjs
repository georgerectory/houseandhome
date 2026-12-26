// Small everyday things that once went wrong, each held to what it should
// do: a word read as the wrong shopping, a bill that crept, a day that
// ran on into the next.
import test from 'node:test';
import assert from 'node:assert/strict';
import { known, read } from '../../app/domain/capture.js';
import { onList, likely } from '../../app/domain/shopping.js';
import { readLine, timesOf } from '../../app/domain/when.js';
import { nextOf, occasions, onDay } from '../../app/domain/dates.js';
import { coming, live, savings, splitTotals } from '../../app/domain/bills.js';
import { progress } from '../../app/domain/goals.js';
import { amount, factorFor, sayIngredient } from '../../app/domain/recipes.js';
import { isDinner } from '../../app/modules/recipes/sums.js';
import { readIdea } from '../../app/modules/occasions/help.js';
import { copyOf } from '../../app/modules/system/help.js';
import { readList } from '../../app/modules/shopping/sums.js';

const today = '2027-01-13'; // a Wednesday
const P = (name, x = {}) => ({ id: name, name, status: 'active', ...x });
const products = ['Milk', 'Butter', 'Eggs', 'Bread', 'Olive oil', 'Rice', 'Pasta', 'Cheddar', 'Toilet rolls', 'Coffee beans', 'Semi-skimmed milk', 'Chopped tomatoes'].map((n) => P(n));
const what = (t) => known(t, products)?.name ?? null;

test('a usual is found by its own name, never by being part of a longer one', () => {
  assert.deepEqual(['milk', 'egg', 'rolls', 'tomato', 'semi-skimmed', 'toilet roll'].map(what), ['Milk', 'Eggs', 'Toilet rolls', 'Chopped tomatoes', 'Semi-skimmed milk', 'Toilet rolls']);
  assert.deepEqual(['milk chocolate', 'butter beans', 'olives', 'rice pudding', 'pasta sauce', 'eggshell paint'].map(what), [null, null, null, null, null, null]);
  assert.equal(read('butter beans', { products, today }).kind, 'inbox', 'not known, so not guessed at'); assert.equal(read('buy butter beans', { products, today }).label, 'Butter beans');
});
test('several things in one breath are several things', () => {
  const list = (t) => readList(t, products, today).map((x) => `${x.quantity} ${x.product?.name ?? `(${x.label})`}`);
  assert.deepEqual(list('butter and cheddar'), ['1 Butter', '1 Cheddar']); assert.deepEqual(list('eggs milk bread'), ['1 Eggs', '1 Milk', '1 Bread']); assert.deepEqual(list('2 milk, olive oil and 3 eggs'), ['2 Milk', '1 Olive oil', '3 Eggs']);
  assert.deepEqual(list('salt and vinegar crisps'), ['1 (Salt and vinegar crisps)']); assert.deepEqual(list('milk chocolate'), ['1 (Milk chocolate)']); assert.deepEqual(list('butter beans, rice pudding'), ['1 (Butter beans)', '1 (Rice pudding)']);
});
test('a thing put off comes back on its day, and is never in neither place', () => {
  const b = { product_id: 'Milk', state: 'not_now', until: '2027-01-13' }; assert.equal(onList(b, '2027-01-12'), false); assert.equal(onList(b, today), true); assert.equal(onList({ ...b, until: null }, today), false);
  assert.deepEqual(likely({ products: [P('Milk', { reorder_interval_days: 5, last_bought_on: '2027-01-01' })], basket: [b], today }), [], 'on the list, so not also running low');
});
test('a chocolate bar is not a date, and a time that has gone is tomorrow', () => {
  assert.equal(read('6 mars bars', { products, today }).kind, 'inbox'); assert.equal(read('buy 6 mars bars', { products, today }).quantity, 6);
  assert.equal(read('Dentist 3pm', { today, at: 14 * 60 }).key, today); assert.equal(read('Dentist 3pm', { today, at: 16 * 60 }).key, '2027-01-14'); assert.equal(read('Dentist today 3pm', { today, at: 16 * 60 }).key, today);
  assert.equal(read('Lunch 14 March', { today }).key, '2027-03-14'); assert.equal(read('Lunch 14 sept', { today }).key, '2027-09-14');
  const away = read('Away 7 to 14 Aug', { today }); assert.deepEqual([away.kind, away.key, away.days, away.title], ['event', '2027-08-07', 8, 'Away']);
});
test('a whole day ends before the next begins', () => {
  const e = { title: 'Away', ...timesOf(readLine('Away Saturday', { today })) }; assert.equal(onDay([e], '2027-01-16').length, 1); assert.equal(onDay([e], '2027-01-17').length, 0);
  const late = { ...e, all_day: false, ends_at: e.ends_at + 60_000 }; assert.equal(onDay([late], '2027-01-17').length, 0, 'midnight is the end of its own day');
});
test('a birthday on the 29th of February is kept every year', () => {
  assert.equal(nextOf(2, 29, today), '2027-02-28'); assert.equal(nextOf(2, 29, '2028-01-01'), '2028-02-29');
  const [o] = occasions({ people: [{ id: 'p', name: 'Jo', birthday: '2000-02-29', status: 'active' }], today }); assert.deepEqual([o.on, o.days, o.turning], ['2027-02-28', 46, 27]);
});
test('a bill keeps its own day, and one that has ended asks for nothing', () => {
  const b = { id: 'b', name: 'x', amount: 10, cadence: 'monthly', confidence: 'confirmed' }; const on = (x, t = today, n = 90) => coming([{ ...b, ...x }], t, n).map((c) => c.on);
  assert.deepEqual(on({ next_due_on: '2027-01-31' }), ['2027-01-31', '2027-02-28', '2027-03-31']); assert.deepEqual(on({ due_day: 31 }), ['2027-01-31', '2027-02-28', '2027-03-31']); assert.deepEqual(on({ due_day: 5 }, today, 30), ['2027-02-05']);
  assert.deepEqual(on({ due_day: 1, cadence: 'annual' }), [], 'a year\'s bill needs its month'); assert.deepEqual(on({ next_due_on: '2027-01-20', ends_on: '2027-02-01' }), ['2027-01-20']);
  const over = { ...b, next_due_on: '2026-12-01', ends_on: '2026-12-31', previous_amount: 1 }; assert.deepEqual(live([over], today), []); assert.equal(splitTotals([over], today).sure.year, 0); assert.deepEqual(savings({ bills: [over], today }), []);
});
test('a goal with no year or no beginning still adds up', () => {
  const g = { id: 'g', title: 'Books', kind: 'count', target: 4, status: 'active' }; assert.equal(progress(g, [{ goal_id: 'g', on_date: '2027-01-02', value: 2 }, { goal_id: 'g', on_date: '2026-12-30', value: 1 }], today).line, '2 of 4');
  assert.equal(progress({ ...g, kind: 'avoid', target: 30 }, [], today).line, '0 clear days');
});
test('a small amount is a pinch, and a recipe that never says how many is made as written', () => {
  assert.deepEqual([amount(0.05, 'tsp'), amount(0.4, 'g'), amount(0.5, 'ml'), amount(0.25, 'tsp')], ['a pinch', 'a pinch', 'a drop', '\u00bc tsp']); assert.equal(sayIngredient({ label: 'salt', quantity: 0.1, unit: 'tsp' }, 0.5), 'a pinch of salt');
  assert.equal(factorFor({ serves: null }, 4), 1); assert.equal(factorFor({ serves: 2 }, 3), 1.5); assert.equal(factorFor({ serves: 4 }, null), 1);
  assert.equal(isDinner({ tags: ['baking'] }), false); assert.equal(isDinner({ tags: ['quick'] }), true);
});
test('a price over a thousand is read whole', () => { assert.equal(readIdea('Bike \u00a31,250').price, 1250); assert.equal(readIdea('Bike \u00a31,250').idea, 'Bike'); assert.equal(readIdea('Socks \u00a39.50, blue').price, 9.5); assert.equal(readIdea('Kneeler \u00a332, green').price, 32); });
test('a copy that could not hold everything says so', () => {
  const at = Date.parse('2027-01-13T10:00:00Z'); const all = copyOf({ basket: [1] }, { at, version: '1', source: 'live' }); assert.equal(all.whole, true); assert.equal('missing' in all, false);
  const some = copyOf({ basket: [] }, { at, version: '1', source: 'live', missing: { people: 'timeout' }, waiting: 2 }); assert.deepEqual([some.whole, some.missing, some.waiting], [false, { people: 'timeout' }, 2]);
});
