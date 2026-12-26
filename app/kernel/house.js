// house.js - the running house: devices, their state, and the one door
// every command goes through.
//
// Runs unchanged in the browser (simulated) and in the hub (real). It
// has no DOM, no fetch and no clock of its own: the runtime tells it
// what time it is, and an adapter per source carries commands out.
//
//   command -> check -> adapter -> the device reports -> event -> rules
//
// Two promises. A command is ACCEPTED when the adapter takes it and
// APPLIED only when the device says so: a tap that nothing answered is
// shown as unanswered. And every command, refusals included, is kept
// with who or what asked, so "who turned this on, and why" has an
// answer.

import { KINDS, initialState, checkSettings, activity, known, ruleMay } from './capabilities.js';
import { createHistory } from './history.js';
import { createRules, matches, checkRule } from './rules.js';
import { PLACE } from './time.js';

// A little over a week of an ordinary house, so a week can be looked back on.
// A page that mirrors the hub keeps as many.
export const KEPT = 1600;
const COMMAND_LIFE = 30_000;
const ANSWER_WITHIN = 5_000;

/** `now` is asked every time and has no default: whoever makes the house
 *  says what time it is. */
export function createHouse({ now, rooms = [], devices = [], rules = [], scenes = [], people = () => [], place = PLACE, onError = () => {} }) {
  const states = new Map();
  const byId = new Map();
  const listeners = new Set();
  const events = [];
  const commands = [];
  const seen = new Set();
  const waiting = new Map();
  const adapters = new Map();
  const history = createHistory();
  let seq = 0;

  const house = {
    rooms, devices, rules, scenes, place, people, now, history, events, commands,
    device: (id) => byId.get(id),
    state: (id) => states.get(id),
    /** The room's own { temp, humidity, heard }: its sensor's, or its
     *  radiator's for whatever the sensor does not say. Each may be null;
     *  the whole is, when neither is fitted there. */
    roomClimate(room) {
      const all = ['motion', 'radiator'].flatMap((kind) => devices.filter((d) => d.room === room && d.kind === kind && d.status === 'in_use')).map((d) => states.get(d.id));
      const said = (key) => all.find((s) => s.online !== false && known(s[key])); const from = [said('temp'), said('humidity')]; const heard = from.filter(Boolean).map((s) => s.heard);
      return all.length ? { temp: from[0]?.temp ?? null, humidity: from[1]?.humidity ?? null, heard: heard.length ? Math.min(...heard) : null } : null;
    },
    find: (target) => devices.filter((d) => matches(d, target)),
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** Real and simulated devices live side by side, each behind its own
     *  adapter, chosen by the device's `source`. */
    use(source, adapter) { adapters.set(source, adapter); },
  };

  const publish = (msg) => { for (const fn of listeners) { try { fn(msg); } catch (e) { onError(e); } } };
  const keep = (list, x) => { list.push(x); if (list.length > KEPT) list.splice(0, list.length - KEPT); };

  house.emit = (event) => {
    const e = { id: ++seq, at: now(), ...event };
    keep(events, e); publish({ topic: 'event', event: e });
    return e;
  };

  /** What a device says about itself. Adapters only. */
  house.report = (id, patch, { quiet = false, cause = null } = {}) => {
    const device = byId.get(id); const old = states.get(id);
    if (!device || !old) return;
    const pending = waiting.get(id);
    const answered = pending && Object.keys(pending.settings).every((k) => (patch[k] ?? old[k]) === pending.settings[k]);
    if (answered) { waiting.delete(id); pending.stage = 'applied'; publish({ topic: 'command', command: pending }); }
    let changed = old.heard === null;
    for (const k in patch) if (old[k] !== patch[k]) { changed = true; break; }
    if (!changed) return;
    const next = { ...old, ...patch, heard: now() };
    states.set(id, next);
    // Finding out what it was all along is not a change, unless it is the
    // answer to something that was asked. It is written down as `first`,
    // so nothing is said to have been on since before anybody knew.
    const was = activity(device, old); const is = activity(device, next);
    if (!quiet && was !== is && is !== null && (was !== null || answered)) house.emit({ type: 'change', device: id, active: is, by: (answered ? pending : cause)?.by ?? null, who: (answered ? pending : cause)?.who ?? null, rule: (answered ? pending : cause)?.rule ?? null });
    else if (!quiet && was === null && is !== null) house.emit({ type: 'first', device: id, active: is });
    publish({ topic: 'state', id, state: next, old });
  };

  /**
   * Ask a device to do something.
   *
   * `by` is person, rule or scene and has no default that grants
   * anything: a caller that does not say is refused what matters.
   * `confirmed` means a deliberate hold in front of this device.
   */
  house.command = (id, settings, { by = 'unknown', who = null, rule = null, confirmed = false, key = null, sentAt = null } = {}) => {
    const t = now(); const device = byId.get(id);
    const record = { id: `c${++seq}`, at: t, device: id, settings, by, who, rule, stage: 'refused', reason: null };
    const refuse = (reason) => { record.reason = reason; keep(commands, record); publish({ topic: 'command', command: record }); return { ok: false, reason, id: record.id }; };

    if (!device) return refuse('There is no such device.');
    if (key && seen.has(key)) return { ok: true, repeated: true };
    if (sentAt !== null && Math.abs(t - sentAt) > COMMAND_LIFE) return refuse('Too late, so not done. Try again.');
    if (device.status !== 'in_use') return refuse(`${device.name} is not fitted yet.`);
    const { cls } = KINDS[device.kind];
    if (cls === 'safety') return refuse(`${device.name} can be read here, never switched.`);
    const checked = checkSettings(device.kind, settings);
    if (checked.error) return refuse(checked.error);
    if (by === 'person') { if (cls === 'security' && !confirmed) return refuse('Hold to confirm.'); } else if (!ruleMay(device.kind, checked.settings, states.get(id))) return refuse(`${device.name}: a person has to do that.`);
    const adapter = adapters.get(device.source ?? 'simulated');
    if (!adapter) return refuse(`${device.name} cannot be reached.`);

    // Spent only now: a refused tap can be retried with the same key.
    if (key) { seen.add(key); if (seen.size > 500) seen.delete(seen.values().next().value); }
    record.stage = 'accepted'; keep(commands, record);
    // On and off settle a new instruction for the same device replaces
    // one still waiting for its answer.
    waiting.set(id, record);
    const failed = (e) => { if (record.stage === 'applied') return; record.stage = 'failed'; record.reason = e?.message || 'No answer.'; if (waiting.get(id) === record) waiting.delete(id); publish({ topic: 'command', command: record }); house.emit({ type: 'notice', level: cls === 'security' ? 'warn' : 'info', device: id, text: `${device.name}: ${record.reason}` }); };
    try {
      const out = adapter.apply(device, checked.settings, states.get(id), record);
      if (out && typeof out.then === 'function') out.then((patch) => { if (patch) house.report(id, patch); }, failed);
      else if (out) house.report(id, out);
      // An adapter may adjust what it was asked (a dimmer that rounds).
      // Its own report, not the wish, is what counts as the answer.
      if (out && typeof out.then !== 'function' && waiting.get(id) === record) { waiting.delete(id); record.stage = 'applied'; }
    } catch (e) { failed(e); return { ok: false, reason: record.reason, id: record.id }; }
    publish({ topic: 'command', command: record });
    return { ok: true, id: record.id, stage: record.stage };
  };

  /** Commands nothing answered. The runtime calls this as time moves. */
  house.expire = () => {
    const t = now();
    for (const [id, c] of waiting) if (t - c.at > ANSWER_WITHIN) { waiting.delete(id); c.stage = 'failed'; c.reason = 'No answer.'; publish({ topic: 'command', command: c }); house.emit({ type: 'notice', level: 'warn', device: id, text: `${byId.get(id).name}: no answer` }); }
  };

  /** Carry out one step of a rule or a scene. Returns false when any
   *  device refused or failed, so a sequence can stop and say so. */
  house.act = (action, origin = {}, t = now()) => {
    if (action.type === 'tell') { house.emit({ type: 'notice', level: action.level ?? 'info', text: action.text, at: t, rule: origin.rule }); return true; }
    if (action.type === 'scene') return house.scene(action.scene, origin).ok;
    if (!action.target || !Object.keys(action.target).length) return false;
    let ok = true;
    for (const d of devices) {
      if (d.status !== 'in_use' || !matches(d, action.target)) continue;
      const s = states.get(d.id);
      if (Object.entries(action.set ?? {}).every(([k, v]) => s?.[k] === v)) continue;
      ok = house.command(d.id, action.set, { by: origin.by === 'rule' ? 'rule' : 'scene', who: origin.who ?? null, rule: origin.rule ?? null }).ok && ok;
    }
    return ok;
  };

  house.scene = (id, origin = {}) => {
    const scene = scenes.find((s) => s.id === id);
    if (!scene) return { ok: false, reason: 'There is no such scene.' };
    house.emit({ type: 'scene', scene: id, who: origin.who ?? null, rule: origin.rule ?? null, text: scene.name });
    let ok = true;
    for (const step of scene.then) ok = house.act(step, origin) && ok;
    return { ok };
  };

  const enrol = (d) => { byId.set(d.id, d); states.set(d.id, { heard: null, ...initialState(d.kind), ...(d.state ?? {}) }); };
  house.addDevice = (d) => { if (byId.has(d.id)) return; devices.push(d); enrol(d); };
  devices.forEach(enrol);
  house.engine = createRules(house, onError);
  house.checkRule = (rule) => checkRule(rule, house);
  return house;
}
