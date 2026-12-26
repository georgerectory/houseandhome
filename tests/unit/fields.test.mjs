// Forms: only what was changed is written, and what is wrong is said.
import test from 'node:test';
import assert from 'node:assert/strict';
import { changed, start, tidy, wrong } from '../../app/kernel/fields.js';
import { readList } from '../../app/modules/goals/help.js';
import { peopleIn } from '../../app/domain/joined.js';

const F = [{ key: 'name', label: 'Name', must: true }, { key: 'birthday', label: 'Birthday', type: 'day' }, { key: 'url', label: 'Link', type: 'url' }, { key: 'minutes', label: 'Minutes', type: 'number', min: 1 }, { key: 'rooms', label: 'Rooms', type: 'many' }, { key: 'cards', label: 'Cards', type: 'yes' }];

test('nothing touched is nothing written', () => {
  const row = { name: 'Priya', birthday: '1900-03-04', url: 'https://example.com', minutes: 10, rooms: ['kitchen'], cards: true }; assert.deepEqual(changed(F, start(F, row), row), {});
  assert.deepEqual(changed(F, { ...start(F, row), name: ' Priya K ' }, row), { name: 'Priya K' }); assert.deepEqual(changed(F, { ...start(F, row), url: '' }, row), { url: null });
  assert.deepEqual(changed(F, { ...start(F, row), rooms: [] }, row), { rooms: [] });
});
test('a birthday whose year nobody has said has no year', () => {
  assert.deepEqual(start(F, { birthday: '1900-03-04' }).birthday, { d: '4', m: '3', y: '' }); assert.equal(tidy(F[1], { d: '4', m: '3', y: '' }), '1900-03-04'); assert.equal(tidy(F[1], { d: '4', m: '3', y: '1988' }), '1988-03-04'); assert.equal(tidy(F[1], { d: '', m: '', y: '' }), null);
  assert.ok(wrong(F[1], { d: '31', m: '2', y: '' })); assert.equal(wrong(F[1], { d: '29', m: '2', y: '' }), null); assert.ok(wrong(F[1], { d: '4', m: '3', y: '88' })); assert.ok(wrong(F[1], { d: '4', m: '', y: '' }));
});
test('a web address is made whole, and only https', () => { assert.equal(tidy(F[2], 'example.com/a'), 'https://example.com/a'); assert.equal(tidy(F[2], 'http://example.com'), 'https://example.com'); assert.ok(wrong(F[2], 'not an address')); assert.equal(tidy(F[2], 'javascript:alert(1)').startsWith('https://'), true); });
test('what is needed, and what is too small, is said', () => { assert.ok(wrong(F[0], '  ')); assert.ok(wrong(F[3], '0')); assert.equal(wrong(F[3], '12'), null); assert.equal(wrong(F[3], ''), null); });

test('a pasted list leaves its heading behind and reads days and habits', () => {
  const l = readList('2028 resolutions:\nMy goals\n- Swim every Sunday\n- Gym on Monday and Thursday\n- 15 minutes reading a day\n- Learn to bake bread', '2027-12-26');
  assert.deepEqual(l.map((g) => [g.title, g.kind, g.target]), [['Swim every Sunday', 'weekly', 1], ['Gym on Monday and Thursday', 'weekly', 2], ['15 minutes reading a day', 'weekly', 7], ['Learn to bake bread', 'once', 1]]);
});

test('a date names somebody only when it can be nobody else', () => {
  const P = (id, name, x = {}) => ({ id, name, kind: 'contact', ...x }); const people = [P('a', 'Priya Shah'), P('b', 'Tom Reed'), P('c', 'Tom Hale'), P('d', 'Dale Plumbing', { trade: 'Plumber' }), P('m', 'Alex', { kind: 'member' })]; const said = (title, notes) => peopleIn({ title, notes }, people).map((p) => p.id);
  assert.deepEqual(said("Lunch at Priya's"), ['a']); assert.deepEqual(said('Tom round for tea'), []); assert.deepEqual(said('Tom Hale round'), ['c']); assert.deepEqual(said('Boiler', 'Dale Plumbing, 9 to 11'), ['d']); assert.deepEqual(said('Alex away'), []);
});
