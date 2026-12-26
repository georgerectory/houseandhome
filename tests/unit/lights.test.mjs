import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHouse } from '../../app/kernel/house.js';
import { MIN, atClock } from '../../app/kernel/time.js';
import { leftOn, litLines, usedOn, pence } from '../../app/modules/lights/sums.js';
import { spells, together, lasted } from '../../app/domain/spells.js';

const T0 = atClock('2027-01-14', 1080); const dev = (id, kind, room = 'den') => ({ id, kind, name: id, room, level: 'ground', status: 'in_use' });
function make() { let t = T0; const house = createHouse({ rooms: [{ id: 'den', name: 'Den', level: 'ground' }], devices: [dev('lamp', 'lamp'), dev('top', 'ceiling_light'), dev('eye', 'motion')], rules: [], scenes: [], people: () => [], now: () => t }); for (const id of ['lamp', 'top']) house.report(id, { on: false }); return { house, go: (min) => { t += min * MIN; return t; } }; }

test('a light is left on once the room has been still, counted from whichever came second', () => {
  const { house, go } = make(); house.report('eye', { motion: true, lastMotion: T0 }); house.report('eye', { motion: false }); const lit = go(10); house.report('lamp', { on: true });
  assert.deepEqual(leftOn(house, go(14)), [], 'not yet'); const l = leftOn(house, go(1)); assert.deepEqual(l.map((x) => [x.device.id, x.from]), [['lamp', lit]], 'from the switch, not the older movement');
  house.report('eye', { motion: true }); assert.deepEqual(leftOn(house, go(30)), [], 'somebody is there');
});
test('a room with no sensor is never called empty', () => { const { house, go } = make(); house.devices.find((d) => d.id === 'eye').status = 'planned'; house.report('lamp', { on: true }); assert.deepEqual(leftOn(house, go(600)), []); });
test('two lights in one room are one line, not twice the time', () => {
  const { house, go } = make(); house.report('lamp', { on: true }); go(30); house.report('top', { on: true }); go(30); house.report('lamp', { on: false }); go(30); house.report('top', { on: false }); const [l] = litLines(house, [{ id: 'den', name: 'Den' }], go(30)); assert.equal(l.minutes, 90); assert.equal(l.spells.length, 1);
});
test('a stretch that began before is cut, and one still going is now', () => {
  const e = (at, active) => ({ type: 'change', device: 'x', at, active }); const s = spells([e(0, true), e(10, false), e(20, true)], 'x', 5, 30); assert.deepEqual(s.map((x) => [x.from, x.to, x.cut, x.now, x.since]), [[5, 10, true, false, 0], [20, 30, false, true, 20]]);
  assert.deepEqual(spells([], 'x', 0, 9, true).map((x) => [x.from, x.to, x.now]), [[0, 9, true]]); assert.deepEqual(spells([], 'x', 0, 9), []); assert.equal(lasted(together([...s, { from: 8, to: 21, now: false }])), 25);
});
test('pennies are said as pennies', () => { assert.deepEqual([0.0091, 0.26, 1.2].map(pence), ['0.9p', '26p', '\u00a31.20']); assert.equal(usedOn({ daily: () => new Map([['k', 0.5]]) }, [{ id: 'a' }, { id: 'b' }], 'k'), 1); });
test('a lamp already on when it is first heard from is not said to have been on before', () => {
  let t = T0; const house = createHouse({ rooms: [{ id: 'den', name: 'Den', level: 'ground' }], devices: [dev('lamp', 'lamp'), dev('eye', 'motion')], now: () => t }); house.report('lamp', { on: true }); t += 20 * MIN;
  const [l] = litLines(house, [{ id: 'den', name: 'Den' }], t); assert.equal(l.minutes, 20); assert.deepEqual([l.spells[0].cut, l.spells[0].since], [true, null]); house.report('eye', { temp: 19 }); assert.deepEqual(leftOn(house, t), [], 'and a sensor that has not said the room is still does not make it empty');
});
