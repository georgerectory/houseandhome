import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { outline } from '../../app/scene/solid.js';
import { draw } from '../../app/scene/draw.js';
import { composeBuilding } from '../../app/engine/building.js';

const J = (b, p) => JSON.parse(readFileSync(new URL(`../../data/buildings/${b}/${p}`, import.meta.url)));
const homes = [composeBuilding(J('48-ameysford-road', 'building.json'), J('48-ameysford-road', 'stages/post-extension.json'), J('48-ameysford-road', 'variants/post-extension--lived-in.json')), composeBuilding(J('forest-view', 'building.json'), J('forest-view', 'stages/as-bought.json'), null)];

test('one box has twelve edges and six faces', () => { const o = outline([[0, 0, 0, 1, 2, 3]]); assert.equal(o.edges.length, 12); assert.equal(o.faces.length, 6); });
test('two boxes end to end are one box', () => { const o = outline([[0, 0, 0, 1, 1, 1], [1, 0, 0, 2, 1, 1]]); assert.equal(o.edges.length, 12); });
test('two walls meeting at a corner leave no line at the join', () => { const o = outline([[0, 0, 0, 4, 0.2, 2.4], [0, 0, 0, 0.2, 3, 2.4]]); assert.equal(o.edges.length, 18); });
test('a hole through a wall is outlined on both faces', () => { const o = outline([[0, 0, 0, 1, 0.2, 2], [2, 0, 0, 3, 0.2, 2], [1, 0, 0, 2, 0.2, 0.9], [1, 0, 1.8, 2, 0.2, 2]]); assert.equal(o.edges.length, 24); });
test('faces point outwards', () => { const [a, b, c] = outline([[0, 0, 0, 1, 1, 1]]).faces.find((f) => f.every((p) => p[2] === 1)); const n = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); assert.ok(n > 0); });
for (const b of homes) test(`${b.id}: drawn whole, every point a number, within the plot`, () => {
  const d = draw(b); assert.equal(d.levels.length, b.levels.length); const q = d.bounds;
  for (const l of d.levels) { assert.ok(l.full.strong.length > 60); assert.ok(l.low.strong.every((e) => e.every((p) => p[1] <= l.z + 1.151)), 'cut walls stay cut'); for (const e of [...l.full.strong, ...l.full.fine, ...l.inside.fine]) for (const p of e) { assert.ok(p.every(Number.isFinite)); assert.ok(p[0] > q.x1 - 1.2 && p[0] < q.x2 + 1.2 && p[2] > q.y1 - 1.2 && p[2] < q.y2 + 1.2, JSON.stringify(p)); } }
  assert.ok(d.top.strong.length > 8); assert.ok(d.ground.text.some((t) => t.text === (q.x2 - q.x1).toFixed(2)));
});
