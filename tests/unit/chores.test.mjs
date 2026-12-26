// A round of jobs: nothing lost, nothing done twice, the shortest walk,
// and a line on the plan that never goes through a wall.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { composeBuilding } from '../../app/engine/building.js';
import { example } from '../../app/data/example.js';
import { walkGraph } from '../../app/kernel/places.js';
import { bend, footsteps, shortest, stopsOf } from '../../app/modules/chores/route.js';
import { minutesLeft, plan, shareOut, trueRhythm } from '../../app/modules/chores/round.js';
import { floors, trailOn } from '../../app/modules/chores/plan.js';
import { dueOn, lastDone, need, planRound } from '../../app/domain/chores.js';

const J = (p) => JSON.parse(readFileSync(new URL(`../../data/buildings/larch-house/${p}`, import.meta.url)));
const building = composeBuilding(J('building.json'), J('stages/post-extension.json'), J('variants/post-extension--lived-in.json'));
const T = '2027-01-14'; const e = example(T); const graph = walkGraph(building); const people = [{ id: 'alex' }, { id: 'sam' }];
const round = (minutes, who = null) => plan({ chores: e.chores, logs: e.chore_logs, today: T, minutes, who, people, building });

test('a round fits the time, and its minutes are the jobs in it', () => {
  for (const m of [10, 20, 40, 60]) { const [leg] = round(m); assert.ok(leg.minutes <= m); const ids = new Set(leg.stops.flatMap((s) => s.jobs.map((j) => j.chore))); assert.equal([...ids].reduce((a, id) => a + e.chores.find((c) => c.id === id).minutes, 0), leg.minutes); assert.equal(minutesLeft(leg, e.chores, () => false), leg.minutes); assert.equal(minutesLeft(leg, e.chores, () => true), 0); }
});
test('the shortest order loses no job, never walks further, and keeps floors last', () => {
  for (const m of [20, 40, 60, 200]) {
    const { jobs } = planRound({ chores: e.chores, logs: e.chore_logs, today: T, minutes: m, building }); const was = stopsOf(jobs); const now = shortest(was, graph, 'hall'); const key = (l) => l.flatMap((s) => s.jobs.map((j) => `${j.chore.id}|${j.room?.id}`)).sort(); assert.deepEqual(key(now), key(was)); assert.ok(footsteps(now, graph, 'hall').metres <= footsteps(was, graph, 'hall').metres + 1e-6);
    for (let i = 1; i < now.length; i++) assert.notEqual(now[i].room, now[i - 1].room); const flat = now.flatMap((s) => s.jobs.map((j) => ({ level: s.level, wet: j.chore.order >= 4 }))); for (const level of new Set(flat.map((x) => x.level))) { const order = flat.filter((x) => x.level === level).map((x) => +x.wet); assert.deepEqual(order, [...order].sort()); }
  }
});
test('two people: every job is one person\'s, and nobody is given more than they said', () => {
  const legs = round(40, 'both'); assert.ok(legs.length === 2 && legs.every((l) => l.minutes <= 40)); const [a, b] = legs.map((l) => new Set(l.stops.flatMap((s) => s.jobs.map((j) => j.chore)))); for (const id of a) assert.ok(!b.has(id));
  const by = shareOut([{ id: 1, minutes: 10, assigned_to: 'sam' }, { id: 2, minutes: 10 }, { id: 3, minutes: 10 }, { id: 4, minutes: 30, assigned_to: 'sam' }], people, 20); assert.equal(by.get(1), 'sam'); assert.equal(by.get(2), 'alex'); assert.equal(by.has(4), false);
});
test('the line on the plan stays inside: every stretch crosses a wall only at a door', () => {
  for (const m of [10, 20, 40, 60, 200]) { const [leg] = round(m); const path = bend(footsteps(leg.stops, graph, 'hall').path, building); assert.ok(path.length > 3);
  const cross = (p, q, a, b) => { const o = (m, n, r) => Math.sign((n[0] - m[0]) * (r[1] - m[1]) - (n[1] - m[1]) * (r[0] - m[0])); return o(p, q, a) !== o(p, q, b) && o(a, b, p) !== o(a, b, q); };
  for (let i = 1; i < path.length; i++) { const [p, q] = [path[i - 1], path[i]]; if (p.level !== q.level) continue; for (const w of building.walls.filter((x) => x.level === p.level)) { if (!cross([p.x, p.y], [q.x, q.y], w.a, w.b)) continue; const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); const d = [(w.b[0] - w.a[0]) / len, (w.b[1] - w.a[1]) / len]; const t = (() => { const r = [q.x - p.x, q.y - p.y]; const k = r[0] * d[1] - r[1] * d[0]; return ((p.x - w.a[0]) * r[1] - (p.y - w.a[1]) * r[0]) / -k; })(); const door = building.openings.some((o) => o.wall === w.id && o.type !== 'window' && Math.abs(Math.abs(t) - o.at) <= o.width / 2 + 0.05); assert.ok(door, `${p.room ?? 'door'} to ${q.room ?? 'door'} goes through ${w.id}`); } } }
});
test('the plan is the drawing: each wall less its openings, each room once', () => {
  const f = floors(building); assert.deepEqual(f.map((x) => x.id), building.levels.map((l) => l.id)); assert.equal(f.flatMap((x) => x.rooms).length, building.rooms.length); assert.ok(f.every((x) => x.walls.every((w) => w.t > 0 && !/NaN/.test(w.d))));
  const drawn = f.flatMap((x) => x.walls).reduce((a, w) => { const [x0, y0, x1, y1] = w.d.match(/-?[\d.]+/g).map(Number); return a + Math.hypot(x1 - x0, y1 - y0); }, 0); const real = building.walls.reduce((a, w) => a + Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) + w.thickness, 0) - building.openings.reduce((a, o) => a + (building.walls.some((w) => w.id === o.wall) ? o.width : 0), 0); assert.ok(Math.abs(drawn - real) < 0.6, `${drawn.toFixed(2)} drawn, ${real.toFixed(2)} real`);
  assert.equal(trailOn([{ x: 1, y: 1, level: 'g' }, { x: 2, y: 1, level: 'g' }, { x: 2, y: 2, level: 'f' }, { x: 3, y: 2, level: 'f' }], 'g'), 'M1 1L2 1'); assert.equal(trailOn(null, 'g'), '');
});
test('a rhythm is only questioned with enough to go on', () => {
  const logs = (gap, n) => Array.from({ length: n }, (_, i) => ({ chore_id: 'c', done_on: new Date(Date.UTC(2027, 0, 1 + i * gap)).toISOString().slice(0, 10) })); assert.equal(trueRhythm({ id: 'c', every_days: 7 }, logs(12, 5)), 12); assert.equal(trueRhythm({ id: 'c', every_days: 7 }, logs(8, 5)), null); assert.equal(trueRhythm({ id: 'c', every_days: 7 }, logs(12, 3)), null);
});
test('the newer of the log and the job itself is when it was last done', () => {
  const c = { id: 'c', status: 'active', every_days: 7, last_done_on: '2027-01-14' }; const log = (done_on, x = {}) => ({ chore_id: 'c', done_on, done_by: 'sam', ...x });
  assert.deepEqual([lastDone(c, [log('2027-01-05')]).done_on, lastDone(c, [log('2027-01-05')]).done_by], ['2027-01-14', null]); assert.equal(need(c, [log('2027-01-05')], T), 0); assert.equal(dueOn(c, [log('2027-01-05')], T), '2027-01-21');
  assert.equal(lastDone(c, [log('2027-01-14')]).done_by, 'sam'); const old = { ...c, last_done_on: '2027-01-02' }; assert.equal(lastDone(old, [log('2027-01-09')]).done_on, '2027-01-09'); assert.equal(lastDone(old, [log('2027-01-09', { undone: true }), log('2027-01-10', { skipped: true })]).done_on, '2027-01-02');
  assert.equal(lastDone({ id: 'c' }, []), null); assert.equal(need({ ...c, last_done_on: null }, [], T), 1); assert.equal(dueOn({ ...c, last_done_on: null }, [], T), T);
});
