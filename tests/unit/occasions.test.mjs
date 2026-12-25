// Birthdays, cards and Christmas: what is next, and by when.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextMove, money, readIdea, season, posting, layOut, nextState, nextCard, shops } from '../../app/modules/occasions/help.js';

const o = { present: true, card: true, buyBy: '2027-01-12', postBy: '2027-01-17', on: '2027-01-20' }; const T = '2027-01-10'; const g = (state) => ({ state });
test('the one thing to do goes: find, buy, write, post, wrap, ready', () => {
  const says = (gifts, card) => nextMove(o, gifts, card && { state: card }, T).what;
  assert.equal(says([], null), 'Find a present'); assert.equal(says([g('idea')], null), 'Buy the present'); assert.equal(says([g('bought')], null), 'Write the card'); assert.equal(says([g('bought')], 'written'), 'Post the card'); assert.equal(says([g('ordered')], 'posted'), 'Present on its way'); assert.equal(says([g('bought')], 'posted'), 'Wrap it'); assert.equal(says([g('wrapped')], 'posted'), 'All ready'); assert.equal(says([g('wrapped')], 'none'), 'All ready');
});
test('late is late only once the day has passed', () => { assert.equal(nextMove(o, [], null, '2027-01-12').late, false); assert.equal(nextMove(o, [], null, '2027-01-13').late, true); });
test('a day with no present asked for never nags about one', () => { assert.equal(nextMove({ ...o, present: false }, [], { state: 'posted' }, T).what, 'All ready'); });
test('spent counts what is bought; an idea is only an idea', () => { assert.deepEqual(money([{ state: 'ordered', price: 9 }, { state: 'given', price: 14 }, { state: 'idea', price: 28 }, { state: 'idea', price: null }]), { spent: 23, ideas: 28, unpriced: 1 }); });
test('an idea is read with its price and its link', () => {
  assert.deepEqual(readIdea('Garden kneeler \u00a332'), { idea: 'Garden kneeler', price: 32, url: null });
  assert.deepEqual(readIdea('https://www.example.com/a?b=1'), { idea: 'Something from example.com', price: null, url: 'https://www.example.com/a?b=1' });
  assert.equal(readIdea('   '), null); assert.equal(readIdea('Tea http://plain.example').url, null);
});
test('the Christmas meant is the one just gone, until Twelfth Night', () => { assert.equal(season('2027-01-06'), 2026); assert.equal(season('2027-01-07'), 2027); assert.equal(season('2026-12-25'), 2026); });
test('posting days are given as published, or say whose year they are', () => { const p = posting(2026, '2026-12-08'); assert.ok(p.sure); assert.deepEqual(p.days.map((d) => d.days), [3, 10, 13, 15]); const q = posting(2027, '2027-12-01'); assert.ok(!q.sure); assert.equal(q.from, 2026); });
test('marks that would touch go down a line', () => { const l = layOut([{ days: 6 }, { days: 9 }, { days: 200 }], 340); assert.deepEqual(l.map((x) => x.lane), [0, 1, 0]); });
test('given and posted are the end', () => { assert.equal(nextState('given'), null); assert.equal(nextState('ordered'), 'bought'); assert.equal(nextCard('posted'), null); assert.equal(nextCard('none'), null); });
test('a shop is a search over https with the words made safe', () => { for (const s of shops('Tea & "cake"')) { assert.ok(s.url.startsWith('https://')); assert.ok(s.url.includes('Tea%20%26%20%22cake%22')); } });
