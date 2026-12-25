// The specification, read for somebody in a shop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byKind, code, colour, notes, per, scheme, sitsWith, tally } from '../../app/modules/materials/read.js';

const m = (id, more = {}) => ({ id, name: id, category: 'paint', status: 'idea', sort_order: 1, ...more });
test('what is settled comes first in its kind, and the kinds follow the build', () => {
  const g = byKind([m('Moss', { status: 'idea' }), m('Chalk', { status: 'chosen', sort_order: 9 }), m('Pine', { category: 'timber' }), m('Skim', { category: 'plaster' }), m('Gone', { status: 'rejected' }), m('Odd', { category: 'cork_board' })]);
  assert.deepEqual(g.map((x) => x.label), ['Plaster', 'Paint', 'Timber', 'Cork board']); assert.deepEqual(g[1].items.map((r) => r.id), ['Chalk', 'Moss']);
});
test('only a real colour reaches the page', () => { assert.equal(colour(m('a', { hex: '#aabbcc' })), '#aabbcc'); for (const hex of [null, 'red', '#abc', '#aabbcc;}', 'url(x)']) assert.equal(colour(m('a', { hex })), null); });
test('the scheme is what is chosen, and the ideas only until something is', () => {
  const rows = [m('a', { hex: '#111111' }), m('b', { hex: '#222222', status: 'chosen' }), m('c', { status: 'chosen' })]; assert.deepEqual(scheme(rows).items.map((r) => r.id), ['b']); assert.equal(scheme(rows.slice(0, 1)).settled, false); assert.equal(scheme(rows.slice(0, 1)).items.length, 1);
});
test('either material may say that the two sit together', () => {
  const door = m('Moss Door'); const floor = m('Old pine', { notes: 'Goes on: Hall\nMust sit with: Moss Door\nOil it twice' }); assert.deepEqual(sitsWith(door, [door, floor]).map((r) => r.id), ['Old pine']); assert.deepEqual(sitsWith(floor, [door, floor]).map((r) => r.id), ['Moss Door']);
  assert.deepEqual(notes(floor), { where: 'Hall', rest: ['Oil it twice'] }); assert.equal(notes(m('x', { room_name: 'Loft' })).where, 'Loft');
});
test('said the way it is asked for', () => {
  assert.equal(per('5 litres'), ' for 5 litres'); assert.equal(per('m²'), ' a square metre'); assert.equal(per(null), ''); assert.equal(code(m('Chalk', { brand: 'Example', colour_name: 'Chalk', colour_code: 'EX 1' })), 'Example, EX 1');
  assert.equal(tally([m('a'), m('b', { status: 'chosen' }), m('c', { status: 'bought' })]), '2 chosen, 1 idea');
});
