import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHistory } from '../../app/kernel/history.js';
import { MIN, HOUR, DAY, atClock } from '../../app/kernel/time.js';
import { signalWord, signalBars, joined, outages, measured, counted, since } from '../../app/modules/network/sums.js';

const T = atClock('2027-01-14', 1100); const line = (cut = () => false, days = 7, down = 5) => { const h = createHistory(); for (let t = T - days * DAY; t < T; t += MIN) { const off = cut(t); h.add('down', t, off ? 0 : down); if (!off) h.add('latency', t, 14); } return h; };

test('a signal is named by what it can carry', () => { assert.deepEqual([-55, -56, -67, -68, -75, -76].map(signalWord), ['Strong', 'Good', 'Good', 'Fair', 'Fair', 'Weak']); assert.deepEqual([-50, -80].map(signalBars), [4, 1]); });
test('a cut is a reply that is missing while the line was watched', () => {
  assert.deepEqual(outages(line(), T), []); const l = outages(line((t) => t >= T - 5 * HOUR && t < T - 5 * HOUR + 22 * MIN), T); assert.deepEqual(l, [{ from: T - 5 * HOUR, to: T - 5 * HOUR + 22 * MIN, now: false }]);
  const n = outages(line((t) => t >= T - 10 * MIN), T); assert.equal(n.length, 1); assert.equal(n[0].now, true); assert.equal(n[0].to, T);
});
test('no record is not a clean record', () => { const none = createHistory(); assert.deepEqual(outages(none, T), []); assert.equal(measured(none, T), false); assert.equal(since(none, T), null); assert.ok(T - since(line(() => false, 1), T) < DAY + HOUR); });
test('speed is said only where traffic was counted', () => { assert.equal(counted(line(), T), true); assert.equal(counted(line(() => false, 1, 0), T), false); });
test('what a device says of its own signal wins over the drawing', () => {
  const d = (id, kind, x, extra) => ({ id, kind, name: id, x, y: 1, level: 'ground', status: 'in_use', ...extra }); const house = { devices: [d('r', 'router', 1), d('a', 'access_point', 9), d('tv', 'tv', 8.5, { wifi: true }), d('fan', 'fan', 1.5, { wifi: true }), d('nas', 'nas', 1, { cable: true }), d('lamp', 'lamp', 2)] };
  const s = { tv: { heard: 1, via: 'r', rssi: -71 }, fan: { heard: 1 } }; const l = joined(house, [{ id: 'p', home: true, phone: "Pat's phone", room: null }], () => null, (id) => s[id]); const by = Object.fromEntries(l.map((x) => [x.id, x]));
  assert.deepEqual([by.tv.via, by.tv.db, by.tv.read], ['r', -71, true]); assert.deepEqual([by.fan.via, by.fan.read], ['r', false]); assert.equal(by.nas.cable, true); assert.equal(by['phone-p'].db, null, 'a phone in no known room has no signal'); assert.equal(by.lamp, undefined);
});
test('a line that never gave a reply time is not a line that was cut', () => { const h = createHistory(); for (let t = T - DAY; t < T; t += MIN) h.add('down', t, 4); assert.deepEqual(outages(h, T), []); assert.equal(measured(h, T), false); });
