// What the house screens share: the order rooms stand in, the words under a
// name, what is offered when little is fitted, and the numbers of a chart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canDo, canRun, inOrder, namesRoom, numbers, under } from '../../app/modules/house/common.js';
import { HOUR, MIN } from '../../app/kernel/time.js';

const room = (name, areaM2) => ({ id: name.toLowerCase(), name, areaM2 });
test('rooms stand in the order they are lived in, the larger of two alike first', () => {
  const list = [room('WC', 2), room('Hallway', 6), room('Bedroom 2', 9), room('Bedroom 1', 14), room('Kitchen-diner', 20), room('Living room', 18)];
  assert.deepEqual(inOrder(list).map((r) => r.name), ['Living room', 'Kitchen-diner', 'Bedroom 1', 'Bedroom 2', 'Hallway', 'WC']); assert.equal(list[0].name, 'WC', 'the list it was given is left alone');
});

test('a room is said under a name only when the name has not said it', () => {
  assert.equal(namesRoom('Kitchen speaker', 'Kitchen-diner'), true); assert.equal(namesRoom('Bedroom fan', 'Master bedroom'), false); assert.equal(namesRoom('Office fan', 'Office'), true);
  assert.equal(under('Office fan', 'Office', 'Off'), 'Off'); assert.equal(under('Television', 'Living room', 'Off'), 'Living room. Off'); assert.equal(under('Office fan', 'Office'), null);
});

const lamp = { id: 'l', kind: 'lamp', name: 'Lamp', room: 'a', status: 'in_use' }; const leak = { id: 'w', kind: 'leak', name: 'Leak', room: 'a', status: 'planned' };
const house = { devices: [lamp, leak], scenes: [{ id: 'dim', then: [{ target: { kind: 'lamp' }, set: { level: 20 } }] }, { id: 'shut', then: [{ target: { kind: 'lock' }, set: { locked: true } }] }] };
test('only what could happen here is offered', () => {
  assert.equal(canDo(house.scenes[0].then, house), true); assert.equal(canDo(house.scenes[1].then, house), false); assert.equal(canDo([{ type: 'scene', scene: 'dim' }], house), true); assert.equal(canDo([{ type: 'scene', scene: 'gone' }], house), false); assert.equal(canDo([{ type: 'tell', text: 'x' }], house), false);
  const then = house.scenes[0].then; assert.equal(canRun({ when: [{ type: 'time', at: '09:00' }], then }, house), true); assert.equal(canRun({ when: [{ type: 'state', target: { kind: 'leak' }, key: 'alert', value: true }], then }, house), false, 'a sensor only planned can set nothing off');
});

test('a chart becomes rows of averages, with a gap where nothing was read', () => {
  const t = 20 * HOUR; const a = { points: [[t, 10], [t + 30 * MIN, 20], [t + HOUR, null], [t + 2 * HOUR, 7]] }; const b = { points: [[t + HOUR, 3]] };
  assert.deepEqual(numbers([a, b], t, t + 4 * HOUR), [[t, 15, null], [t + HOUR, null, 3], [t + 2 * HOUR, 7, null]]);
});
