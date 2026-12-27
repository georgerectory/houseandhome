import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHouse } from '../../app/kernel/house.js';
import { createHistory } from '../../app/kernel/history.js';
import { MIN, atClock } from '../../app/kernel/time.js';
import { heatPlan, heatSteps, averageLine, airWord, dampHours, losing, boilerRan, hasRead } from '../../app/modules/climate/sums.js';

const T = atClock('2027-01-14', 1100); const dev = (id, kind, room = 'den', extra = {}) => ({ id, kind, name: id, room, level: 'ground', status: 'in_use', ...extra });
const make = (rules) => { const house = createHouse({ rooms: [{ id: 'den', name: 'Den', level: 'ground' }, { id: 'hall', name: 'Hall', level: 'ground' }], devices: [dev('rad', 'radiator'), dev('lamp', 'lamp'), dev('door', 'contact', null)], rules, scenes: [{ id: 'out', name: 'Out', then: [{ target: { kind: 'lamp' }, set: { on: false } }, { target: { kind: 'radiator' }, set: { target: 16 } }] }], people: () => [], now: () => T, place: { lat: 52, lon: 0 } }); return house; };

test('the plan holds rules that touch the heating, scenes opened up, and no others', () => {
  const house = make([{ id: 'late', name: 'Late', enabled: true, when: [{ type: 'time', at: '22:30' }], then: [{ target: { kind: 'radiator' }, set: { target: 16.5 } }] }, { id: 'gone', name: 'Gone', enabled: true, when: [{ type: 'home', event: 'last_leaves' }], then: [{ type: 'scene', scene: 'out' }] }, { id: 'dark', name: 'Dark', enabled: true, when: [{ type: 'time', at: '23:00' }], then: [{ target: { kind: 'lamp' }, set: { on: false } }] }, { id: 'off', name: 'Off', enabled: false, when: [{ type: 'time', at: '21:00' }], then: [{ target: { kind: 'radiator' }, set: { target: 12 } }] }]);
  const p = heatPlan(house, T); assert.deepEqual(p.due.map((x) => [x.rule.id, x.text, x.at]), [['late', 'Radiators to 16.5\u00b0', atClock('2027-01-14', 1350)]]); assert.deepEqual(p.waits.map((x) => [x.rule.id, x.text, x.when]), [['gone', 'Radiators to 16\u00b0', 'When the last person leaves']]); assert.equal(heatSteps(house.rules[1], house).length, 1);
});
test('a mean leaves out the rooms with no reading', () => {
  const h = createHistory(); h.add('temp:a', T, 18); h.add('temp:b', T, 20); assert.deepEqual(averageLine(h, ['a', 'b', 'c'].map((r) => `temp:${r}`), T, T + MIN).map((p) => p[1]), [19]); assert.deepEqual(averageLine(h, [], T, T + MIN), []);
});
test('a first room that has never been read does not hide the others', () => { const h = createHistory(); h.add('temp:b', T, 20); assert.deepEqual(averageLine(h, ['temp:a', 'temp:b'], T, T + MIN).map((p) => p[1]), [20]); });
test('air is named by the published marks', () => { assert.deepEqual([799, 800, 1500, 1501].map(airWord), ['Fresh', 'Fair', 'Fair', 'Stuffy']); });
test('damp hours and boiler minutes count only what was read', () => {
  const h = createHistory(); for (let i = 1; i <= 120; i++) h.add('humidity:den', T - i * MIN, i <= 90 ? 70 : 60); for (let i = 1; i <= 30; i++) h.add('gas', T - i * MIN, i <= 20 ? 12 : 0); assert.equal(dampHours(h, 'den', T), 1.5); assert.equal(boilerRan(h, T), 20); assert.equal(dampHours(h, 'hall', T), 0);
});
test('an open door is told against the room it opens into', () => {
  const house = make([]); house.report('door', { open: true }); house.report('rad', { heating: true }); assert.deepEqual(losing(house, 'den').map((x) => [x.device.id, x.room, x.heating]), [['door', 'den', true]]); assert.equal(losing(house, 'hall')[0].heating, false); house.report('door', { open: false }); assert.deepEqual(losing(house, 'den'), []);
});
test('a room nobody measures has no record to draw', () => { const h = createHistory(); h.add('temp:b', T, 20); assert.equal(hasRead(h, 'temp:a', T - MIN, T + MIN), false); assert.equal(hasRead(h, 'temp:b', T - MIN, T + MIN), true); });
