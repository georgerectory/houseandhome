import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSettings, initialState, primaryAction, KINDS, isActive, describe } from '../../app/kernel/capabilities.js';
import { local, startOfDay, dateKey, fromKey, addDays, daysBetween, sunTimes, HOUR, DAY, MIN } from '../../app/kernel/time.js';
import { createHistory } from '../../app/kernel/history.js';
import { createHouse } from '../../app/kernel/house.js';
import { sayRule, nextRun } from '../../app/kernel/rules.js';

const rooms = [{ id: 'hall', name: 'Hall', level: 'ground' }, { id: 'den', name: 'Den', level: 'ground' }];
const dev = (id, kind, room = 'den', extra = {}) => ({ id, kind, name: id, room, level: 'ground', status: 'in_use', ...extra });
function make(rules = [], extra = {}) {
  let t = Date.UTC(2026, 5, 10, 12); let people = [{ id: 'p', name: 'Pat', home: true, miles: 0, approaching: false }];
  const house = createHouse({
    rooms, rules, now: () => t, people: () => people,
    scenes: [{ id: 'dark', name: 'Dark', then: [{ target: { kind: 'lamp' }, set: { on: false } }, { target: { kind: 'lock' }, set: { locked: false } }] }],
    devices: [dev('lamp', 'lamp'), dev('lock', 'lock', 'hall'), dev('leak', 'leak'), dev('tap', 'stopcock'), dev('rad', 'radiator'), dev('gate', 'gate', null, { status: 'planned' }), dev('smoke', 'smoke')],
    ...extra,
  });
  return { house, go: (ms) => { const from = t; t += ms; house.engine.tick(from, t); }, people: (p) => { people = p; }, at: () => t, set: (v) => { t = v; } };
}

test('every kind has a layer, real capabilities, a fresh state and something to say', () => {
  for (const [kind, k] of Object.entries(KINDS)) {
    const s = initialState(kind);
    assert.ok(k.label && k.layer && k.caps.length, kind);
    assert.equal(typeof isActive({ kind }, s), 'boolean', kind);
    assert.ok(!/undefined|NaN/.test(describe({ kind }, s)), `${kind}: ${describe({ kind }, s)}`);
    const act = primaryAction({ kind }, s);
    if (act) assert.ok(!checkSettings(kind, act.settings).error, `${kind} offers something it would refuse`);
  }
});

test('settings are clamped to the range and unknown ones refused', () => {
  assert.deepEqual(checkSettings('lamp', { level: 400 }).settings, { level: 100 });
  assert.deepEqual(checkSettings('radiator', { target: 60 }).settings, { target: 28 });
  assert.match(checkSettings('lamp', { colour: 'red' }).error, /cannot set/);
  assert.match(checkSettings('lamp', { on: 'yes' }).error, /true or false/);
  assert.match(checkSettings('alarm', { armed: 'sideways' }).error, /one of/);
  assert.match(checkSettings('smoke', { alert: false }).error, /cannot set/);
});

test('safety devices are never switched, whoever asks', () => {
  const { house } = make();
  const r = house.command('smoke', { alert: false }, { by: 'person', confirmed: true });
  assert.equal(r.ok, false); assert.match(r.reason, /never switched/);
});

test('unlocking needs a person and a hold; locking up does not need a person', () => {
  const { house } = make();
  assert.match(house.command('lock', { locked: false }).reason, /Hold/);
  assert.match(house.command('lock', { locked: false }, { by: 'rule', confirmed: true }).reason, /Only a person/);
  assert.equal(house.state('lock').locked, true);
  assert.equal(house.command('lock', { locked: false }, { by: 'person', confirmed: true }).ok, true);
  assert.equal(house.command('lock', { locked: true }, { by: 'rule' }).ok, true);
  assert.equal(house.commands.length, 4, 'refusals are recorded as well');
});

test('a scene cannot smuggle an unlock past the rule', () => {
  const { house } = make(); house.command('lamp', { on: true });
  house.scene('dark');
  assert.equal(house.state('lamp').on, false); assert.equal(house.state('lock').locked, true);
});

test('a tap delivered twice acts once, and a late one not at all', () => {
  const { house, at } = make();
  house.command('lamp', { on: true }, { key: 'k1' }); house.command('lamp', { on: false }, { key: 'k2' });
  assert.equal(house.command('lamp', { on: true }, { key: 'k1' }).repeated, true);
  assert.equal(house.state('lamp').on, false);
  assert.match(house.command('lamp', { on: true }, { sentAt: at() - 60_000 }).reason, /too long/);
});

test('an unfitted device says so', () => {
  assert.match(make().house.command('gate', { position: 100 }, { confirmed: true }).reason, /not fitted/);
});

test('a state rule fires once when it becomes true, after the hold', () => {
  const rule = { id: 'r', name: 'Lock', enabled: true, when: [{ type: 'state', target: { kind: 'lock' }, key: 'locked', value: false, forMinutes: 3 }], then: [{ target: { kind: 'lock' }, set: { locked: true } }] };
  const { house, go } = make([rule]); go(MIN);
  house.command('lock', { locked: false }, { confirmed: true });
  go(MIN); go(MIN); assert.equal(house.state('lock').locked, false);
  go(MIN); go(MIN); assert.equal(house.state('lock').locked, true); assert.equal(rule.runs, 1);
  go(HOUR); assert.equal(rule.runs, 1);
});

test('conditions that fail leave a reason behind', () => {
  const rule = { id: 'r', name: 'Lamp', enabled: true, when: [{ type: 'time', at: '13:30' }], if: [{ type: 'dark' }], then: [{ target: { kind: 'lamp' }, set: { on: true } }] };
  const { house, go } = make([rule]); go(HOUR); go(HOUR);
  assert.equal(house.state('lamp').on, false); assert.equal(rule.runs, undefined); assert.equal(rule.lastSkip.blocked, 'it is dark');
});

test('distance: fires on the way home, not on the way out', () => {
  const rule = { id: 'r', name: 'Warm', enabled: true, when: [{ type: 'distance', miles: 5 }], then: [{ target: { kind: 'radiator' }, set: { target: 21 } }] };
  const { house, go, people } = make([rule]); const p = { id: 'p', name: 'Pat', home: false };
  people([{ ...p, miles: 2, approaching: false }]); go(MIN); assert.equal(rule.runs, undefined);
  people([{ ...p, miles: 9, approaching: true }]); go(MIN);
  people([{ ...p, miles: 4.8, approaching: true }]); go(MIN); assert.equal(house.state('rad').target, 21); assert.equal(rule.runs, 1);
});

test('a rule that would unlock or disarm is refused before it is saved', () => {
  const { house } = make(); const base = { when: [{ type: 'time', at: '08:00' }] };
  assert.equal(house.checkRule({ ...base, then: [{ target: { kind: 'lamp' }, set: { on: true } }] }).length, 0);
  assert.match(house.checkRule({ ...base, then: [{ target: { kind: 'lock' }, set: { locked: false } }] }).join(), /may not unlock/);
  assert.match(house.checkRule({ ...base, then: [{ target: { kind: 'boiler' }, set: { on: true } }] }).join(), /nothing fitted/);
  assert.match(house.checkRule({ when: [], then: [] }).join(' '), /never starts.*does nothing/);
});

test('a rule reads as a sentence and knows when it runs next', () => {
  const rule = { id: 'r', name: 'x', enabled: true, when: [{ type: 'time', at: '07:00', days: [1, 2, 3, 4, 5] }], if: [{ type: 'home' }], then: [{ target: { kind: 'lamp' }, set: { on: true, level: 40 } }] };
  const { house, at } = make([rule]);
  assert.equal(sayRule(rule, house), 'At 07:00 on weekdays, if someone is home: turn on the lamp to 40%.');
  const next = nextRun(rule, at(), house.place); assert.equal(local(next).minutes, 420); assert.equal(dateKey(next), '2026-06-11');
});

test('days are local: a clock change does not lose or repeat one', () => {
  const spring = Date.UTC(2026, 2, 29, 12); const autumn = Date.UTC(2026, 9, 25, 12);
  assert.equal((startOfDay(spring + DAY) - startOfDay(spring)) / HOUR, 23);
  assert.equal((startOfDay(autumn + DAY) - startOfDay(autumn)) / HOUR, 25);
  assert.equal(addDays('2026-03-28', 2), '2026-03-30'); assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(daysBetween('2026-10-24', '2026-10-26'), 2); assert.equal(dateKey(fromKey('2026-07-01')), '2026-07-01');
});

test('the sun rises and sets at believable times', () => {
  const june = sunTimes(Date.UTC(2026, 5, 21, 12)); const dec = sunTimes(Date.UTC(2026, 11, 21, 12));
  const h = (a, b) => (b - a) / HOUR;
  assert.ok(Math.abs(h(june.sunrise, june.sunset) - 16.6) < 0.4); assert.ok(Math.abs(h(dec.sunrise, dec.sunset) - 7.9) < 0.4);
});

test('history averages within a step and leaves gaps where nothing was read', () => {
  const h = createHistory(); const t = Date.UTC(2026, 0, 5, 10);
  h.add('w', t, 100); h.add('w', t + 20_000, 200); h.add('w', t + 3 * MIN, 50);
  const r = h.range('w', t, t + 5 * MIN); assert.equal(r[0][1], 150); assert.equal(r[1][1], null); assert.equal(r[3][1], 50);
  h.addDaily('kwh', t, 1.5); h.addDaily('kwh', t + HOUR, 0.5); assert.equal(h.daily('kwh').get('2026-01-05'), 2);
});
