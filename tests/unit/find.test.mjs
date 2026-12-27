// Find or add: what somebody meant is found, however it was typed, and
// Enter only writes something down when it can mean nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { search, plainly, onlyDay, plain, slips } from '../../app/shell/match.js';
import { read } from '../../app/domain/capture.js';

const T = (title, words = '', x = {}) => ({ title, words, boost: 0, ...x });
const LIST = [T('Milk', 'dairy'), T('Priya', 'friend'), T('Dishwasher', 'kitchen'), T('Living room', 'room', { boost: 2 }), T('Lights and blinds', 'lamps bulbs scenes switch', { boost: 3 }), T('Bins out', '', { sort: 'date' }), T('Bin bags', 'household', { boost: -1 }), T('Fuse board: hall cupboard', 'where', { sort: 'place' }), T('Energy and water', 'electricity gas', { boost: 3 }), T('Settings', 'dark mode colours', { boost: 3 }), T('Cutlery', 'eight setting canteen'), T('Office radiator', 'office radiator'), T('Caf\u00e9 table'), T('Warmth and air', 'heating thermostat radiators temperature', { boost: 3 })];
const first = (q) => search(q, LIST)[0]?.title ?? null;

test('a slip of the thumb still finds it', () => { assert.deepEqual(['pryia', 'mlik', 'dishwsher', 'setings', 'livingroom'].map(first), ['Priya', 'Milk', 'Dishwasher', 'Settings', 'Living room']); assert.equal(slips('pryia', 'priya', 2), 1); });
test('what fits as typed is never joined by what nearly does', () => { assert.deepEqual(search('milk', LIST).map((x) => x.title), ['Milk']); });
test('a question is read for what it is about', () => { assert.deepEqual(['turn off the lights', 'when are the bins', 'how much electricity', 'where is the fuse box', 'temperature in office'].map(first), ['Lights and blinds', 'Bins out', 'Energy and water', 'Fuse board: hall cupboard', 'Office radiator']); });
test('the thing with that very name comes first', () => { assert.equal(first('settings'), 'Settings'); assert.equal(first('bins out'), 'Bins out'); });
test('accents and full stops make no difference, and nonsense finds nothing', () => { assert.equal(plain('Caf\u00e9, table!'), 'cafe table'); assert.equal(first('cafe'), 'Caf\u00e9 table'); assert.deepEqual(search('xyzzy', LIST), []); assert.deepEqual(search('  ', LIST), []); });

const products = ['Milk', 'Oats', 'Eggs', 'Bread'].map((name) => ({ id: name, name, status: 'active' })); const today = '2027-01-14'; const r = (q) => read(q, { products, today, at: 450 });
test('Enter adds only what can mean nothing else', () => {
  for (const q of ['buy oat milk', '2 milk', 'milk', 'eggs, bread', 'dentist friday 3pm', 'clean oven every month', 'spent 12.50 at the bakery', 'gas reading 3107.4']) assert.equal(plainly(r(q), q), true, q);
  for (const q of ['tuesday', 'something about the stairs']) assert.equal(plainly(r(q), q), false, q);
});
test('a day by itself asks about the day', () => { assert.equal(onlyDay(r('tuesday'), 'tuesday'), true); assert.equal(onlyDay(r('dentist tuesday'), 'dentist tuesday'), false); });
test('oat milk is one thing, and eggs milk bread are three', () => { assert.equal(r('buy oat milk').items, undefined); assert.equal(r('buy oat milk').label, 'Oat milk'); assert.equal(r('eggs milk bread').items.length, 3); });
