import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apart } from '../../app/scene/apart.js';
import { readFileSync } from 'node:fs';
import { outline } from '../../app/scene/solid.js';
import { draw, openRoom } from '../../app/scene/draw.js';
import { composeBuilding } from '../../app/engine/building.js';

const J = (b, p) => JSON.parse(readFileSync(new URL(`../../data/buildings/${b}/${p}`, import.meta.url)));
const homes = [composeBuilding(J('larch-house', 'building.json'), J('larch-house', 'stages/post-extension.json'), J('larch-house', 'variants/post-extension--lived-in.json')), composeBuilding(J('heather-house', 'building.json'), J('heather-house', 'stages/as-bought.json'), null)];

test('one box has twelve edges and six faces', () => { const o = outline([[0, 0, 0, 1, 2, 3]]); assert.equal(o.edges.length, 12); assert.equal(o.faces.length, 6); });
test('two boxes end to end are one box', () => { const o = outline([[0, 0, 0, 1, 1, 1], [1, 0, 0, 2, 1, 1]]); assert.equal(o.edges.length, 12); });
test('two walls meeting at a corner leave no line at the join', () => { const o = outline([[0, 0, 0, 4, 0.2, 2.4], [0, 0, 0, 0.2, 3, 2.4]]); assert.equal(o.edges.length, 18); });
test('a hole through a wall is outlined on both faces', () => { const o = outline([[0, 0, 0, 1, 0.2, 2], [2, 0, 0, 3, 0.2, 2], [1, 0, 0, 2, 0.2, 0.9], [1, 0, 1.8, 2, 0.2, 2]]); assert.equal(o.edges.length, 24); });
test('faces point outwards', () => { const [a, b, c] = outline([[0, 0, 0, 1, 1, 1]]).faces.find((f) => f.every((p) => p[2] === 1)); const n = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); assert.ok(n > 0); });
for (const b of homes) test(`${b.id}: drawn whole, every point a number, within the plot`, () => {
  const d = draw(b); assert.equal(d.levels.length, b.levels.length); const q = d.bounds;
  for (const l of d.levels) { assert.ok(l.full.strong.length > 20); assert.ok(l.low.strong.length > 60); assert.ok(l.low.strong.every((e) => e.every((p) => p[1] <= l.z + 1.151)), 'cut walls stay cut'); for (const e of [l.full, l.low].flatMap((w) => [...w.strong, ...w.joinery.strong, ...w.joinery.fine]).concat(l.slab.strong, l.stairs.strong)) for (const p of e) { assert.ok(p.every(Number.isFinite)); assert.ok(p[0] > q.x1 - 1.2 && p[0] < q.x2 + 1.2 && p[2] > q.y1 - 1.2 && p[2] < q.y2 + 1.2, JSON.stringify(p)); } }
  assert.ok(d.top.strong.length > 8); assert.ok(d.ground.text.some((t) => t.text === (q.x2 - q.x1).toFixed(2)));
});

for (const b of homes) test(`${b.id}: a room looked into has its far walls standing and its near ones cut`, () => {
  for (const r of b.rooms) for (const from of [[1, 1], [-1, 1], [0, 1], [1, -1]]) { const o = openRoom(b, r.id, from); const z = b.levels.find((l) => l.id === r.level).elevation; const [x1, y1, x2, y2] = r.rect ?? r.rects[0]; const tall = o.strong.flat().filter((p) => p[1] > z + 1.7); assert.ok(tall.length > 4, `${r.id} has no wall standing`); assert.ok(o.cap.length > 0); const mid = [(x1 + x2) / 2, (y1 + y2) / 2]; const near = tall.filter((p) => (p[0] - mid[0]) * from[0] > (x2 - x1) / 2 + 0.05 && (p[2] - mid[1]) * from[1] > (y2 - y1) / 2 + 0.05); if (from[0] && from[1] && !r.rects) assert.equal(near.length, 0, `${r.id} is hidden behind its own corner`); }
});

test('the size printed is outside face to outside face, whatever the walls are made of', () => {
  const wall = (id, a, b, more = {}) => ({ id, level: 'g', kind: 'external', a, b, ...more }); const at = (half) => [[half, half], [6 - half, half], [6 - half, 4 - half], [half, 4 - half]];
  const house = (defaults, half, more) => { const c = at(half); return { id: 'invented', defaults, levels: [{ id: 'g', name: 'Ground floor', elevation: 0, ceilingHeight: 2.4 }], walls: c.map((p, i) => wall(`w${i}`, p, c[(i + 1) % 4], more)), rooms: [], openings: [], features: [], stairs: [], furniture: [], roofs: [], chimneys: [] }; };
  const thin = house({ wallExternal: 0.3 }, 0.15); Object.assign(thin.walls[2], { thickness: 0.1, a: [5.85, 3.95], b: [0.15, 3.95] }); thin.walls[1].b = [5.85, 3.95]; thin.walls[3].a = [0.15, 3.95];
  for (const b of [house({ wallExternal: 0.3 }, 0.15), house({ wallExternal: 0.23 }, 0.115), house({}, 0.115), house({ wallExternal: 0.23 }, 0.15, { thickness: 0.3 }), thin]) { const d = draw(b); const q = d.bounds; assert.deepEqual([q.x2 - q.x1, q.y2 - q.y1].map((v) => v.toFixed(2)), ['6.00', '4.00']); assert.deepEqual(d.ground.text.map((t) => t.text).filter((t) => /\d/.test(t)), ['6.00', '4.00']); }
});

test('markers part until each can be read, and never leave their place', () => {
  const crowd = Array.from({ length: 7 }, (_, i) => ({ x: 100 + (i % 3) * 6, y: 80 + Math.floor(i / 3) * 5, r: 12 })); const by = apart(crowd); const at = crowd.map((p, i) => [p.x + by[i][0], p.y + by[i][1]]);
  for (const [dx, dy] of by) assert.ok(Math.hypot(dx, dy) <= 30.01); for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) assert.ok(Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1]) > 21, 'at most a hair of overlap');
  assert.deepEqual(apart([{ x: 0, y: 0, r: 5 }, { x: 40, y: 0, r: 5 }]), [[0, 0], [0, 0]], 'those with room stay put'); const two = apart([{ x: 5, y: 5, r: 10 }, { x: 5, y: 5, r: 10 }]); assert.ok(two[0][0] < 0 && two[1][0] > 0 && two[1][0] - two[0][0] > 21);
});
