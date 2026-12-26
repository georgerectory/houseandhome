// What one person must not see, in lists, sums, counts and copies alike.
import test from 'node:test';
import assert from 'node:assert/strict';
import { giftsFor, goalsFor, takeaway, giftSeen, goalSeen } from '../../app/domain/private.js';
import { money, nextMove } from '../../app/modules/occasions/help.js';
import { example } from '../../app/data/example.js';

const gifts = [
  { id: 'open', person_id: 'rosa', price: 20, state: 'bought', hidden_from: null, status: 'active' },
  { id: 'boots', person_id: 'sam', price: 110, state: 'bought', hidden_from: 'sam', status: 'active' },
  { id: 'needle', person_id: 'alex', price: 35, state: 'idea', hidden_from: 'alex', status: 'active' },
  { id: 'slip', person_id: 'sam', price: 5, state: 'idea', hidden_from: null, status: 'active' },
  { id: 'gone', person_id: 'rosa', price: 99, state: 'idea', hidden_from: null, status: 'closed' },
];
const ids = (l) => l.map((x) => x.id);

test('a present hidden from somebody is not in their list, and is in the other\'s', () => {
  assert.deepEqual(ids(giftsFor(gifts, 'sam')), ['open', 'needle']); assert.deepEqual(ids(giftsFor(gifts, 'alex')), ['open', 'boots', 'slip']);
});
test('a present for the person looking is kept back even if nobody hid it', () => { assert.ok(!giftSeen(gifts[3], 'sam')); });
test('nor is it in what was spent, what is still an idea, or how many', () => {
  const s = money(giftsFor(gifts, 'sam')); assert.equal(s.spent, 20); assert.equal(s.ideas, 35); assert.equal(giftsFor(gifts, 'sam').length, 2);
  const a = money(giftsFor(gifts, 'alex')); assert.equal(a.spent, 130); assert.equal(a.ideas, 5);
});
test('nor in what is left to do for a day', () => { const o = { present: true, card: false, buyBy: '2027-01-01', on: '2027-01-09' }; assert.equal(nextMove(o, giftsFor(gifts, 'sam').filter((g) => g.person_id === 'sam'), null, '2026-12-20').what, 'Find a present'); });
test('on a screen anybody can walk past, nothing hidden from anybody shows', () => { assert.deepEqual(ids(giftsFor(gifts, null)), ['open', 'slip']); });

test('a goal shows to its owner and nobody else, private or not', () => {
  const g = [{ id: 'a', owner: 'alex', private: false }, { id: 's', owner: 'sam', private: true }, { id: 'both', owner: null }]; assert.deepEqual(ids(goalsFor(g, 'alex')), ['a', 'both']); assert.deepEqual(ids(goalsFor(g, 'sam')), ['s', 'both']); assert.deepEqual(ids(goalsFor(g, null)), ['both']); assert.ok(!goalSeen(g[1], undefined));
});

for (const day of ['2027-01-14', '2026-12-08']) for (const who of ['alex', 'sam', null]) test(`a copy taken by ${who ?? 'a wall panel'} on ${day} holds no secret, and does not say there was one`, () => {
  const all = example(day); const copy = takeaway(all, who); const text = JSON.stringify(copy);
  for (const g of all.gifts) if (g.hidden_from && (!who || g.hidden_from === who)) assert.ok(!text.includes(g.idea), g.idea);
  const theirs = all.goals.filter((g) => g.owner && g.owner !== who); for (const g of theirs) { assert.ok(!text.includes(`"${g.title}"`), g.title); assert.ok(!copy.goal_logs.some((l) => l.goal_id === g.id)); }
  assert.doesNotMatch(text, /left out|removed|withheld/i);
  assert.equal(copy.recipes.length, all.recipes.length); assert.equal(copy.bills.length, all.bills.length);
});

test('what is set aside for somebody is kept from them, and from a screen anybody can walk past', () => {
  const all = { people: [{ id: 'alex', kind: 'member' }, { id: 'sam', kind: 'member' }, { id: 'rosa', kind: 'contact' }], goals: [], goal_logs: [], gifts: [], budgets: [{ person_id: 'sam', amount: 100 }, { person_id: 'rosa', amount: 40 }] };
  const has = (who) => takeaway(all, who).budgets.map((b) => b.person_id); assert.deepEqual(has('alex'), ['sam', 'rosa']); assert.deepEqual(has('sam'), ['rosa']); assert.deepEqual(has(null), ['rosa']);
});
