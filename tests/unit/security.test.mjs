import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MIN, HOUR, atClock } from '../../app/kernel/time.js';
import { doors, doorIs, sayDoors, rings, timeline, sayIn } from '../../app/modules/security/sums.js';

const T = atClock('2027-01-14', 1100); const dev = (id, kind, room, name) => ({ id, kind, name, room, status: 'in_use' }); const clock = (t) => String((T - t) / MIN);
const DEV = [dev('c1', 'contact', 'hall', 'Front door'), dev('l1', 'lock', 'hall', 'Front door lock'), dev('c2', 'contact', 'den', 'Back door'), dev('l2', 'lock', 'den', 'Back door lock'), dev('bell', 'doorbell', null, 'Doorbell')];
const say = (s) => sayDoors(doors({ devices: DEV }).map((d) => ({ ...d, is: doorIs(d, (id) => s[id]) }))); const ok = { c1: { heard: 1, open: false }, l1: { heard: 1, locked: true }, c2: { heard: 1, open: false }, l2: { heard: 1, locked: true } };

test('all is well is said only when every part of every door has answered', () => {
  assert.equal(say(ok).title, 'Shut and locked'); assert.equal(say({ ...ok, l2: { heard: null, locked: true } }).title, 'Front door shut and locked'); assert.deepEqual(say({ ...ok, l2: { heard: null, locked: true } }).quiet.map((d) => d.name), ['Back door']);
  assert.equal(say({ ...ok, c1: { heard: 1, online: false, open: false }, l2: { heard: null } }).title, 'Not known', 'one that has stopped answering is not shut'); assert.equal(say({}).bad, false);
});
test('an open door is said before an unlocked one', () => { assert.equal(say({ ...ok, l1: { heard: 1, locked: false } }).title, 'Front door unlocked'); const s = say({ ...ok, l1: { heard: 1, locked: false }, c2: { heard: 1, open: true } }); assert.equal(s.title, 'Back door open'); assert.equal(s.bad, true); assert.equal(s.loose.length, 1); });

const ev = (id, type, at, extra) => ({ id, type, at, ...extra }); const folk = [{ id: 'a', name: 'Alex', home: true }, { id: 's', name: 'Sam', home: true }];
const EVENTS = [ev(1, 'presence', T - 9 * HOUR, { person: 'a', home: false, text: 'Alex out' }), ev(2, 'presence', T - 8 * HOUR, { person: 's', home: false, text: 'Sam out' }), ev(3, 'change', T - 7 * HOUR, { device: 'bell', active: true }), ev(4, 'presence', T - 3 * HOUR, { person: 's', home: true, text: 'Sam home' }), ev(5, 'change', T - 2 * HOUR, { device: 'bell', active: true }), ev(6, 'change', T - HOUR, { device: 'l1', active: true, who: 'Alex' }), ev(7, 'presence', T - HOUR + MIN, { person: 'a', home: true, text: 'Alex home' }), ev(8, 'change', T - HOUR + MIN, { device: 'c1', active: true }), ev(9, 'change', T - HOUR + 2 * MIN, { device: 'c1', active: false }), ev(10, 'change', T - HOUR + 3 * MIN, { device: 'l1', active: false })];
const house = { devices: DEV, events: EVENTS, rules: [], people: () => folk, device: (id) => DEV.find((d) => d.id === id) };

test('who was in is read back from who came and went', () => { assert.deepEqual(rings(house, T - 24 * HOUR, T).map((r) => r.home.map((p) => p.name)), [[], ['Sam']]); });
test('coming home is one thing that happened, not four', () => { const l = timeline(house, T - 90 * MIN, T, clock); assert.deepEqual(l.map((x) => [x.title, x.sub]), [['Alex home', 'Front door, locked again 57']]); });
test('a lock that answers and has not said it is locked is never locked', () => {
  const half = { ...ok, l1: { heard: 1, locked: null }, c2: { heard: 1 } }; const is = doors({ devices: DEV }).map((d) => doorIs(d, (id) => half[id])); assert.deepEqual(is.map((x) => [x.open, x.locked]), [[false, null], [null, true]]);
  const s = say(half); assert.equal(s.title, 'Not known'); assert.equal(s.quiet.length, 2); assert.equal(s.bad, false);
});
test('nobody in is said only when everybody is known to be out', () => {
  assert.equal(sayIn([{ name: 'Alex', home: false }, { name: 'Sam', home: null }]), 'Who is in is not known'); assert.equal(sayIn([{ name: 'Alex', home: true }, { name: 'Sam', home: null }]), 'Alex in'); assert.equal(sayIn([{ name: 'Alex', home: false }]), 'Nobody in'); assert.equal(sayIn([]), 'Who is in is not known');
  const list = rings({ ...house, people: () => folk.map((p) => ({ ...p, home: null })), events: EVENTS.filter((e) => e.type !== 'presence') }, T - 24 * HOUR, T); assert.ok(list.length > 0 && list.every((r) => !r.missed), 'a ring is missed only when nobody was in');
});
