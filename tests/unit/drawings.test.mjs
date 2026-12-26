// The drawings, read for a screen: which version opens, what the rooms
// come to, what does not agree, and that nothing real is ever printed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { composeBuilding } from '../../app/engine/building.js';
import { amounts, amountsText, changed, changes, choose, faults, floorArea, floors, headline, layersIn, LAYERS_ON, passing, places, plain, register, roomsHere, sheet, side, sides, sizes, sourceName, unsettled } from '../../app/modules/drawings/read.js';
import { destinations, resolvePlace, spawnPlace } from '../../app/modules/drawings/viewer/places.js';
import { laid } from '../../app/modules/drawings/viewer/tag-room.js';
import { inRoom, materialsFor, roomsNamed, sameRoom, thingsFor } from '../../app/home/plans/ties.js';
import { jobsOf } from '../../app/home/plans/plan.js';

const J = (p) => JSON.parse(readFileSync(new URL(`../../data/buildings/${p}`, import.meta.url)));
const KEYS = ['heather-house', 'larch-house']; const kit = KEYS.map((k) => { const index = J(`${k}/index.json`); const property = J(`${k}/building.json`); return { k, index, property, all: index.stages.flatMap((s) => { const stage = J(`${k}/stages/${s.id}.json`); return s.variants.map((v) => ({ s, v, b: { ...composeBuilding(property, stage, J(`${k}/variants/${v.id}.json`)), name: 'Larch House' } })); }) }; });
const [house] = kit; const at = (stage, n = 0) => house.all.filter((x) => x.s.id === stage)[n].b; const bought = at('as-bought');
const every = (fn) => kit.forEach((h) => h.all.forEach((x) => fn(x, h)));
const m2 = (v) => `${v.toFixed(1)} m\u00b2`;

test('it opens on the version asked for, or the first, and never on furniture nobody chose', () => {
  const { index } = house; assert.equal(choose(index).stage.id, index.defaultStage); assert.equal(choose(index).variant.furnitureCount ?? 0, 0); assert.equal(choose(index, 'gone', 'gone').stage.id, index.defaultStage); assert.equal(choose(index, 'ground-floor-open', 'ground-floor-open--lived-in').variant.id, 'ground-floor-open--lived-in'); assert.deepEqual(choose(null), { stage: null, variant: null });
});
test('only the layers that do something are offered, and a change is counted where it shows', () => {
  assert.ok(layersIn('plan', bought).some((l) => l.id === 'sizes')); assert.ok(!layersIn('walk', bought).some((l) => l.id === 'grid')); assert.ok(!layersIn('plan', { plot: null }).some((l) => l.id === 'plot'));
  assert.equal(changed(LAYERS_ON, 'plan', bought), 0); assert.equal(changed({ ...LAYERS_ON, grid: false }, 'plan', bought), 1); assert.equal(changed({ ...LAYERS_ON, grid: false }, 'walk', bought), 0);
});
const demo = JSON.parse(readFileSync(new URL('../../data/fixtures/demo.json', import.meta.url))); const larch = kit[1].all[0].b;
test('the register has every room, thing and store, and an unknown says so', () => {
  const { live } = jobsOf(demo.items); const r = register(demo, larch, places(demo, larch), live); assert.deepEqual([r.rooms.length, r.things.length, r.stores.length], [demo.rooms.length, demo.assets.length, demo.storage.length]); assert.ok(r.rooms.every((x, i) => !i || r.rooms[i - 1].weight >= x.weight)); assert.deepEqual(r.stores.map((s) => s.label).sort(), demo.storage.map((s) => s.label_code).sort());
  const boiler = r.things.find((a) => a.name === 'Boiler'); assert.deepEqual([boiler.at.ref, boiler.at.level, boiler.room, boiler.confidence], ['G-F1', 'ground', 'Kitchen', 'drafted']); assert.equal(r.things.find((a) => a.name === 'Lawn mower').at.why, 'Not in this version'); assert.equal(r.rooms.find((x) => x.name === 'Greenhouse').cost, null); assert.equal(r.rooms.find((x) => x.name === 'Lounge').cost.sure, false);
  const bare = register({ rooms: [], assets: [{ id: 'a', name: 'Drill', category: 'power_tool', status: null }], storage: [] }, larch, places({ assets: [{ id: 'a', name: 'Drill' }] }, larch)); assert.deepEqual([bare.things[0].state, bare.things[0].room, bare.things[0].at.why], ['Not known', null, 'No room recorded']);
});
test('names on the solid house never touch, never leave it, and stay put when nothing moves', () => {
  const size = { W: 390, H: 420, keep: [{ x: 0, y: 0, w: 150, h: 52 }] }; const pts = Array.from({ length: 24 }, (_, i) => ({ id: `p${i}`, x: 130 + (i % 6) * 22, y: 160 + Math.floor(i / 6) * 18, w: 60 + (i % 4) * 20, h: 24 })); const out = laid(pts, size); const boxes = pts.filter((p) => out.get(p.id).slot !== null).map((p) => ({ ...out.get(p.id), w: p.w, h: p.h })); assert.ok(boxes.length >= 8); assert.equal(out.size, 24);
  const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; boxes.forEach((a, i) => { assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= size.W && a.y + a.h <= size.H); assert.ok(!over(a, size.keep[0])); for (const b of boxes.slice(i + 1)) assert.ok(!over(a, b)); for (const p of pts) assert.ok(!over(a, { x: p.x - 4, y: p.y - 4, w: 8, h: 8 })); });
  const slots = new Map([...out].map(([id, o]) => [id, o.slot])); assert.deepEqual(laid(pts, size, slots), out); assert.equal(laid([{ id: 'off', x: -99, y: -99, w: 10, h: 10 }], size).size, 0); assert.ok(layersIn('floor', bought).some((l) => l.id === 'markers')); assert.ok(!layersIn('solid', bought).some((l) => l.id === 'markers'));
});
test('a room, a thing to buy and a material each find what goes with them', () => {
  const { live } = jobsOf(demo.items); const k = inRoom(demo, 'kitchen', live); assert.equal(k.jobs, live.filter((j) => j.room_name === 'Kitchen').length); assert.ok(k.things.includes('Boiler')); assert.deepEqual(inRoom(demo, 'loft', live).stores, ['Loft boxes, label L-01']); assert.equal(inRoom(demo, 'landing', live).name, null);
  const item = (t) => demo.items.find((i) => i.title.startsWith(t)); assert.deepEqual(materialsFor(item('Finish plaster'), demo.theme_book).map((m) => m.name), ['Dining room and hall walls']); assert.deepEqual(materialsFor(item('Wall tiles'), demo.theme_book).map((m) => m.name), ['Bathroom wall tile']); assert.deepEqual(materialsFor(item('Kitchen units'), demo.theme_book), []);
  for (const m of demo.theme_book) for (const i of thingsFor(m, demo.items)) assert.ok(materialsFor(i, demo.theme_book).includes(m)); assert.deepEqual(roomsNamed('Goes on: Dining room, hall', demo.rooms).map((r) => r.name), ['Dining room']);
  const now = [{ id: 'living', roomKey: 'lounge' }, { id: 'bed1', roomKey: 'bedroom' }, { id: 'bed3', roomKey: 'bedroom' }]; assert.equal(sameRoom({ id: 'lounge', roomKey: 'lounge' }, now).id, 'living'); assert.equal(sameRoom({ id: 'bed2', roomKey: 'bedroom' }, now), null); assert.equal(sameRoom({ id: 'bed1', roomKey: 'bedroom' }, now).id, 'bed1'); assert.equal(sameRoom({ id: 'landing' }, now), null);
});
test('the rooms on each floor add up to the floor, and the floors to the house', () => every(({ b }) => {
  const f = floors(b); let all = 0; for (const l of b.levels) { const rooms = roomsHere(b, l.id, {}); const sum = rooms.reduce((n, r) => n + r.area, 0); all += sum; assert.ok(Math.abs(sum - floorArea(b, l.id)) < 0.06, `${l.id} ${sum}`); } assert.ok(Math.abs(all - f.rooms) < 0.06); assert.ok(f.gross > f.rooms);
}));
test('the house bought: figures worked out by hand', () => {
  const f = floors(bought); assert.equal(f.rooms.toFixed(1), '127.2'); assert.equal(f.gross.toFixed(1), '131.8'); assert.equal(f.feet, 1419);
  const s = sizes(bought); assert.equal(s.length, 8); assert.deepEqual(s.filter((x) => x.status === 'check').map((x) => x.out), ['120 mm', '1.35 m\u00b2']);
});
test('a room is called what the drawing calls it, with the household\u2019s word beside it and its jobs counted', () => {
  const rooms = roomsHere(bought, 'ground', { lounge: 'Lounge', kitchen: 'Kitchen' }, [{ room_name: 'Lounge' }, { room_name: 'Lounge' }, { room_name: 'Kitchen' }]); const sitting = rooms.find((r) => r.name === 'Sitting Room'); assert.equal(sitting.said, 'Lounge'); assert.equal(sitting.jobs, 2); const kitchen = rooms.find((r) => r.name === 'Kitchen'); assert.equal(kitchen.said, null); assert.equal(kitchen.jobs, 1); assert.equal(kitchen.size, '4.57 x 2.74 m');
});
test('the amounts agree with the rooms they come from', () => {
  for (const h of kit) { const first = h.all[0].b; for (const { b, s } of h.all) { const a = amounts({ parts: { now: b, then: null, first }, property: h.property }); for (const [face, key] of [['wall', 'wallM2'], ['ceiling', 'ceilingM2'], ['floor', 'floorM2']]) assert.ok(Math.abs(a.rooms.reduce((n, r) => n + r[key], 0) - a.faces[face]) < 0.06, `${s.id} ${face}`); assert.ok(Math.abs(a.faces.floor - floors(b).rooms) < 0.06); } }
  const a = amounts({ parts: { now: bought, then: null, first: bought }, property: house.property }); const line = (k) => a.groups[0].lines.find((l) => l.label.startsWith(k)); assert.equal(line('Lime plaster').much, '18.1 tonnes'); assert.equal(line('Plasterboard').much, '142 m\u00b2'); assert.equal(line('Builders skip').much, '6 to hire'); assert.match(amountsText(a, 'Larch House'), /Kitchen: walls 38\.0 m\u00b2, ceiling 12\.5 m\u00b2/);
  every(({ b }, h) => { for (const g of amounts({ parts: { now: b, then: h.all[0].b, first: h.all[0].b }, property: h.property }).groups) for (const l of g.lines) assert.ok(!/undefined|NaN|_/.test(`${l.label}${l.much}${l.basis}`), l.label); });
});
test('what changes is measured, and nothing changes against itself', () => {
  assert.deepEqual(changes(bought, bought), []); const c = Object.fromEntries(changes(bought, at('ground-floor-open'))); assert.equal(c['Kitchen-diner'], `${m2(12.5)} to ${m2(25.5)}`); assert.match(c['Changed use'], /Store to WC/); assert.equal(c['New rooms'], 'Utility');
});
test('doors are named by their rooms, never by a drawing reference', () => every(({ b }) => { for (const f of faults(b)) assert.ok(!/[a-z]+-[a-z]+-|undefined|NaN/.test(`${f.what} ${f.why}`), f.what); for (const w of passing(b)) assert.ok(w.name && !/undefined/.test(w.clashes.join())); }));
test('a stack on the far side is behind the roof', () => {
  const [, , east, west] = sides(bought); assert.deepEqual([east.name, west.name], ['East side', 'West side']); const before = (svg) => svg.indexOf('el-stack') < svg.indexOf('el-roof'); assert.ok(before(side(bought, east))); assert.ok(!before(side(bought, west))); assert.equal(sides(bought)[0].faces, 'facing north');
});
test('a pin is solid only where the place was recorded for this building', () => {
  const thing = { id: 'a', name: 'Boiler', room_key: 'kitchen', status: 'active' }; const d = { assets: [{ ...thing, plan_x_m: 2, plan_y_m: 6, plan_level: 'ground', plan_building_key: 'heather-house' }, { ...thing, id: 'b', name: 'Meter' }, { ...thing, id: 'c', name: 'Shed light', room_key: 'shed' }], storage: [], inventory: [], rooms: [{ key: 'kitchen', name: 'Kitchen' }, { key: 'shed', name: 'Shed' }] };
  const p = places(d, bought); const on = p.on('ground'); assert.deepEqual(on.map((x) => [x.thing.id, x.n, x.sure]), [['a', 1, true], ['b', 2, false]]); assert.match(on[0].fullRef, /^G-[A-J]\d+$/); assert.deepEqual(p.off.map((x) => x.thing.id), ['c']); assert.match(p.off[0].why, /shed/i);
});
test('the sheet has room round it and units with a space', () => { const s = sheet('<svg viewBox="0 0 10 8"><text>3.67 x 3.66m</text><text>8.7 m2</text></svg>'); assert.match(s, /viewBox="-0\.5 -0\.4 11\.15 8\.75"/); assert.match(s, /3\.66 m</); assert.match(s, /8\.7 m\u00b2</); });

test('the road is where the front door faces, and the door opens inwards', () => every(({ b }) => {
  const front = b.orientation?.frontFaces ?? 'south'; const road = resolvePlace(b, 'outside:front'); const garden = resolvePlace(b, 'outside:garden'); const d = b.envelope.depthM; if (front === 'north') { assert.ok(road.y < 0 && garden.y > d); } else if (front === 'south') { assert.ok(road.y > d && garden.y < 0); } const start = spawnPlace(b); assert.ok(start.x > 0 && start.x < b.envelope.widthM && start.y > 0 && start.y < d);
}));
test('every room can be stood in: inside it, off the furniture and the stairs', () => every(({ b, v }) => {
  for (const p of destinations(b).filter((x) => x.id.startsWith('room:'))) { const r = b.rooms.find((x) => `room:${x.id}` === p.id); const s = resolvePlace(b, p.id); assert.ok(s.x > r.rect[0] && s.x < r.rect[2] && s.y > r.rect[1] && s.y < r.rect[3], p.id); const on = (b.furniture ?? []).filter((f) => f.level === r.level && f.rect && s.x > f.rect[0] && s.x < f.rect[2] && s.y > f.rect[1] && s.y < f.rect[3]); assert.deepEqual(on.map((f) => f.id), [], `${v.id} ${p.id}`); }
  assert.equal(resolvePlace(b, 'room:nowhere'), null);
}));
test('a long note opens on its first sentence, and nothing of it is lost', () => {
  assert.deepEqual(headline('The wing is centred on the envelope. If it is offset, two rooms change size.'), { text: 'The wing is centred on the envelope', more: 'If it is offset, two rooms change size.' }); assert.deepEqual(headline('Not measured.'), { text: 'Not measured', more: null });
  every(({ b }) => { for (const a of unsettled(b)) { assert.ok(a.text.length > 5 && !/[.]$/.test(a.text), a.text); } });
});
