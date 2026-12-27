import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSettings, initialState, primaryAction, KINDS, isActive, activity, describe, ruleMay, holdable } from '../../app/kernel/capabilities.js';
import { local, startOfDay, dateKey, fromKey, addDays, daysBetween, sunTimes, atClock, HOUR, DAY, MIN } from '../../app/kernel/time.js';
import { createHistory } from '../../app/kernel/history.js';
import { createHouse, KEPT } from '../../app/kernel/house.js';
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
  if (!extra.bare) house.use('simulated', { apply: (d, settings) => settings });
  // What each says first. The kernel itself starts knowing nothing.
  const first = { lamp: { on: false }, lock: { locked: true }, leak: { alert: false }, stopcock: { open: true }, radiator: { target: 19, heating: false } };
  if (!extra.silent) house.devices.forEach((d) => house.report(d.id, first[d.kind] ?? {}));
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
  assert.match(house.command('lock', { locked: false }, { by: 'person' }).reason, /Hold/);
  assert.match(house.command('lock', { locked: false }, { by: 'rule', confirmed: true }).reason, /a person/);
  assert.match(house.command('lock', { locked: false }, { confirmed: true }).reason, /a person/, 'a caller that does not say who it is gets nothing');
  assert.equal(house.state('lock').locked, true);
  assert.equal(house.command('lock', { locked: false }, { by: 'person', confirmed: true }).ok, true);
  assert.equal(house.command('lock', { locked: true }, { by: 'rule' }).ok, true);
  assert.equal(house.commands.length, 5, 'refusals are recorded as well');
});

test('a scene cannot smuggle an unlock past the rule', () => {
  const { house } = make(); house.command('lamp', { on: true }, { by: 'person' });
  assert.equal(house.scene('dark').ok, false, 'and it says it did not finish');
  assert.equal(house.state('lamp').on, false); assert.equal(house.state('lock').locked, true);
});

test('a tap delivered twice acts once, and a late one not at all', () => {
  const { house, at } = make();
  house.command('lamp', { on: true }, { by: 'person', key: 'k1' }); house.command('lamp', { on: false }, { by: 'person', key: 'k2' });
  assert.equal(house.command('lamp', { on: true }, { key: 'k1' }).repeated, true);
  assert.equal(house.state('lamp').on, false);
  for (const sentAt of [at() - 60_000, at() + 600_000]) assert.match(house.command('lamp', { on: true }, { by: 'person', sentAt }).reason, /Too late/);
});

test('an unfitted device says so', () => {
  assert.match(make().house.command('gate', { position: 100 }, { confirmed: true }).reason, /not fitted/);
});

test('a state rule fires once when it becomes true, after the hold', () => {
  const rule = { id: 'r', name: 'Lock', enabled: true, when: [{ type: 'state', target: { kind: 'lock' }, key: 'locked', value: false, forMinutes: 3 }], then: [{ target: { kind: 'lock' }, set: { locked: true } }] };
  const { house, go } = make([rule]); go(MIN);
  house.command('lock', { locked: false }, { by: 'person', confirmed: true });
  go(MIN); go(MIN); assert.equal(house.state('lock').locked, false);
  go(MIN); go(MIN); assert.equal(house.state('lock').locked, true); assert.equal(rule.runs, 1);
  go(HOUR); assert.equal(rule.runs, 1);
});

test('conditions that fail leave a reason behind', () => {
  const rule = { id: 'r', name: 'Lamp', enabled: true, when: [{ type: 'time', at: '13:30' }], if: [{ type: 'dark' }], then: [{ target: { kind: 'lamp' }, set: { on: true } }] };
  const { house, go } = make([rule]); go(25 * MIN); go(10 * MIN);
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
  const refused = (then, re, when = base.when) => assert.match(house.checkRule({ when, then: [then] }).join(' '), re);
  refused({ target: { kind: 'lock' }, set: { locked: false } }, /a person has to/);
  refused({ target: { kind: 'stopcock' }, set: { open: true } }, /a person has to/);
  refused({ target: { kind: 'boiler' }, set: { on: true } }, /nothing fitted/);
  refused({ set: { on: true } }, /which devices/);
  refused({ target: { kind: 'lamp' }, set: { constructor: 1 } }, /cannot set/);
  refused({ target: { kind: 'lamp' }, set: { on: true } }, /written in a way/, [{ type: 'state', target: { kind: 'lamp' }, key: 'on', op: 'equals', value: true }]);
  refused({ target: { kind: 'lamp' }, set: { on: true } }, /written in a way/, [{ type: 'time', at: '25:00' }]);
  assert.match(house.checkRule({ when: [], then: [] }).join(' '), /never starts.*does nothing/);
});

test('a rule reads as a sentence and knows when it runs next', () => {
  const rule = { id: 'r', name: 'x', enabled: true, when: [{ type: 'time', at: '07:00', days: [1, 2, 3, 4, 5] }], if: [{ type: 'home' }], then: [{ target: { kind: 'lamp' }, set: { on: true, level: 40 } }] };
  const { house, at } = make([rule]);
  assert.equal(sayRule(rule, house), 'At 07:00 on weekdays, if someone is in, turn on the lamp at 40%.');
  const next = nextRun(rule, at(), house.place); assert.equal(local(next).minutes, 420); assert.equal(dateKey(next), '2026-06-11');
});

test('a rule is said as somebody would say it, and why it ran as something that happened', () => {
  const { house } = make(); const then = [{ target: { kind: 'lamp' }, set: { on: false } }]; const on = (...when) => sayRule({ when, then }, house); const state = (target, key, value, more) => ({ type: 'state', target, key, value, ...more });
  assert.equal(on({ type: 'sun', event: 'sunset', offset: 15 }, { type: 'time', at: '23:00', days: [0, 6] }), '15 minutes after sunset or at 23:00 at weekends, turn off the lamp.');
  assert.equal(on(state({ kind: 'lamp' }, 'on', true, { forMinutes: 60 })), 'When the lamp has been on for 1 hour, turn off the lamp.');
  assert.equal(on(state({ kind: 'leak' }, 'alert', true)), 'When the leak sensor finds water, turn off the lamp.');
  assert.equal(on(state({ kind: 'motion' }, 'humidity', 68, { op: 'above', forMinutes: 2 })), 'When a room is more than 68% humid for 2 minutes, turn off the lamp.');
  assert.equal(on(state({ kind: 'washer' }, 'phase', 'idle')), 'When a washing machine finishes, turn off the lamp.');
  assert.equal(sayRule({ when: [state({ kind: 'extractor' }, 'on', true, { forMinutes: 25 })], then: [{ target: { kind: 'extractor', room: 'same' }, set: { on: false } }] }, house), 'When an extractor has been on for 25 minutes, turn it off.');
  assert.equal(sayRule({ when: [{ type: 'home', event: 'last_leaves' }], if: [{ type: 'days', days: [1, 5] }], then: [...then, { target: { kind: 'lock' }, set: { locked: true } }, { type: 'tell', text: 'Locked.' }] }, house), 'When the last person leaves, if it is a Monday or Friday, turn off the lamp, lock the door and tell everyone "Locked."');
});

test('days are local: a clock change does not lose or repeat one', () => {
  const spring = Date.UTC(2026, 2, 29, 12); const autumn = Date.UTC(2026, 9, 25, 12);
  assert.equal((startOfDay(spring + DAY) - startOfDay(spring)) / HOUR, 23);
  assert.equal((startOfDay(autumn + DAY) - startOfDay(autumn)) / HOUR, 25);
  assert.equal(addDays('2026-03-28', 2), '2026-03-30'); assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  for (const k of ['2026-03-29', '2026-10-25', '2026-07-01']) for (const m of [0, 480, 1435]) assert.equal(local(atClock(k, m)).minutes, m, `${k} ${m}`);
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

// --- Found by the review of 25 December 2026, each reproduced first ---

test('nothing a rule may do lets anyone in, starts heat, or moves a gate', () => {
  for (const [kind, set] of [['lock', { locked: false }], ['alarm', { armed: 'off' }], ['stopcock', { open: true }], ['gate', { position: 0 }], ['garage', { position: 100 }], ['oven', { on: true }], ['heater', { on: true }], ['kettle', { on: true }], ['washer', { phase: 'running' }], ['camera', { recording: false }], ['router', {}], ['boiler', { on: true }]]) assert.equal(ruleMay(kind, set), false, `${kind} ${JSON.stringify(set)}`);
  assert.equal(ruleMay('stopcock', { open: false }), true); assert.equal(ruleMay('lamp', { on: true }), true);
});
test('nothing is smuggled in beside a setting a rule may use', () => { for (const [kind, set] of [['oven', { on: false, phase: 'running' }], ['washer', { phase: 'idle', on: true }], ['lock', { locked: true, code: 'x' }], ['kettle', { on: false, phase: 'running' }]]) assert.equal(ruleMay(kind, set), false, `${kind} ${JSON.stringify(set)}`); assert.equal(ruleMay('oven', { on: false }), true); });
test('a rule may set the alarm further and never ease it', () => {
  const state = (armed) => ({ armed }); assert.equal(ruleMay('alarm', { armed: 'home' }, state('away')), false, 'out to in turns off the sensors indoors'); assert.equal(ruleMay('alarm', { armed: 'home' }, state(null)), false, 'nor when nobody knows how it is set');
  for (const [to, from] of [['home', 'off'], ['away', 'off'], ['away', 'home'], ['away', null]]) assert.equal(ruleMay('alarm', { armed: to }, state(from)), true, `${from} to ${to}`); assert.equal(ruleMay('alarm', { armed: 'home' }), true, 'a rule that says so can still be written');
});

test('a long press only ever reaches things that do not matter', () => {
  for (const k of ['lock', 'gate', 'garage', 'alarm', 'stopcock', 'oven', 'camera', 'router', 'charger']) assert.equal(holdable(k), false, k);
  for (const k of ['lamp', 'blind', 'fan', 'speaker', 'radiator']) assert.equal(holdable(k), true, k);
});

test('a refused tap can be tried again with the same key', () => {
  const { house } = make();
  assert.equal(house.command('lock', { locked: false }, { by: 'person', key: 'a' }).ok, false);
  const again = house.command('lock', { locked: false }, { by: 'person', key: 'a', confirmed: true });
  assert.equal(again.repeated, undefined); assert.equal(house.state('lock').locked, false);
});

test('accepted is not applied: a silent device is reported as no answer', async () => {
  const { house, set, at } = make([], { bare: true }); let answer;
  house.use('simulated', { apply: () => new Promise((r) => { answer = r; }) });
  const r = house.command('lamp', { on: true }, { by: 'person', who: 'Pat' });
  assert.equal(r.stage, 'accepted'); assert.equal(house.state('lamp').on, false);
  set(at() + 6000); house.expire();
  assert.equal(house.commands.at(-1).stage, 'failed'); assert.match(house.events.at(-1).text, /no answer/);
  answer({ on: true }); await null; await null; assert.equal(house.state('lamp').on, true, 'a late answer is still the truth');
});

test('an adapter that throws or rejects is recorded and hurts nothing else', async () => {
  const { house } = make([], { bare: true });
  house.use('simulated', { apply: (d) => { if (d.id === 'lamp') throw new Error('unplugged'); return Promise.reject(new Error('refused')); } });
  assert.equal(house.command('lamp', { on: true }, { by: 'person' }).reason, 'unplugged');
  house.command('rad', { target: 20 }, { by: 'person' }); await null; await null; await null;
  assert.deepEqual(house.commands.map((c) => c.stage), ['failed', 'failed']);
});

test('each source has its own adapter; an unknown one is out of reach', () => {
  const { house } = make(); const calls = [];
  house.addDevice(dev('real', 'lamp', 'den', { source: 'mqtt' }));
  assert.match(house.command('real', { on: true }, { by: 'person' }).reason, /cannot be reached/);
  house.use('mqtt', { apply: (d, s) => { calls.push(d.id); return s; } });
  house.command('real', { on: true }, { by: 'person' }); house.command('lamp', { on: true }, { by: 'person' });
  assert.deepEqual(calls, ['real']); assert.equal(house.find({ kind: 'lamp' }).length, 2);
});

test('a device never heard from claims nothing', () => {
  const { house } = make(); house.addDevice(dev('new', 'lock'));
  assert.equal(describe(house.device('new'), house.state('new')), 'Not known');
});

test('a leak already leaking when the house starts still shuts the water', () => {
  const rule = { id: 'l', name: 'Leak', critical: true, enabled: true, when: [{ type: 'state', target: { kind: 'leak' }, key: 'alert', value: true }], then: [{ target: { kind: 'stopcock' }, set: { open: false } }, { type: 'tell', level: 'alarm', text: 'The water is off.' }] };
  const { house, go } = make([rule]); house.report('leak', { alert: true }); go(MIN);
  assert.equal(house.state('tap').open, false); assert.equal(house.events.at(-1).text, 'The water is off.');
});

test('a second leak counts while the first is still wet', () => {
  const rule = { id: 'l', name: 'Leak', enabled: true, when: [{ type: 'state', target: { kind: 'leak' }, key: 'alert', value: true }], then: [{ type: 'tell', text: 'x' }] };
  const { house, go } = make([rule]); house.addDevice(dev('leak2', 'leak')); go(MIN);
  house.report('leak', { alert: true }); go(MIN); assert.equal(rule.runs, 1); house.report('leak2', { alert: true }); go(MIN); assert.equal(rule.runs, 2);
});

test('a failed step stops the sequence and says so', () => {
  const rule = { id: 'l', name: 'Leak', critical: true, enabled: true, when: [{ type: 'state', target: { kind: 'leak' }, key: 'alert', value: true }], then: [{ target: { kind: 'stopcock' }, set: { open: false } }, { type: 'tell', text: 'The water is off.' }] };
  const { house, go } = make([rule], { bare: true }); house.use('simulated', { apply: () => { throw new Error('jammed'); } });
  house.report('leak', { alert: true }); go(MIN);
  assert.ok(!house.events.some((e) => e.text === 'The water is off.')); assert.equal(house.events.at(-1).level, 'alarm'); assert.match(house.events.at(-1).text, /could not shut off the water/);
});

test('one broken rule is switched off and the rest carry on', () => {
  const bad = { id: 'b', name: 'Bad', enabled: true, when: [{ type: 'state', target: { kind: 'lamp' }, key: 'on', op: 'equals', value: true }], then: [] };
  const good = { id: 'g', name: 'Good', enabled: true, when: [{ type: 'time', at: '13:01' }], then: [{ target: { kind: 'lamp' }, set: { on: true } }] };
  const { house, go } = make([bad, good]); go(2 * MIN); assert.equal(bad.enabled, false); assert.equal(house.state('lamp').on, true);
});

test('midnight is not a hole, and a long sleep does not replay the morning', () => {
  const late = { id: 'n', name: 'Late', enabled: true, when: [{ type: 'time', at: '23:58' }], then: [{ type: 'tell', text: 'late' }] };
  const { go } = make([late]); go(10 * HOUR + 55 * MIN); assert.equal(late.runs, undefined); go(10 * MIN); assert.equal(late.runs, 1);
  const am = { id: 'm', name: 'Morning', enabled: true, when: [{ type: 'time', at: '14:00' }], then: [{ type: 'tell', text: 'x' }] };
  make([am]).go(6 * HOUR); assert.equal(am.runs, undefined);
});

test('an action with no target does nothing at all', () => {
  const { house } = make(); assert.equal(house.act({ set: { on: true } }, { by: 'rule' }), false); assert.equal(house.state('lamp').on, false);
  assert.equal(house.act({ target: { kind: 'lock' }, set: { locked: false } }), false); assert.equal(house.state('lock').locked, true);
});

test('a change says who or what caused it', () => {
  const { house } = make(); house.command('lamp', { on: true }, { by: 'person', who: 'Pat' });
  const e = house.events.findLast((x) => x.type === 'change'); assert.equal(e.who, 'Pat'); assert.equal(e.by, 'person');
});

// --- What nobody has said yet ---------------------------------------
test('every reading starts not known, and is never put as off, shut, locked or 0', () => {
  for (const kind of Object.keys(KINDS)) {
    const s = initialState(kind); for (const [k, v] of Object.entries(s)) assert.ok(v === null || v === '', `${kind} starts with ${k} as ${v}`);
    assert.equal(activity({ kind }, s), null, kind); assert.equal(describe({ kind }, s), 'Not known', kind);
    assert.equal(describe({ kind }, { ...s, heard: 1 }), 'Not known', `${kind}, which answers and has said nothing`); assert.equal(describe({ kind }, { ...s, heard: 1, online: false }), 'Not answering', kind);
  }
});

test('a lock that has said nothing is not locked, and still takes a person and a hold', () => {
  const { house } = make([], { silent: true }); const lock = house.device('lock'); const s = () => house.state('lock');
  assert.equal(s().locked, null); assert.doesNotMatch(describe(lock, s()), /lock/i); assert.deepEqual(primaryAction(lock, s()).settings, { locked: true }, 'what is offered is the safe way'); assert.equal(holdable('lock'), false);
  assert.match(house.command('lock', { locked: false }, { by: 'person' }).reason, /Hold/); for (const by of ['rule', 'scene', undefined]) assert.match(house.command('lock', { locked: false }, { by, confirmed: true }).reason, /a person/);
  assert.equal(house.scene('dark').ok, false); assert.equal(s().locked, null, 'a refusal teaches it nothing');
  assert.equal(house.command('lock', { locked: false }, { by: 'person', confirmed: true }).ok, true); assert.equal(s().locked, false);
});

test('a value nobody knows meets no condition, and sets nothing off', () => {
  const say = { type: 'tell', level: 'alarm', text: 'x' }; const on = (key, op, value, kind = 'leak') => ({ type: 'state', target: { kind }, key, op, value });
  const rules = [on('alert', 'is', true), on('alert', 'not', false), on('locked', 'not', true, 'lock'), on('target', 'below', 30, 'radiator')].map((w, i) => ({ id: `r${i}`, name: 'x', enabled: true, critical: true, when: [w], then: [say] }));
  const timed = [on('locked', 'not', true, 'lock'), on('target', 'below', 30, 'radiator')].map((c, i) => ({ id: `t${i}`, name: 'x', enabled: true, when: [{ type: 'time', at: '13:01' }], if: [c], then: [say] }));
  const { house, go } = make([...rules, ...timed], { silent: true }); go(MIN); go(2 * MIN); assert.deepEqual(house.rules.map((r) => r.runs), Array(6).fill(undefined)); assert.ok(timed.every((r) => r.lastSkip)); assert.deepEqual(house.events, []);
});

test('hearing how something is for the first time is not a change', () => {
  const rule = (id, kind, key) => ({ id, name: id, enabled: true, when: [{ type: 'state', target: { kind }, key, value: true }], then: [{ type: 'tell', text: id }] }); const lamp = rule('lamp-on', 'lamp', 'on'); const leak = rule('leak-seen', 'leak', 'alert');
  const { house, go } = make([lamp, leak], { silent: true }); go(MIN); house.report('lamp', { on: true }); go(MIN);
  assert.equal(lamp.runs, undefined); assert.deepEqual(house.events.map((e) => [e.type, e.device, e.active]), [['first', 'lamp', true]]);
  house.report('lamp', { on: false }); go(MIN); house.report('lamp', { on: true }); go(MIN); assert.equal(lamp.runs, 1);
  house.report('leak', { alert: true }); go(MIN); assert.equal(leak.runs, 1, 'but an alarm whose first word is an alert is news');
});

test('a rule run by hand is written on the rule, whatever its conditions or its rest say', () => {
  const rule = { id: 'r', name: 'x', enabled: true, restMinutes: 600, when: [{ type: 'time', at: '05:00' }], if: [{ type: 'home', nobody: true }], then: [{ target: { kind: 'lamp' }, set: { on: true } }] };
  const { house, at, set } = make([rule]); house.engine.run(rule, at()); assert.deepEqual([rule.lastRun, rule.runs, rule.lastBecause], [at(), 1, 'you ran it']); assert.equal(house.state('lamp').on, true); set(at() + MIN); house.engine.run(rule, at()); assert.deepEqual([rule.lastRun, rule.runs], [at(), 2]);
});

test('nobody is home only when each of them is known to be out', () => {
  const left = { id: 'l', name: 'x', enabled: true, when: [{ type: 'home', event: 'last_leaves' }], then: [{ type: 'tell', text: 'x' }] }; const { house, go, people } = make([left]); const two = (a, b) => people([{ id: 'a', name: 'Alex', home: a }, { id: 's', name: 'Sam', home: b }]);
  two(true, null); go(MIN); two(false, null); go(MIN); assert.equal(left.runs, undefined, 'Sam might be upstairs'); assert.equal(house.engine && left.lastSkip, undefined);
  two(false, true); go(MIN); two(false, false); go(MIN); assert.equal(left.runs, 1);
});

test('a room is as warm as whichever of its own things says so', () => {
  const { house } = make([], { silent: true }); assert.equal(house.roomClimate('hall'), null, 'nothing there to say'); assert.deepEqual(house.roomClimate('den'), { temp: null, humidity: null, heard: null });
  house.addDevice(dev('sensor', 'motion')); house.report('rad', { temp: 19 }); house.report('sensor', { humidity: 48 }); assert.deepEqual([house.roomClimate('den').temp, house.roomClimate('den').humidity], [19, 48]);
  house.report('sensor', { temp: 20 }); assert.equal(house.roomClimate('den').temp, 20); house.report('sensor', { online: false }); assert.deepEqual([house.roomClimate('den').temp, house.roomClimate('den').humidity], [19, null], 'what a silent one last said is not what the room is now');
});

test('what was not measured leaves a gap, and what happened is kept only so long', () => {
  const h = createHistory(); const t = Date.UTC(2026, 5, 10, 12); h.add('w', t, null); h.addDaily('kwh', t, null); h.addDaily('kwh', t, NaN); h.setDaily('gas', dateKey(t), undefined); assert.deepEqual([h.keys(), h.dailyKeys()], [[], []]);
  const { house } = make(); for (let i = 0; i < KEPT + 50; i++) house.emit({ type: 'notice', text: i }); assert.equal(house.events.length, KEPT); assert.equal(house.events.at(-1).text, KEPT + 49);
});
