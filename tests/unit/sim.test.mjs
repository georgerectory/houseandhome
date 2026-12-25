import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { composeBuilding } from '../../app/engine/building.js';
import { fitOut } from '../../app/sim/fitout.js';
import { simulate } from '../../app/sim/run.js';
import { weatherAt, dayWeather } from '../../app/sim/weather.js';
import { walkGraph, walk, purpose, rects, inRect } from '../../app/kernel/places.js';
import { KINDS } from '../../app/kernel/capabilities.js';
import { sayRule } from '../../app/kernel/rules.js';
import { local, HOUR, DAY, MIN } from '../../app/kernel/time.js';

const dir = new URL('../../data/buildings/', import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, dir)));
const all = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => readdirSync(new URL(`${d.name}/variants/`, dir)).map((f) => {
  const [stage, variant] = f.replace('.json', '').split('--');
  return { id: `${d.name}/${stage}--${variant}`, building: composeBuilding(read(`${d.name}/building.json`), read(`${d.name}/stages/${stage}.json`), read(`${d.name}/variants/${f}`)) };
}));
const home = all.find((x) => x.id.endsWith('post-extension--lived-in')).building;
const at = Date.UTC(2026, 0, 14, 19, 30);

test('every drawn house can be fitted out, and every device is inside its own room', () => {
  assert.ok(all.length >= 5);
  for (const { id, building } of all) {
    const devices = fitOut(building); assert.equal(new Set(devices.map((d) => d.id)).size, devices.length, id);
    for (const kind of ['ceiling_light', 'radiator', 'router', 'boiler', 'lock', 'doorbell', 'smoke']) assert.ok(devices.some((d) => d.kind === kind), `${id} has no ${kind}`);
    for (const d of devices) {
      assert.ok(KINDS[d.kind], d.kind); assert.ok([d.x, d.y, d.h].every(Number.isFinite), `${id} ${d.id}`);
      if (d.room) assert.ok(rects(building.rooms.find((r) => r.id === d.room)).some((q) => inRect(q, d.x, d.y, 0.3)), `${id}: ${d.name} is drawn outside its room`);
    }
  }
});

test('every room of every house can be walked to from the hall', () => {
  for (const { id, building } of all) {
    const g = walkGraph(building); const hall = building.rooms.find((r) => purpose(r) === 'hall');
    for (const r of building.rooms) { const w = walk(g, hall.id, r.id); assert.ok(w.metres < 40, `${id}: ${r.name} cannot be reached`); }
  }
});

test('the same moment is always lived the same way', () => {
  const a = simulate(home, { start: at, days: 2 }); const b = simulate(home, { start: at, days: 2 });
  const view = (s) => s.house.devices.map((d) => [d.id, s.house.state(d.id)]);
  assert.deepEqual(view(a), view(b));
});

const sim = simulate(home, { start: at, days: 7 });
test('a simulated week uses believable amounts', () => {
  const mid = (k) => { const v = [...sim.house.history.daily(k).values()].slice(1, -1); return v.reduce((a, x) => a + x, 0) / v.length; };
  assert.ok(mid('kwh') > 7 && mid('kwh') < 18, `electricity ${mid('kwh')}`);
  assert.ok(mid('gas') > 30 && mid('gas') < 110, `gas ${mid('gas')}`);
  assert.ok(mid('litres') > 180 && mid('litres') < 450, `water ${mid('litres')}`);
  for (const r of sim.rooms().values()) assert.ok(r.temp > 13 && r.temp < 25, `${r.room.name} ${r.temp}`);
});

test('the last day has a reading for every minute', () => {
  const w = sim.house.history.range('watts', at - DAY, at); assert.equal(w.length, 1440); assert.equal(w.filter((x) => x[1] === null).length, 0);
});

test('the devices add up to the meter', () => {
  const by = sim.house.devices.map((d) => sim.house.history.daily(`device:${d.id}`)); by.push(sim.house.history.daily('device:other'));
  const day = [...sim.house.history.daily('kwh').keys()][3]; const sum = by.reduce((a, m) => a + (m.get(day) ?? 0), 0);
  assert.ok(Math.abs(sum - sim.house.history.daily('kwh').get(day)) < 1e-6);
});

test('the starting rules are sound, readable, and nothing they ask for is refused', () => {
  for (const r of sim.house.rules) { assert.deepEqual(sim.house.checkRule(r), [], r.name); assert.ok(!/undefined|a device that/.test(sayRule(r, sim.house)), sayRule(r, sim.house)); }
  assert.deepEqual(sim.house.commands.filter((c) => c.stage !== 'applied'), []);
});

test('a leak shuts the water off and says so', () => {
  const s = simulate(home, { start: at, days: 1 }); s.trigger('leak'); s.runTo(at + 2 * MIN);
  assert.equal(s.house.state(s.house.devices.find((d) => d.kind === 'stopcock').id).open, false);
  assert.ok(s.house.events.some((e) => e.level === 'alarm' && /water is off/.test(e.text)));
});

test('what a person sets by hand is left alone', () => {
  const s = simulate(home, { start: at, days: 1 }); const lamp = s.house.devices.find((d) => d.kind === 'ceiling_light' && d.room === 'office');
  s.house.command(lamp.id, { on: true, level: 33 }, { by: 'person' }); s.runTo(at + 30 * MIN); assert.equal(s.house.state(lamp.id).level, 33);
});

test('weather: warmer in July than January, never raining from a clear sky', () => {
  const mean = (m) => { let a = 0; for (let i = 0; i < 28 * 4; i++) a += weatherAt(Date.UTC(2026, m, 1) + i * 6 * HOUR).temp; return a / 112; };
  assert.ok(mean(6) - mean(0) > 8);
  for (let i = 0; i < 2000; i++) { const w = weatherAt(Date.UTC(2026, 0, 1) + i * 4 * HOUR); if (w.rain) assert.ok(w.cloud > 0.6); assert.ok(w.temp > -10 && w.temp < 36); }
  const d = dayWeather(Date.UTC(2026, 5, 1, 12)); assert.ok(d.lo <= d.hi && d.dryHours <= 17); assert.ok(local(d.start).minutes === 0);
});

test('a real device beside simulated ones is neither moved nor overwritten', () => {
  const s = simulate(home, { start: at, days: 1 }); const calls = [];
  s.house.use('mqtt', { apply: (d) => { calls.push(d.id); return null; } });
  for (const kind of ['elec_meter', 'lock']) s.house.devices.find((d) => d.kind === kind).source = 'mqtt';
  const meter = s.house.devices.find((d) => d.kind === 'elec_meter'); const before = s.house.state(meter.id);
  s.runTo(at + 14 * HOUR); assert.equal(s.house.state(meter.id), before); assert.deepEqual(calls, []);
});

test('no layer reaches into one above it', () => {
  const may = { kernel: ['kernel'], sim: ['sim', 'kernel'], engine: ['engine', 'vendor'], ui: ['ui', 'kernel', 'vendor'], scene: ['scene', 'engine', 'kernel', 'vendor'] };
  const files = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(new URL(`${f.name}/`, d)) : f.name.endsWith('.js') ? [new URL(f.name, d)] : []));
  const app = new URL('../../app/', import.meta.url);
  for (const [layer, allowed] of Object.entries(may)) for (const f of files(new URL(`${layer}/`, app))) for (const [, spec] of readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?'(\.[^']+)'/g)) {
    const to = new URL(spec, f).pathname.replace(app.pathname, '').split('/')[0]; assert.ok(allowed.includes(to), `${f.pathname.replace(app.pathname, 'app/')} uses ${to}/`);
  }
});
