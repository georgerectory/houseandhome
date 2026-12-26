// The renovation, read for a screen: bars, counts, what is stuck and on
// what, clear days, and what a project comes to.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { board, doable, holdingUp, inAll, isWork, jobsOf, narrow, readings, stuck, ties, whyHere, workPhaseName, THEMES } from '../../app/home/plans/plan.js';
import { context, markRecency } from '../../app/engine/roadmap-model.js';
import { fillDays, fitDays, notInDiary } from '../../app/domain/dates.js';

const job = (id, more = {}) => ({ id, title: id, kind: 'renovation', level: 'job', status: 'planned', horizon: 'next', phase: 'strip_out', theme: 'make_safe', priority: 5, performed_by: 'self', tags: [], ...more });
const first = (a, b) => ({ kind: 'must_precede', from_type: 'work_item', from_id: a, to_type: 'work_item', to_id: b, valid_to: null });
const needs = (a, b) => ({ ...first(a, b), kind: 'requires_material' });
const ctx = (items) => context({ items: markRecency(items, Date.parse('2027-01-14')), themes: THEMES });

test('a project is one bar that opens, and what must come first comes first inside it', () => {
  const items = [job('p', { level: 'project' }), job('b', { parent_id: 'p', priority: 1 }), job('a', { parent_id: 'p', priority: 9 }), job('c', { parent_id: 'p', status: 'done', resolved_at: '2027-01-02' })];
  const b = board(items, ctx(items), { links: [first('a', 'b')] }); assert.equal(b.phases.length, 1); const bar = b.phases[0].bars[0];
  assert.deepEqual(bar.kids.map((k) => k.id), ['c', 'a', 'b']); assert.equal(bar.done, 1); assert.equal(bar.total, 3); assert.equal(b.phases[0].count, 2);
});

test('loose jobs gather once there are more than three, and none is lost', () => {
  const items = ['1', '2', '3', '4'].map((x) => job(x)); const b = board(items, ctx(items)); assert.equal(b.phases[0].bars.length, 1); assert.equal(b.phases[0].bars[0].kids.length, 4); assert.equal(b.phases[0].count, 4);
  const three = items.slice(0, 3); assert.equal(board(three, ctx(three)).phases[0].bars.length, 3);
});

test('every job is counted once, and a job in a parked project is parked', () => {
  const items = [job('p', { level: 'project', horizon: 'someday' }), job('a', { parent_id: 'p' }), job('b'), job('c', { status: 'done' }), job('d', { status: 'dropped' }), job('e', { kind: 'purchase' })]; const { live, parked, done } = jobsOf(items);
  assert.deepEqual([live, parked, done].map((l) => l.map((i) => i.id)), [['b'], ['a'], ['c']]);
});

test('on the example house the timeline, the list and the page say the same number', () => {
  const d = JSON.parse(readFileSync(new URL('../../data/fixtures/demo.json', import.meta.url), 'utf8')); const items = d.items ?? d.work_items; const { live, parked } = jobsOf(items); const b = board(items, ctx(items), { links: d.knowledge_links });
  assert.equal(b.phases.reduce((n, p) => n + p.count, 0), live.length); assert.equal(b.parked.length, parked.length);
});

const isJob = (i) => !['project', 'step'].includes(i.level);
/** Every open job each reading draws, parked or not, in the order drawn. */
const drawn = (at) => { const inBar = (b) => [...(b.item && isJob(b.item) && b.item.status !== 'done' ? [b.id] : []), ...b.kids.flatMap(inBar)]; const ids = (l) => l.map((i) => i.id); const parked = ids(at.parked); return { line: [...at.line.phases.flatMap((p) => p.bars.flatMap(inBar)), ...at.line.finished.flatMap(inBar), ...parked], when: [...at.when.flatMap((c) => ids(c.items)), ...parked], trade: [...at.trade.flatMap((g) => ids(g.items)), ...parked], room: [...at.room.flatMap((g) => ids(g.items)), ...parked] }; };
const once = (items, links = [], opts = {}) => { const want = items.filter((i) => isWork(i) && isJob(i) && !['done', 'dropped'].includes(i.status)).map((i) => i.id).sort(); const at = readings(items, ctx(items), { links, ...opts }); for (const [name, ids] of Object.entries(drawn(at))) assert.deepEqual([...ids].sort(), want, name); return at; };

test('every open job is in each reading of the roadmap exactly once', () => {
  const d = JSON.parse(readFileSync(new URL('../../data/fixtures/demo.json', import.meta.url), 'utf8')); const at = once(d.items, d.knowledge_links); once(d.items, d.knowledge_links, { done: false }); once(narrow(d.items, { trade: 'electrical' })); once(narrow(d.items, { small: 'off' }));
  assert.ok(at.live.some((i) => !i.parent_id), 'the example has jobs with no project'); assert.equal(at.line.phases.reduce((n, p) => n + p.count, 0), at.live.length);
});

test('a job is still on the roadmap when its project is finished, dropped, parked, missing or was never there', () => {
  const items = [job('none'), job('done', { level: 'project', status: 'done' }), job('a', { parent_id: 'done' }), job('gone', { level: 'project', status: 'dropped' }), job('b', { parent_id: 'gone' }), job('off', { level: 'project', horizon: 'someday' }), job('c', { parent_id: 'off' }), job('d', { parent_id: 'elsewhere' }), job('p', { level: 'project' }), job('e', { parent_id: 'p', horizon: 'someday' }), job('f', { parent_id: 'p' }), job('s', { parent_id: 'f', level: 'step' }), job('g', { parent_id: 'f' }), job('h', { parent_id: 'off', status: 'done' }), job('noroom', { room_name: null, trade: null, phase: null, theme: null })];
  const at = once(items); assert.deepEqual(at.parked.map((i) => i.id).sort(), ['b', 'c', 'e'], 'set aside with its project, or by itself'); assert.ok(at.line.finished.some((x) => x.id === 'h')); assert.equal(at.room[0].label, 'Whole house');
});

test('done and quick jobs can be left out, and a project still says how far it has got', () => {
  const items = [job('p', { level: 'project' }), job('a', { parent_id: 'p', status: 'done' }), job('b', { parent_id: 'p' }), job('fix', { kind: 'repair' })]; const at = readings(narrow(items, { small: 'off' }), ctx(items), { done: false });
  assert.deepEqual(at.live.map((i) => i.id), ['b']); assert.deepEqual([at.done, at.line.finished], [[], []]); const [bar] = at.line.phases[0].bars; assert.deepEqual([bar.kids.map((k) => k.id), bar.done, bar.total], [['b'], 1, 2]);
});

test('work can be narrowed by kind, and to the whole house', () => {
  const items = [job('p', { level: 'project', room_name: 'Kitchen' }), job('a', { parent_id: 'p', room_name: 'Kitchen', kind: 'repair' }), job('b', { parent_id: 'p' }), job('c', { kind: 'purchase' })];
  assert.deepEqual(narrow(items, { kind: 'repair' }).map((i) => i.id), ['p', 'a']); assert.deepEqual(narrow(items, { room: 'Whole house' }).map((i) => i.id), ['p', 'b']);
});

test('a filter keeps the project a job belongs to', () => { const items = [job('p', { level: 'project' }), job('a', { parent_id: 'p', trade: 'roofing' }), job('b', { parent_id: 'p', trade: 'electrical' })]; assert.deepEqual(narrow(items, { trade: 'roofing' }).map((i) => i.id), ['p', 'a']); });

test('what is in the way is the head of the queue, with everything it would free', () => {
  const items = ['a', 'b', 'c'].map((x) => job(x)); const links = [first('a', 'b'), first('b', 'c')]; const rows = [{ id: 'a', readiness: 'ready' }, { id: 'b', readiness: 'waiting_on_work' }, { id: 'c', readiness: 'waiting_on_work' }];
  const list = stuck(rows, items, links); assert.equal(list.length, 2); const heads = holdingUp(list, rows, items, links); assert.equal(heads.length, 1); assert.equal(heads[0].item.id, 'a'); assert.equal(heads[0].can, true); assert.deepEqual(heads[0].holds.map((i) => i.id), ['b', 'c']);
});

test('only what these two could start themselves is offered for today', () => {
  const items = [job('a', { duration_max_minutes: 30 }), job('b', { performed_by: 'contractor' }), job('c', { kind: 'purchase' }), job('d', { duration_min_minutes: 600, duration_max_minutes: 900 })]; const rows = items.map((i) => ({ ...i, readiness: 'ready' }));
  assert.deepEqual(doable(rows, items, { minutes: 60 }).map((i) => i.id), ['a']);
});

test('a clear day is never overfilled, and no job is offered twice', () => {
  const jobs = [job('a', { duration_max_minutes: 240 }), job('b', { duration_max_minutes: 240 }), job('c', { duration_max_minutes: 240 })]; const days = [{ key: '2027-01-16', free: 8, weekend: true }, { key: '2027-01-17', free: 4, weekend: true }]; const plan = fillDays(days, jobs); const ids = plan.flatMap((x) => x.jobs.map((j) => j.id));
  assert.equal(new Set(ids).size, ids.length); for (const x of plan) assert.ok(x.jobs.reduce((n, j) => n + j.duration_max_minutes, 0) <= x.free * 60);
});

test('a project comes to its jobs and what they need, each once, and says what nobody has priced', () => {
  const items = [job('p', { level: 'project' }), job('a', { parent_id: 'p', cost_expected: 100, cost_confidence: 'confirmed' }), job('b', { parent_id: 'p', cost_expected: null }), job('c', { parent_id: 'p', status: 'done', spent_actual: 40 }), job('k', { kind: 'purchase', cost_expected: 25, cost_confidence: 'drafted' }), job('own', { kind: 'purchase', acquisition: 'owned', cost_expected: 9 })];
  assert.deepEqual(inAll('p', items, [needs('a', 'k'), needs('b', 'k'), needs('a', 'own')]), { left: 125, sure: 100, spent: 40, unknown: 1, jobs: 3, buys: 1 });
});

test('ties read both ways, a rank says what it is made of, and no kind of work stays no kind of work', () => {
  const t = ties('b', ['a', 'b', 'c'].map((x) => job(x)), [first('a', 'b'), first('b', 'c')]); assert.equal(t.before[0].id, 'a'); assert.equal(t.after[0].id, 'c');
  assert.deepEqual(whyHere({ base: 75, room_weight: 3, theme_weight: 5, benefit_weight: 5, unblocks: 2, unblocks_bonus: 10 }).map((x) => x.value ?? x.add), [3, 5, 5, 10]); assert.deepEqual(whyHere({}), []); assert.equal(workPhaseName(null), null); assert.equal(workPhaseName('P5'), 'Strip-out');
});

test('outside work is kept off a wet day, and a job in the diary is not offered twice', () => {
  const jobs = [job('hedge', { title: 'Hedge', setting: 'outdoor', duration_max_minutes: 120 }), job('paint', { title: 'Paint', setting: 'indoor', duration_max_minutes: 120 })]; const wet = [{ key: '2027-01-16', free: 8, run: 1, weather: { dryHours: 1 } }]; const dry = [{ key: '2027-01-17', free: 8, run: 1, weather: { dryHours: 9 } }];
  assert.deepEqual(fitDays([...wet, ...dry], jobs).map((x) => [x.key, x.jobs.map((j) => j.id)]), [['2027-01-16', ['paint']], ['2027-01-17', ['hedge']]]);
  const t = Date.parse('2027-01-16T10:00:00Z'); assert.deepEqual(notInDiary(jobs, [{ title: 'Paint', starts_at: t, ends_at: t + 3600000 }], '2027-01-14').map((j) => j.id), ['hedge']); assert.equal(notInDiary(jobs, [{ title: 'Paint', starts_at: t, ends_at: t + 3600000 }], '2027-01-18').length, 2, 'one that is over is work again'); assert.equal(notInDiary(jobs, [{ title: 'Paint', starts_at: t, status: 'cancelled' }], '2027-01-14').length, 2);
});
