// Records: what is ending, what renews, and which room a note means.
import test from 'node:test';
import assert from 'node:assert/strict';
import { split, runningOut, used, renews, renewal, aYearOn, grouped, find, roomNamed } from '../../app/modules/records/help.js';

const R = (id, kind, title, x = {}) => ({ id, kind, title, status: 'active', ...x });
const list = [R('a', 'mot', 'Car MOT', { starts_on: '2026-03-18', ends_on: '2027-03-18' }), R('b', 'warranty', 'Boiler', { device: 'boiler', ends_on: '2030-02-07' }), R('c', 'where', 'Stopcock: under the kitchen sink'), R('d', 'certificate', 'Gas safety record', { ends_on: '2027-01-10' }), R('e', 'insurance', 'Old policy', { ends_on: '2027-01-20', status: 'closed' }), R('f', 'papers', 'Wills', { notes: 'Fire box, study.' })];

test('what is ending comes soonest first, with what has ended at the top', () => {
  assert.deepEqual(runningOut(list, '2027-01-14').map((r) => r.id), ['d', 'a']);
  assert.deepEqual(runningOut(list, '2027-01-14', 30).map((r) => r.id), ['d']);
});
test('a life is only drawn when both ends of it are known', () => {
  assert.equal(used(list[1], '2027-01-14'), null); assert.equal(used(list[0], '2026-03-18'), 0); assert.equal(used(list[0], '2028-01-01'), 1);
});
test('insurance and an MOT renew for a year, a warranty does not', () => {
  assert.ok(renews(list[0]) && !renews(list[1]) && !renews(list[5]));
  assert.deepEqual(renewal(list[0]), { starts_on: '2027-03-18', ends_on: '2028-03-18' });
  assert.equal(aYearOn('2028-02-29'), '2029-02-28');
});
test('a title gives up its answer', () => { assert.deepEqual(split('Stopcock: under the sink'), { name: 'Stopcock', answer: 'Under the sink' }); assert.equal(split('Wills').answer, null); });
test('every record is in exactly one group', () => { assert.equal(grouped(list).flatMap((g) => g.list).length, list.length); });
test('search needs every word, wherever it is written', () => { assert.deepEqual(find(list, 'fire study').map((r) => r.id), ['f']); assert.deepEqual(find(list, 'boiler warranty').map((r) => r.id), ['b']); assert.deepEqual(find([{ id: 'l', service: 'Bank', where_kept: 'Password manager' }], 'bank').length, 1); });
test('a note finds the room it means, or none', () => {
  const rooms = [{ id: 'k', name: 'Kitchen-diner' }, { id: 'h', name: 'Hallway' }, { id: 'l', name: 'Landing' }, { id: 'o', name: 'Office' }, { id: 's', name: 'Snug' }, { id: 'b3', name: 'Bedroom 3' }]; const at = (t) => roomNamed(t, rooms)?.id ?? null;
  assert.equal(at('Under the kitchen sink'), 'k'); assert.equal(at('Hall cupboard, top shelf'), 'h'); assert.equal(at('Fire box, study.'), 'o'); assert.equal(at('Bedroom 3, by the door'), 'b3'); assert.equal(at('Outside, by the front door'), null);
});
