// house.js - the running house: devices, their state, and the one door
// every command goes through.
//
// Runs unchanged in the browser (simulated) and in the hub (real). It
// has no DOM, no fetch and no clock of its own: the runtime tells it
// what time it is, and an adapter carries commands out.
//
//   command -> check -> adapter -> state -> event -> rules -> audit
//
// Nothing else may write a device's state. That is what makes "who
// turned this on, and why" answerable.

import { KINDS, initialState, checkSettings, isActive } from './capabilities.js';
import { createHistory } from './history.js';
import { createRules, matches, checkRule } from './rules.js';
import { PLACE } from './time.js';

const EVENTS_KEPT = 400;
const COMMAND_LIFE = 30_000;

export function createHouse({ rooms = [], devices = [], rules = [], scenes = [], people = () => [], place = PLACE, now = () => Date.now() }) {
  const states = new Map();
  const byId = new Map();
  const listeners = new Set();
  const events = [];
  const commands = [];
  const seen = new Set();
  const history = createHistory();
  let adapter = { apply: (device, settings, state) => ({ ...state, ...settings }) };
  let seq = 0;

  const house = {
    rooms, devices, rules, scenes, place, people, now, history, events, commands,
    device: (id) => byId.get(id),
    state: (id) => states.get(id),
    /** The room's own reading: the first sensor in it that has one. */
    roomClimate(room) {
      const d = devices.find((x) => x.room === room && x.kind === 'motion') ?? devices.find((x) => x.room === room && x.kind === 'radiator');
      return d ? states.get(d.id) : null;
    },
    find: (target) => devices.filter((d) => matches(d, target)),
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    use(next) { adapter = next; },
  };

  const publish = (msg) => { for (const fn of listeners) fn(msg); };

  house.emit = (event) => {
    const e = { id: ++seq, at: now(), ...event };
    events.push(e);
    if (events.length > EVENTS_KEPT) events.splice(0, events.length - EVENTS_KEPT);
    publish({ topic: 'event', event: e });
    return e;
  };

  /** Write a device's state. Adapters and the simulator only. */
  house.report = (id, patch, { quiet = false } = {}) => {
    const device = byId.get(id); const old = states.get(id);
    if (!device || !old) return;
    let changed = false;
    for (const k in patch) if (old[k] !== patch[k]) { changed = true; break; }
    if (!changed) return;
    const next = { ...old, ...patch };
    states.set(id, next);
    if (!quiet && isActive(device, old) !== isActive(device, next)) house.emit({ type: 'change', device: id, active: isActive(device, next) });
    publish({ topic: 'state', id, state: next, old });
  };

  /**
   * Ask a device to do something.
   * `by`: person, rule, scene or arrival; `confirmed`: a deliberate hold.
   * Returns { ok } or { ok: false, reason } - always recorded either way.
   */
  house.command = (id, settings, { by = 'person', who = null, rule = null, confirmed = false, key = null, sentAt = null } = {}) => {
    const t = now(); const device = byId.get(id);
    const record = { id: `c${++seq}`, at: t, device: id, settings, by, who, rule };
    const finish = (ok, reason) => {
      Object.assign(record, { ok, reason });
      commands.push(record);
      if (commands.length > EVENTS_KEPT) commands.shift();
      publish({ topic: 'command', command: record });
      return { ok, reason, id: record.id };
    };
    if (!device) return finish(false, 'There is no such device.');
    // The same tap delivered twice, or a tap that arrives late after a
    // lost connection, must not act twice or act by surprise.
    if (key) { if (seen.has(key)) return { ok: true, repeated: true }; seen.add(key); if (seen.size > 500) seen.delete(seen.values().next().value); }
    if (sentAt && t - sentAt > COMMAND_LIFE) return finish(false, 'That took too long to arrive, so it was not done.');
    if (device.status !== 'in_use') return finish(false, `${device.name} is not fitted yet.`);
    const { cls } = KINDS[device.kind];
    if (cls === 'safety') return finish(false, `${device.name} can be read here, never switched.`);
    const checked = checkSettings(device.kind, settings);
    if (checked.error) return finish(false, checked.error);
    if (cls === 'security') {
      const opens = checked.settings.locked === false || checked.settings.armed === 'off' || checked.settings.position > 0 || checked.settings.recording === false;
      if (opens && by !== 'person') return finish(false, 'Only a person can open, unlock or disarm.');
      if (!confirmed && by === 'person') return finish(false, 'Hold to confirm.');
    }
    const next = adapter.apply(device, checked.settings, states.get(id), { by, who, rule });
    if (next instanceof Error) return finish(false, next.message);
    if (next) house.report(id, next);
    return finish(true);
  };

  /** Carry out one step of a rule or a scene. */
  house.act = (action, origin = {}, t = now()) => {
    if (action.type === 'tell') return house.emit({ type: 'notice', level: action.level ?? 'info', text: action.text, at: t, rule: origin.rule });
    if (action.type === 'scene') return house.scene(action.scene, origin);
    for (const d of devices) {
      if (d.status === 'in_use' && matches(d, action.target ?? {})) {
        const now_ = states.get(d.id);
        const same = Object.entries(action.set ?? {}).every(([k, v]) => now_?.[k] === v);
        if (!same) house.command(d.id, action.set, { ...origin, confirmed: true });
      }
    }
    return null;
  };

  house.scene = (id, origin = { by: 'person' }) => {
    const scene = scenes.find((s) => s.id === id);
    if (!scene) return { ok: false, reason: 'There is no such scene.' };
    house.emit({ type: 'scene', scene: id, text: `${scene.name} set` });
    for (const step of scene.then) house.act(step, { ...origin, by: origin.by === 'rule' ? 'rule' : 'scene' });
    return { ok: true };
  };

  house.addDevice = (device) => {
    byId.set(device.id, device);
    states.set(device.id, { ...initialState(device.kind), ...(device.state ?? {}) });
  };
  for (const d of devices) house.addDevice(d);
  house.engine = createRules(house);
  house.checkRule = (rule) => checkRule(rule, house);
  return house;
}
