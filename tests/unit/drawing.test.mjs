// What stands in the drawn house, where the eye goes to see it, and the
// list beside it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { composeBuilding } from '../../app/engine/building.js';
import { createCamera, fit, FOV, TILT } from '../../app/scene/camera.js';
import { shapeOf, sketch, DRAWN } from '../../app/scene/shapes.js';
import { bestSide, hiddenBy, spots } from '../../app/scene/sight.js';
import { furnish, spare, standing } from '../../app/scene/stand.js';
import { KINDS } from '../../app/kernel/capabilities.js';
import { fitOut } from '../../app/sim/fitout.js';
import { bySystem, byRoom, everything, find } from '../../app/modules/house/tree.js';

const J = (p) => JSON.parse(readFileSync(new URL(`../../data/buildings/larch-house/${p}`, import.meta.url)));
const b = composeBuilding(J('building.json'), J('stages/post-extension.json'), J('variants/post-extension--lived-in.json')); const devices = fitOut(b).devices ?? fitOut(b); const near = (a, c, by, why) => assert.ok(Math.abs(a - c) <= by, `${why}: ${a} is not ${c}`);

// --- Seeing one thing ------------------------------------------------------
test('a cut wall hides what is low behind it, from that side and no other', () => {
  const wall = { id: 'w', level: 'g', kind: 'internal', a: [0, 0], b: [4, 0] }; const house = { levels: [{ id: 'g', elevation: 0 }], walls: [wall], openings: [], defaults: {} }; const at = (h) => [[2, h, 1]];
  assert.equal(hiddenBy(house, 'g', at(0.4), { az: Math.PI, el: 0.3 }), 1); assert.equal(hiddenBy(house, 'g', at(0.4), { az: 0, el: 0.3 }), 0); assert.equal(hiddenBy(house, 'g', at(2), { az: Math.PI, el: 0.3 }), 0, 'over the top'); assert.equal(hiddenBy(house, 'g', at(0.4), { az: Math.PI, el: 1.2 }), 0, 'looked down on');
  const v = bestSide(house, 'g', at(0.4), { now: Math.PI, el: 0.3, cut: 1.15 }); assert.equal(hiddenBy(house, 'g', at(0.4), v), 0);
});
test('everything in the house can be seen when it is chosen', () => {
  const pieces = furnish(b); const all = [...devices.filter((d) => d.room).map((d) => { const s = standing(d, b, pieces); return { d, s, box: shapeOf(d.kind, s.size).box }; }), ...pieces.map((f) => ({ d: f, s: f, box: shapeOf(f.kind, f.size, f.flip).box }))];
  for (const { d, s, box } of all) { const [S, C] = [Math.sin(s.turn), Math.cos(s.turn)]; const pts = spots(box).map(([a, u, o]) => [s.x + a * C + o * S, s.h + u, s.y - a * S + o * C]); const v = bestSide(b, d.level, pts, { front: s.front ? s.turn : null, now: 0.6, el: 0.52, cut: 1.15 }); assert.ok(hiddenBy(b, d.level, pts, v) < 0.35, `${d.id} is behind a wall`); }
});

// --- The eye --------------------------------------------------------------
test('everything asked for is in the picture, and nothing much closer would do', () => {
  const pts = [[-4, 0, -4], [4, 0, -4], [4, 7, 4], [-4, 0, 4], [0, 9, 0]]; const pad = [20, 60, 50, 10];
  for (const [w, h] of [[390, 390], [900, 700], [700, 300], [320, 260]]) for (const el of [0.12, 0.6, 1.5]) for (const az of [0, 0.7, 2.9, -2]) {
    const c = createCamera(); c.resize(w, h); c.within({ near: 0.1, far: 500, box: [[-50, -50, -50], [50, 50, 50]] }); const v = fit(pts, { az, el, w, h, pad }); c.go(v, true); const at = pts.map((p) => c.project(p));
    for (const [x, y] of at) assert.ok(x >= pad[3] - 1 && x <= w - pad[1] + 1 && y >= pad[0] - 1 && y <= h - pad[2] + 1, `${w} by ${h}, ${az}, ${el}: ${x}, ${y}`);
    const room = [w - pad[1] - pad[3], h - pad[0] - pad[2]]; const used = [0, 1].map((i) => (Math.max(...at.map((p) => p[i])) - Math.min(...at.map((p) => p[i]))) / room[i]); assert.ok(Math.max(...used) > 0.97, `fills ${used}`);
  }
});
const looking = () => { const c = createCamera(); c.resize(400, 400); c.within({ near: 2, far: 90, floor: 0, box: [[-20, -5, -20], [20, 20, 20]] }); c.go({ az: 0.6, el: 0.7, dist: 30, x: 0, y: 0, z: 0 }, true); return c; }; const settle = (c) => { for (let i = 0; i < 400 && c.step(1 / 60, false); i++); };
test('what is under two fingers stays under them as they part', () => {
  const c = looking(); const [x, y] = c.project([3, 0, 2]); c.hold(); c.zoom(1.8, x, y); settle(c); const [x2, y2] = c.project([3, 0, 2]); near(x2, x, 2, 'across'); near(y2, y, 2, 'down'); assert.ok(c.now.dist < 30 / 1.7);
});
test('a slide moves the drawing as far as the finger went', () => {
  const c = looking(); const was = c.project([0, 0, 0]); c.hold(); c.slide(50, 30); settle(c); const is = c.project([0, 0, 0]); near(is[0] - was[0], 50, 4, 'across'); near(is[1] - was[1], 30, 6, 'down');
});
test('it is never turned under the floor, lost, or left somewhere it cannot come back from', () => {
  const c = looking(); c.hold(); for (let i = 0; i < 60; i++) { c.turn(37, 90); c.slide(400, -250); c.zoom(1.4, 10, 390); } settle(c); assert.ok(c.now.el >= TILT[0] - 1e-6 && c.now.el <= TILT[1] + 1e-6); assert.ok(c.now.dist >= 2 - 1e-6); assert.ok(Math.abs(c.now.x) <= 20.01 && Math.abs(c.now.z) <= 20.01); assert.ok(c.moved);
  c.rest(); settle(c); near(c.now.dist, 30, 0.1, 'distance'); near(c.now.x, 0, 0.05, 'place'); assert.ok(!c.moved); assert.ok(FOV > 0);
});
test('asked not to move by itself, it goes there at once', () => { const c = looking(); c.go({ az: 2, el: 1, dist: 9, x: 1, y: 1, z: 1 }); c.step(1 / 60, true); near(c.now.dist, 9, 1e-6, 'distance'); near(c.now.x, 1, 1e-6, 'place'); });

// --- The things -----------------------------------------------------------
test('every kind of device has a drawing of its own, of a size it could be', () => {
  for (const kind of Object.keys(KINDS)) { assert.ok(DRAWN.includes(kind), `${kind} is only a box`); const g = shapeOf(kind, { top: 0.4 }); assert.ok(g.strong.length + g.fine.length >= 4, kind); for (const e of [...g.strong, ...g.fine]) for (const p of e) assert.ok(p.every(Number.isFinite), `${kind}: ${p}`); const [lo, hi] = g.box; for (let i = 0; i < 3; i++) assert.ok(hi[i] - lo[i] < 6, `${kind} is ${hi[i] - lo[i]} m`); assert.match(sketch(kind), /^(M-?[\d. ]+L[-\d. ]+)+$/); }
});
test('furniture is drawn too, and its picture stays on its page', () => {
  for (const f of furnish(b)) { const g = shapeOf(f.kind, f.size, f.flip); const [lo, hi] = g.box; assert.ok(hi[0] - lo[0] <= f.size.w + 0.12, `${f.id} is wider than its plan`); assert.ok(hi[2] - lo[2] <= f.size.d + 0.12, `${f.id} is deeper than its plan`); for (const n of sketch(f.kind).match(/-?[\d.]+/g).map(Number)) assert.ok(n >= 0 && n <= 24, `${f.kind}: ${n}`); }
});
test('a bed has its head to the wall', () => {
  for (const f of furnish(b).filter((x) => x.kind === 'bed')) { const room = b.rooms.find((r) => r.id === f.room); const head = [f.x - Math.sin(f.turn) * f.size.d / 2, f.y - Math.cos(f.turn) * f.size.d / 2]; const [x1, y1, x2, y2] = room.rect; assert.ok(Math.min(head[0] - x1, x2 - head[0], head[1] - y1, y2 - head[1]) < 0.25, `${f.id} has its head in the middle of the room`); }
});
test('a thing on a wall faces into its room, and one that is already drawn takes its place', () => {
  const furniture = furnish(b); let hung = 0; for (const d of devices) { const s = standing(d, b, furniture); for (const v of [s.x, s.y, s.h, s.turn]) assert.ok(Number.isFinite(v), d.id); const room = b.rooms.find((r) => r.id === d.room); if (!room || !['radiator', 'tv', 'blind', 'boiler'].includes(d.kind)) continue; hung += 1; const [px, py] = [s.x + Math.sin(s.turn) * 0.6, s.y + Math.cos(s.turn) * 0.6]; assert.ok((room.rects ?? [room.rect]).some(([x1, y1, x2, y2]) => px > x1 - 0.05 && px < x2 + 0.05 && py > y1 - 0.05 && py < y2 + 0.05), `${d.id} faces out of ${room.id}`); }
  assert.ok(hung > 10); const left = spare(b, devices, furniture); assert.ok(left.length < furniture.length, 'the fridge is drawn twice'); assert.ok(!left.some((f) => f.kind === 'fridge' && devices.some((d) => d.kind === 'fridge' && d.room === f.room)));
});

// --- The list beside it ---------------------------------------------------
test('everything is in the list once, whichever way it is sorted', () => {
  const all = everything(b, devices); assert.equal(new Set(all.map((t) => t.id)).size, all.length); const floors = byRoom(b, all); const listed = floors.flatMap((f) => f.groups.flatMap((g) => g.things.map((t) => t.id))); assert.deepEqual([...listed].sort(), all.map((t) => t.id).sort()); assert.deepEqual(floors.flatMap((f) => f.groups.map((g) => g.id)).sort(), [...b.rooms.map((r) => r.id), 'outside'].sort());
  const layers = [...new Set(Object.values(KINDS).map((k) => k.layer))].map((id) => ({ id })); const by = bySystem([{ id: 'all' }, ...layers], all).flatMap((g) => g.things.map((t) => t.id)); assert.deepEqual(by.sort(), devices.map((d) => d.id).sort());
});
test('two chairs in one room can be told apart, and a thing is found by its room', () => {
  const all = everything(b, devices); for (const r of b.rooms) { const names = all.filter((t) => t.room === r.id && !t.d).map((t) => t.name); assert.equal(new Set(names).size, names.length, `${r.id}: ${names}`); }
  const name = (id) => b.rooms.find((r) => r.id === id)?.name ?? 'Outside'; const got = find(all, 'kitchen light', name); assert.ok(got.length && got.every((t) => /kitchen/i.test(`${t.name} ${name(t.room)}`))); assert.deepEqual(find(all, '  ', name), []);
});
