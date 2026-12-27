import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHouse } from '../../app/kernel/house.js';
import { atClock, MIN } from '../../app/kernel/time.js';
import { dryRun, steps, ran, ahead, along, marks, did, why } from '../../app/modules/automations/sums.js';

const T = atClock('2027-01-14', 1100); const dev = (id, kind, room = 'den', extra = {}) => ({ id, kind, name: id, room, level: 'ground', status: 'in_use', ...extra });
function make(rules = []) { let t = T; const house = createHouse({ rooms: [{ id: 'den', name: 'Den', level: 'ground' }], devices: [dev('lamp', 'lamp'), dev('top', 'lamp'), dev('lock', 'lock'), dev('fan', 'extractor'), dev('gate', 'lamp', 'den', { status: 'planned' })], rules, scenes: [{ id: 'out', name: 'Out', then: [{ target: { kind: 'lamp' }, set: { on: false } }] }], people: () => [{ id: 'p', name: 'Pat', home: true, miles: 0 }], now: () => t, place: { lat: 52, lon: 0 } }); house.use('simulated', { apply: (d, s) => s }); house.devices.forEach((d) => { d.source = 'simulated'; house.report(d.id, { lamp: { on: false }, lock: { locked: true }, extractor: { on: false } }[d.kind]); }); return { house, to: (x) => { t = x; } }; }

test('a dry run says what would move, and moves nothing', () => {
  const { house } = make(); house.report('lamp', { on: true }); const before = house.commands.length; const r = dryRun(house, { then: [{ type: 'scene', scene: 'out' }] }, T);
  assert.deepEqual(r.steps.map((s) => [s.changes.map((c) => c.device.id), s.same, s.person]), [[['lamp'], 1, 0]]); assert.deepEqual(r.steps[0].changes[0].was, { on: true }); assert.equal(house.state('lamp').on, true); assert.equal(house.commands.length, before);
});
test('what only a person may do is not counted as a change', () => { const { house } = make(); const [s] = dryRun(house, { then: [{ target: { kind: 'lock' }, set: { locked: false } }] }, T).steps; assert.deepEqual([s.changes.length, s.person], [0, 1]); });
test('a condition that fails is shown as failing', () => { const { house } = make(); const r = dryRun(house, { if: [{ type: 'home' }, { type: 'home', nobody: true }], then: [] }, T); assert.deepEqual(r.needs, [{ text: 'someone is in', ok: true }, { text: 'nobody is in', ok: false }]); });
test('a step in the room that sets it off says so', () => { const { house } = make(); const [s] = dryRun(house, { then: [{ target: { kind: 'extractor', room: 'same' }, set: { on: true } }] }, T).steps; assert.equal(s.where, true); assert.equal(steps(undefined, house).length, 0); });
test('a rule run by hand counts as having run', () => { const rule = { id: 'r', name: 'R', enabled: true, when: [{ type: 'time', at: '22:30' }], then: [{ target: { kind: 'lamp' }, set: { on: true } }] }; const { house, to } = make([rule]); assert.equal(ran(house, 'r', T).length, 0); to(T + MIN); house.engine.run(house.rules[0], T + MIN); assert.deepEqual(ran(house, 'r', T), [{ at: T + MIN, because: 'you ran it' }]); });
test('what comes next is in order, and what cannot be foreseen is apart', () => {
  const then = [{ target: { kind: 'lamp' }, set: { on: true } }]; const { house } = make([{ id: 'late', name: 'Late', enabled: true, when: [{ type: 'time', at: '23:00' }], then }, { id: 'soon', name: 'Soon', enabled: true, when: [{ type: 'time', at: '19:00' }], then }, { id: 'near', name: 'Near', enabled: true, when: [{ type: 'distance', miles: 5 }], then }, { id: 'close', name: 'Close', enabled: false, when: [{ type: 'distance', miles: 1 }], then }]);
  const a = ahead(house, T); assert.deepEqual(a.due.map((x) => x.rule.id), ['soon', 'late']); assert.deepEqual(a.waits.map((x) => x.rule.id), ['near']); assert.deepEqual(marks(house.rules).map((m) => m.miles), [1, 5]);
});
test('the way home runs from the door to the furthest mark', () => { assert.deepEqual([0, 15, 99, -1].map((m) => along(m, 15)), [0, 1, 1, 0]); assert.ok(along(1, 15) > 1 / 15, 'near miles are given more room'); });
test('what the house did is told once each, with why, and with what was held back', () => {
  const then = [{ type: 'scene', scene: 'out' }]; const { house, to } = make([{ id: 'r', name: 'R', enabled: true, when: [{ type: 'time', at: '18:21' }], then }, { id: 'h', name: 'H', enabled: true, when: [{ type: 'time', at: '18:22' }], if: [{ type: 'home', nobody: true }], then }]);
  house.scene('out', { who: 'Pat' }); to(T + 3 * MIN); house.engine.tick(T, T + 3 * MIN); const list = did(house, T);
  assert.deepEqual(list.map((x) => [x.rule?.id ?? x.scene.id, x.held ?? null]).sort(), [['h', 'nobody is in'], ['out', null], ['r', null]]); assert.equal(list.find((x) => x.scene).who, 'Pat'); assert.deepEqual(did(house, T + 10 * MIN), []);
  assert.deepEqual(['it was 18:21', 'the last person left', 'you ran it', undefined].map(why), [null, 'the last person left', 'run by hand', null]);
});
