// Settings: what has gone quiet, and what a copy of everything holds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { silent, undone, batteries, naming } from '../../app/domain/well.js';
import { copyName, copyOf } from '../../app/modules/system/help.js';
import { sayLists, LISTS } from '../../app/shell/words.js';
import { TABLES } from '../../app/data/tables.js';

const H = 3600e3; const T = 100 * H;
const D = (id, x = {}) => ({ id, name: id, kind: 'lamp', status: 'in_use', source: 'mqtt', ...x });

test('a thing is quiet after its own patience, and one not fitted never is', () => {
  const st = { a: { heard: T - H }, b: { heard: T - 4 * H }, c: { heard: T - 20 * H }, d: { heard: null }, e: { heard: null }, f: { heard: T, online: false }, g: { heard: T - 90 * H } };
  const list = [D('a'), D('b'), D('c', { battery: true }), D('d'), D('e', { status: 'planned' }), D('f'), D('g', { source: 'simulated' })];
  assert.deepEqual(silent(list, (id) => st[id], T).map((d) => d.id), ['b', 'd', 'f']);
});
test('only the latest instruction to a thing counts as not done', () => {
  const c = [{ device: 'a', at: 1, stage: 'failed' }, { device: 'a', at: 2, stage: 'applied' }, { device: 'b', at: 3, stage: 'applied' }, { device: 'b', at: 4, stage: 'failed' }];
  assert.deepEqual(undone(c).map((x) => x.device), ['b']);
});
test('batteries come lowest first and stop at the line', () => { const st = { a: { battery: 29.6 }, b: { battery: 6 }, c: { battery: 80 } }; assert.deepEqual(batteries(['a', 'b', 'c'].map((i) => D(i, { battery: true })), (id) => st[id]).map((x) => x.level), [6, 30]); });
test('every list that can fail to load has a name a person would use', () => { assert.deepEqual(Object.keys(TABLES).filter((t) => !LISTS[t]), []); assert.equal(sayLists(['bills', 'records']), 'Bills and records'); assert.equal(sayLists(['bills', 'records', 'spend', 'days']), 'Bills, records and 2 more'); assert.equal(sayLists(['basket']), 'The shopping list'); });
test('a few names are said, and the rest counted', () => { assert.deepEqual([naming(['a']), naming(['a', 'b']), naming(['a', 'b', 'c']), naming(['a', 'b', 'c', 'd'])], ['a', 'a and b', 'a, b and c', 'a, b and 2 more']); });
test('a copy says when, what, and that it is an example', () => { assert.equal(copyName('2027-01-14', 'example'), 'house-and-home-2027-01-14-example.json'); assert.equal(copyName('2027-01-14', 'live'), 'house-and-home-2027-01-14.json'); const c = copyOf({ gifts: [1, 2] }, { at: 0, version: '1', source: 'live' }); assert.deepEqual(c.counts, { gifts: 2 }); assert.equal(c.made, '1970-01-01T00:00:00.000Z'); });
