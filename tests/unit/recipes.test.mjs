// The recipe book's sums: filling a week, what is still needed, and
// amounts that read like a person wrote them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countdown, counted, cupboard, fill, lastHad, lineState, ovenAt, packs, pages, sayParts, standing, timerName, toBuy, wantsAir, week, weekNeeds } from '../../app/modules/recipes/sums.js';
import { minutes, stepMinutes } from '../../app/domain/recipes.js';
import { RECIPES } from '../../app/data/cookbook.js';
import { example } from '../../app/data/example.js';
import { isFree } from '../../app/domain/dates.js';

const T = '2027-01-14'; const e = example(T);
const onion = { id: 'onion', name: 'Onions', pack_qty: 3, unit: 'onion', aisle: 'Veg', stock: 'out' }; const mince = { id: 'mince', name: 'Mince', pack_qty: 500, unit: 'g', aisle: 'Meat', stock: 'out' }; const rice = { id: 'rice', name: 'Rice', pack_qty: 1000, unit: 'g', aisle: 'Dry', stock: 'ok' };
const dish = (id, main, x = {}) => ({ id, name: id, serves: 2, tags: [], steps: [], status: 'active', ingredients: [{ label: 'beef mince', quantity: 500, unit: 'g', product_id: 'mince' }, { label: 'onion', quantity: 1, unit: null, product_id: 'onion' }, { label: 'rice', quantity: 200, unit: 'g', product_id: 'rice' }, { label: 'salt', basic: true }], ...x });

test('seven nights, and only the empty ones are filled', () => {
  const nights = week(e.meals, T); assert.equal(nights.length, 7); const empty = nights.filter((n) => !n.meal).map((n) => n.key); const got = fill({ recipes: e.recipes, products: e.products, meals: e.meals, today: T }); assert.ok(got.length && got.every((g) => empty.includes(g.key)));
  const used = [...nights.filter((n) => n.meal).map((n) => n.meal.recipe_id), ...got.map((g) => g.recipe.id)]; assert.equal(new Set(used).size, used.length); for (const g of got) assert.ok(isFree(g.key) || minutes(g.recipe) <= 45, `${g.recipe.name} on ${g.key}`);
});
test('filters only ever take pages out', () => { const all = pages({ recipes: e.recipes, products: e.products, meals: e.meals, today: T }); const quick = pages({ recipes: e.recipes, products: e.products, meals: e.meals, today: T, filters: ['quick'] }); assert.equal(all.length, e.recipes.filter((r) => r.status === 'active').length); assert.ok(quick.length < all.length && quick.every((x) => minutes(x.recipe) <= 30)); });
test('in, on its way, or still to buy', () => {
  const c = cupboard({ products: [onion, mince, rice], basket: [{ product_id: 'onion', state: 'wanted' }], today: T }); assert.deepEqual(dish('a').ingredients.map((i) => lineState(i, c)), ['need', 'coming', 'in', 'in']); assert.equal(standing(dish('a'), c).text, 'To buy: beef mince. On the list: onion'); assert.deepEqual(toBuy(dish('a'), c, 2).map((x) => [x.label, x.quantity]), [['Mince', 2]]);
});
test('a week adds up: two dinners want two packs of mince and share the onions', () => {
  const meals = [{ on_date: T, recipe_id: 'a', status: 'planned' }, { on_date: '2027-01-16', recipe_id: 'b', status: 'planned' }, { on_date: '2027-01-17', recipe_id: 'a', status: 'dropped' }]; const need = weekNeeds({ meals, recipes: [dish('a'), dish('b')], products: [onion, mince, rice], basket: [], today: T }); assert.deepEqual(need.map((x) => [x.product_id, x.quantity]).sort(), [['mince', 2], ['onion', 1]]);
  assert.equal(weekNeeds({ meals: [{ ...meals[0], servings: 4 }], recipes: [dish('a')], products: [onion, mince, rice], basket: [], today: T }).find((x) => x.product_id === 'mince').quantity, 2); assert.equal(packs({ quantity: 510, unit: 'g', label: 'mince' }, mince), 1);
});
test('a counted thing agrees with its number', () => {
  const say = (label, quantity, f = 1, unit = null) => counted({ label, quantity, unit }, f); assert.match(say('peppers', 2, 0.5), /^1 pepper$/); assert.match(say('potatoes', 4, 0.25), /^1 potato$/); assert.match(say('potato', 1, 3), /^3 potatoes$/); assert.match(say('tins chopped tomatoes', 2, 0.5), /^1 tin chopped tomatoes$/); assert.match(say('tin chopped tomatoes', 1, 2), /^2 tins chopped tomatoes$/); assert.match(say('lemon', 1), /^1 lemon$/);
  assert.deepEqual(sayParts({ text: 'Fry {0} gently.' }, { ingredients: [{ label: 'onion', quantity: 1, unit: null }] }, 2), [{ text: 'Fry ' }, { mark: true, text: '2 onions' }, { text: ' gently.' }]);
});
test('no step in the book has a hole in it', () => { for (const r of e.recipes) for (const s of r.steps) for (const f of [0.5, 1, 3]) for (const p of sayParts(s, r, f)) assert.ok(p.text && !/undefined|NaN|\{/.test(p.text), `${r.name}: ${s.text}`); });
test('steps the house can help with', () => { assert.deepEqual(ovenAt('Oven to 200 fan.'), { degrees: 200, fan: true }); assert.equal(ovenAt('Rest it.'), null); assert.equal(wantsAir('Brown the mince'), true); assert.equal(wantsAir('Chop the onion'), false); assert.equal(timerName({ text: 'Boil {0}' }, { name: 'Curry', ingredients: [{ label: 'rice' }] }), 'Rice'); assert.equal(timerName({ text: 'Rest' }, { name: 'Curry', ingredients: [] }), 'Curry'); });
test('clocks and last time', () => { assert.deepEqual([countdown(61_000), countdown(3_600_000), countdown(-5)], ['1:01', '1:00:00', '0:00']); assert.equal(lastHad([{ recipe_id: 'a', on_date: '2027-01-02' }, { recipe_id: 'a', on_date: '2027-01-09', status: 'dropped' }, { recipe_id: 'a', on_date: T }], 'a', T), '2027-01-02'); });
test('no recipe promises to be quicker than its own steps', () => {
  assert.equal(stepMinutes([{ minutes: 8 }, { minutes: 30, alongside: true }, { minutes: 10 }, {}]), 38); assert.equal(stepMinutes([{ minutes: 10, alongside: true }, { minutes: 7 }, { minutes: 6 }]), 13);
  // A step nobody timed may take up to five minutes; two more is rounding.
  for (const r of RECIPES) { const least = stepMinutes(r.steps); const spare = r.steps.filter((s) => s.minutes === null).length * 5 + 2; assert.ok(r.cook_minutes >= least && r.cook_minutes <= least + spare, `${r.name}: says ${r.cook_minutes}, steps come to ${least}`); }
});
