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

test('everything it plays has spoken before anybody looks', () => {
  // The first moment of a page that has only just opened.
  const s = simulate(home, { start: at, days: 7, lazy: true }); let n = 0;
  for (const d of s.house.devices) { if (d.status !== 'in_use') continue; n += 1; for (const [k, v] of Object.entries(s.house.state(d.id))) assert.ok(v !== null || ['lastMotion', 'lastEvent'].includes(k), `${d.name} says nothing of its ${k}`); }
  assert.ok(n > 80); assert.deepEqual(s.house.events, [], 'and none of it is told as something that happened');
});

test('a go of each machine takes what a real one does, however long the strides', () => {
  // Sources beside MACHINES in run.js.
  const REAL = { dishwasher: [0.8, 0.06], washer: [1.1, 0.08], oven: [0.76, 0.08], kettle: [0.11, 0.01] };
  for (const minutes of [1, 5]) {
    const s = simulate(home, { start: at, days: 0 }); const went = {}; const used = {}; const kind = (id) => s.house.device(id).kind; s.house.subscribe((m) => { if (m.topic === 'event' && m.event.type === 'change' && m.event.active) went[kind(m.event.device)] = (went[kind(m.event.device)] ?? 0) + 1; });
    for (let i = 0; i < (8 * 1440) / minutes; i++) s.runTo(s.time() + minutes * MIN);
    for (const d of s.house.devices) if (REAL[d.kind]) used[d.kind] = [...s.house.history.daily(`device:${d.id}`).values()].reduce((a, v) => a + v, 0);
    for (const [k, [kwh, by]] of Object.entries(REAL)) assert.ok(Math.abs(used[k] / went[k] - kwh) <= by, `${k} takes ${(used[k] / went[k]).toFixed(3)} kWh in strides of ${minutes}`);
  }
});

test('a year of it is a year of a home this size with two people in', () => {
  // Ofgem's typical home from July 2026 uses 2,500 kWh of electricity and
  // 9,500 of gas; low to high, as consulted on in March 2026, 1,600 to
  // 3,800 and 6,000 to 14,000. This one is over on electricity by what it
  // has and most have not: cameras and network kit, three towel rails
  // and two air purifiers, about 1,400 kWh a year between them. The
  // Environment Agency has 136.5 litres a person a day in 2024 to 2025.
  const sum = { kwh: 0, gas: 0, litres: 0 }; let days = 0;
  for (const m of [0, 3, 6, 9]) { const s = simulate(home, { start: Date.UTC(2026, m, 20, 12), days: 8 }); const h = s.house.history; const keys = [...h.daily('kwh').keys()].slice(1, -1); days += keys.length; for (const k in sum) sum[k] += keys.reduce((a, d) => a + h.daily(k).get(d), 0); }
  const year = (k) => (sum[k] / days) * 365; assert.ok(year('kwh') > 2500 && year('kwh') < 4200, `electricity ${year('kwh')}`); assert.ok(year('gas') > 7000 && year('gas') < 12500, `gas ${year('gas')}`); assert.ok(Math.abs(year('litres') / (365 * 2 * 136.5) - 1) < 0.12, `water ${year('litres')}`);
});

test('a shower steams the room up, and the fan clears it', () => {
  const showers = sim.house.events.filter((e) => e.type === 'change' && e.active && sim.house.device(e.device)?.kind === 'shower').length; const cleared = sim.house.events.filter((e) => e.type === 'rule' && e.rule === 'steam').length;
  assert.ok(showers >= 10 && cleared >= showers * 0.7, `${cleared} of ${showers}`);
});
