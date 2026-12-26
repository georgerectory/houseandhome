// Goals on the screen: a pasted list, a year on one scale, and no scolding.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readGoal, readList, yearOf, marks, sayGoal, running, keptOf, finished, groupOf, sayRead, beginsOn } from '../../app/modules/goals/help.js';
import { progress, wantsToday } from '../../app/domain/goals.js';

const is = (line, want) => { const g = readGoal(line); for (const [k, v] of Object.entries(want)) assert.equal(g[k], v, `${line}: ${k}`); };
test('a pasted line is read as the sort of goal it is', () => {
  is('Gym 3 times a week', { kind: 'weekly', target: 3, title: 'Gym' }); is('- swim twice a week', { kind: 'weekly', target: 2, title: 'Swim' }); is('Stretch every day', { kind: 'weekly', target: 7, title: 'Stretch' }); is('4. Call home weekly', { kind: 'weekly', target: 1, title: 'Call home' });
  is('Read 12 books', { kind: 'count', target: 12, title: 'Read 12 books' }); is('Dinner out once a month', { kind: 'count', target: 12, title: 'Dinner out' }); is('Bake bread two times a month', { kind: 'count', target: 24 });
  is('Stop buying lunch', { kind: 'avoid', target: 90 }); is('No sugar for 30 days', { kind: 'avoid', target: 30, title: 'No sugar' }); is('Less phone', { kind: 'avoid' });
  is('Save \u00a32,000', { kind: 'measure', target: 2000, unit: 'pounds', start_value: 0 }); is('Save \u00a35k', { target: 5000 }); is('Run 5 km from 34 to 28 minutes', { kind: 'measure', start_value: 34, target: 28, unit: 'minutes', title: 'Run 5 km' });
  is('Run 10k', { kind: 'once' }); is('Sort out the wills', { kind: 'once', title: 'Sort out the wills' });
});
test('blank lines, bullets and boxes are not goals', () => { assert.deepEqual(readList('\n - \n\u2022 Paint the shed\n[ ] Learn chess\n').map((g) => g.title), ['Paint the shed', 'Learn chess']); });
test('a year begun on 1 January runs January to December, and stays there', () => {
  const g = [{ starts_on: '2027-01-01' }]; for (const t of ['2027-01-14', '2027-07-01', '2027-12-31']) { const y = yearOf(g, t); assert.equal(y.from, '2027-01-01'); assert.equal(y.months[0].name, 'Jan'); assert.equal(y.months.length, 12); assert.ok(y.now >= 0 && y.now < 1); }
  assert.equal(yearOf(g, '2028-03-05').from, '2027-04-01'); assert.equal(yearOf([], '2027-05-09').from, '2027-05-01');
});
test('a count draws only the year it counts', () => { const g = { id: 'f', kind: 'count', target: 6, year: 2027, starts_on: '2026-11-01' }; const logs = [{ id: 1, goal_id: 'f', on_date: '2026-12-05', value: 1 }, { id: 2, goal_id: 'f', on_date: '2027-01-08', value: 1 }]; const m = marks(g, logs, yearOf([g], '2027-01-14'), '2027-01-14'); assert.equal(m.bars.length, 1); assert.equal(progress(g, logs, '2027-01-14').line, '1 of 6'); });
test('a measure never draws backwards', () => { const g = { id: 's', kind: 'measure', target: 100, start_value: 0, starts_on: '2027-01-05' }; const y = yearOf([g], '2027-02-01'); const m = marks(g, [{ id: 1, goal_id: 's', on_date: '2027-01-03', value: 10 }, { id: 2, goal_id: 's', on_date: '2027-01-20', value: 40 }], y, '2027-02-01').line; assert.ok(m.every((p, i) => !i || p.x > m[i - 1].x)); assert.equal(m[1].v, 0.4); });
test('a run is of full weeks, and an unfinished week never breaks it', () => { assert.equal(running([1, 0.5, 1, 1, 0.3]), 2); assert.equal(running([1, 0.5, 1, 1, 1]), 3); assert.equal(running([0, 0]), 0); });
test('weeks kept are out of the weeks it has been going', () => {
  const w = [...Array(9).fill(0), 1, 0.5, 0]; const g = { starts_on: '2026-12-28' }; assert.deepEqual(keptOf(g, w, '2027-01-14'), { kept: 1, of: 2 }); assert.deepEqual(keptOf({ starts_on: '2027-01-12' }, w, '2027-01-14'), { kept: 0, of: 0 }); assert.equal(keptOf({ starts_on: '2025-01-01' }, w, '2027-01-14').of, 11);
});
test('nothing said to anybody is a telling-off', () => {
  const g = { id: 'w', kind: 'weekly', target: 3, starts_on: '2026-11-01' }; assert.equal(sayGoal(g, progress(g, [], '2027-01-14'), []), '0 of 3 this week'); const a = { id: 'a', kind: 'avoid', target: 60, starts_on: '2027-01-14' }; assert.doesNotMatch(sayGoal(a, progress(a, [], '2027-01-14'), []), /fail|broke|lost|reset|missed/i);
  assert.ok(!finished(g, { done: true })); assert.ok(finished({ kind: 'once' }, { done: true })); assert.equal(groupOf({ kind: 'measure' }), 'reach'); assert.equal(sayRead(readGoal('Save \u00a32,000')), 'reach \u00a32,000');
});
test('a list written in December begins on 1 January, and asks nothing before', () => {
  assert.equal(beginsOn('2026-12-28'), '2027-01-01'); assert.equal(beginsOn('2027-01-02'), '2027-01-02');
  const w = { id: 'w', kind: 'weekly', target: 2, year: 2027, starts_on: '2027-01-01', status: 'active' }; const p = progress(w, [], '2026-12-28'); assert.ok(p.soon && !p.done); assert.equal(sayGoal(w, p, []), 'From 1 January'); assert.equal(wantsToday([w], [], '2026-12-28').length, 0); assert.equal(wantsToday([w], [], '2027-01-01').length, 1);
  const a = { id: 'a', kind: 'avoid', target: 60, starts_on: '2027-01-01' }; assert.ok(progress(a, [], '2026-12-28').soon); assert.equal(progress(a, [], '2027-01-04').line, '3 clear days');
  const y = yearOf([w], '2026-12-28'); assert.equal(y.from, '2027-01-01'); assert.equal(y.now, 0); assert.equal(progress({ id: 'o', kind: 'once', starts_on: '2027-01-01' }, [], '2026-12-28').line, 'To do');
});
test('a target with no starting figure starts from the first reading, up or down', () => {
  is('Get down to 70 kg', { kind: 'measure', start_value: null, target: 70, unit: 'kg' }); is('Get to 40 lengths', { kind: 'measure', target: 40, unit: 'lengths' }); is('More walks', { kind: 'weekly', target: 1 }); is('More weekends away', { kind: 'count', target: 4 });
  const g = { id: 'm', kind: 'measure', target: 70, start_value: null, unit: 'kg' }; const at = (...v) => progress(g, v.map((value, i) => ({ id: i, goal_id: 'm', on_date: `2027-01-0${i + 1}`, value })), '2027-01-09');
  assert.equal(sayGoal(g, at(), []), 'Not measured yet, aiming for 70 kg'); assert.ok(!at().done); assert.ok(!at(80).done); assert.equal(at(80, 75).value, 0.5); assert.ok(at(80, 69).done); assert.ok(at(70).done);
});
