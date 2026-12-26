// What belongs with what: one row, met from every side.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { alike, arrivals, datesFor, dinnerFor, dinners, endings, goalsFor, leadOf, papersIn, rulesOf, workIn } from '../../app/domain/joined.js';
import { ahead } from '../../app/modules/calendar/sums.js';

const T = '2027-01-14';
test('a delivery and a warranty each land on their day, and a late delivery is not lost', () => {
  const orders = [{ id: 'o1', shop: 'Grocer', status: 'placed', arrives_on: '2027-01-15' }, { id: 'o2', shop: 'Post', status: 'placed', arrives_on: '2027-01-11' }, { id: 'o3', shop: 'Old', status: 'arrived', arrives_on: T }]; const records = [{ id: 'r1', title: 'Kettle', status: 'active', ends_on: '2027-01-16' }, { id: 'r2', title: 'Gone', status: 'closed', ends_on: T }, { id: 'r3', title: 'Manual', status: 'active', ends_on: null }];
  const days = ahead({ events: [], clear: [], today: T, days: 5, arriving: arrivals(orders, T), ending: endings(records) }); const on = (k) => days.find((d) => d.key === k)?.items.map((x) => x.title) ?? [];
  assert.deepEqual(on(T), ['Post delivery']); assert.deepEqual(on('2027-01-15'), ['Grocer delivery']); assert.deepEqual(on('2027-01-16'), ['Kettle ends']);
});
test('a thing to buy knows the next dinner it is for', () => {
  const recipes = [{ id: 'dal', name: 'Dal', ingredients: [{ product_id: 'lentils' }] }, { id: 'pie', name: 'Pie', ingredients: [{ product_id: 'flour' }] }]; const meals = [{ id: 1, on_date: '2027-01-12', recipe_id: 'dal' }, { id: 2, on_date: '2027-01-19', recipe_id: 'dal' }, { id: 3, on_date: '2027-01-16', recipe_id: 'dal' }, { id: 4, on_date: '2027-01-15', recipe_id: 'dal', status: 'dropped' }];
  assert.equal(dinnerFor('lentils', meals, recipes, T).on, '2027-01-16'); assert.equal(dinnerFor('flour', meals, recipes, T), null); assert.equal(dinnerFor(null, meals, recipes, T), null); assert.equal(dinners([{ id: 5, on_date: T, label: 'Out' }], recipes)[0].meal.label, 'Out');
});
test('a device names the rules that listen to it and the ones that move it, through a scene too', () => {
  const lamp = { id: 'lamp', kind: 'lamp', room: 'hall', status: 'in_use' }; const eye = { id: 'eye', kind: 'motion', room: 'hall', status: 'in_use' };
  const house = { devices: [lamp, eye], scenes: [{ id: 'night', then: [{ type: 'set', target: { kind: 'lamp' }, set: { on: false } }] }], rules: [{ id: 'a', when: [{ type: 'state', target: { id: 'eye' } }], then: [{ type: 'tell', text: 'x' }] }, { id: 'b', when: [{ type: 'time', at: '23:00' }], then: [{ type: 'scene', scene: 'night' }] }, { id: 'c', when: [{ type: 'state', target: { kind: 'motion' } }], then: [{ type: 'set', target: { kind: 'lamp', room: 'same' }, set: { on: true } }] }] };
  assert.deepEqual(rulesOf(lamp, house).map((x) => [x.rule.id, x.hears, x.moves]), [['b', false, true], ['c', false, true]]); assert.deepEqual(rulesOf(eye, house).map((x) => x.rule.id), ['a', 'c']);
});
test('a room has its planned work and its papers, and never somebody else\'s', () => {
  const kitchen = { id: 'kitchen-diner', name: 'Kitchen', roomKey: 'kitchen' }; assert.deepEqual(workIn(kitchen, [{ id: 1, room_key: 'kitchen' }, { id: 2, room_key: 'loft' }, { id: 3 }]).map((j) => j.id), [1]); assert.deepEqual(workIn({ id: 'landing', name: 'Landing' }, [{ id: 3 }, { id: 4, room_key: null }]), []);
  const papers = papersIn(kitchen, [{ id: 'oven', kind: 'oven', room: 'kitchen-diner' }, { id: 'boiler', kind: 'boiler', room: 'loft' }], [{ id: 1, title: 'Oven', device: 'oven', status: 'active' }, { id: 2, title: 'Boiler', device: 'boiler', status: 'active' }, { id: 3, title: 'Stopcock: under the kitchen sink', status: 'active' }, { id: 4, title: 'Oven', device: 'oven', status: 'closed' }]); assert.deepEqual(papers.map((r) => r.id), [1, 3]);
});
test('every room in the plans is on the drawing it is planned for, or is outside it', () => {
  const plans = JSON.parse(readFileSync('data/fixtures/demo.json', 'utf8')); const keys = new Set(['as-bought', 'post-extension'].flatMap((s) => JSON.parse(readFileSync(`data/buildings/larch-house/stages/${s}.json`, 'utf8')).rooms.map((r) => r.roomKey)));
  assert.deepEqual(['kitchen', 'lounge', 'bathroom', 'office', 'dining', 'hallway', 'boot-room'].filter((k) => !keys.has(k)), []); assert.ok(plans.items.some((i) => keys.has(i.room_key)));
});
test('a goal finds its dates, a date finds its goal, and small words join nothing', () => {
  const goals = [{ id: 'g1', title: 'Two weekends away', kind: 'count', status: 'active' }, { id: 'g2', title: 'More walks', kind: 'weekly', status: 'active' }, { id: 'g3', title: 'No more pub lunches', kind: 'avoid', status: 'active' }]; const e = (id, title, at, x = {}) => ({ id, title, starts_at: at, ends_at: at + 1, ...x }); const events = [e('late', 'Weekend by the sea', 90), e('soon', 'Weekend in the hills', 50), e('gone', 'Weekend at home', 10), e('off', 'Weekend off', 60, { status: 'cancelled' }), e('walk', 'Walk with Priya', 70)];
  assert.deepEqual(datesFor(goals[0], events, 20).map((x) => x.id), ['soon', 'late']); assert.deepEqual(goalsFor(events[4], goals).map((g) => g.id), ['g2']); assert.deepEqual(goalsFor(e('p', 'Pub with Theo', 80), goals), []);
  assert.ok(!alike('A new coat', 'New Year lunch')); assert.ok(!alike('Keep a diary each week', 'Two weeks at home'));
});
test('a goal leads to the screen that helps with it, when there is one', () => {
  assert.equal(leadOf({ title: 'Buy a house' }).href, '#/road'); assert.equal(leadOf({ title: 'Cook something new' }).href, '#/recipes'); assert.equal(leadOf({ title: 'More short trips' }).href, '#/calendar?view=clear'); assert.equal(leadOf({ title: 'Read 12 books' }), null);
});
