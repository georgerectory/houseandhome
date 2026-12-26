// rules.js - automations: when something happens, if it still applies,
// do these things.
//
// A rule is data, never code. That is what lets it be read aloud on the
// screen, checked before it is saved, explained when it fires, and run
// by the same engine in the browser and on the house's own hub.
//
//   when  any of: time, sun, state (held for a while), distance, event
//   if    all of: between, state, someone home, armed, day of week
//   then  in order: set devices, run a scene, tell someone
//
// `target` picks devices by { id }, or by { kind, room, level, layer }.

import { clockMinutes, clockLabel, local, sunTimes, sunPosition, MIN } from './time.js';
import { KINDS, checkSettings, ruleMay, known } from './capabilities.js';

const OPS = {
  is: (a, b) => a === b, not: (a, b) => a !== b,
  above: (a, b) => a > b, below: (a, b) => a < b,
};
/** Whether a device's own word meets a test. What it has not said meets
 *  none, "is not" and "below" included: nothing acts on a guess. */
const meets = (state, c) => state?.heard !== null && known(state?.[c.key]) && OPS[c.op ?? 'is'](state[c.key], c.value);
const OP_WORDS = { is: 'is', not: 'is not', above: 'goes above', below: 'drops below' };
/** What a reading is called in a sentence: "humidity goes above 68%". */
const KEY_WORDS = { temp: 'temperature', humidity: 'humidity', co2: 'carbon dioxide', pm25: 'dust', watts: 'power', battery: 'battery', lpm: 'flow', level: 'level' };
const PLURAL = { washer: 'washing machines', dishwasher: 'dishwashers' };
const plural = (kind) => PLURAL[kind] ?? `${KINDS[kind].label.toLowerCase().replace(/s$/, '')}s`;
/** One of the devices a target means: what a trigger waits for. */
export function sayAny(target, house) {
  if (target.id) return house.device(target.id)?.name ?? 'a device that is no longer here';
  const fitted = house.devices.filter((d) => d.status === 'in_use' && matches(d, target));
  if (fitted.length === 1) return `the ${KINDS[fitted[0].kind].label.toLowerCase()}`;
  const room = target.room ? house.rooms.find((r) => r.id === target.room)?.name.toLowerCase() : null;
  return `any ${target.kind ? KINDS[target.kind].label.toLowerCase() : 'device'}${room ? ` in the ${room}` : ''}`;
}
const sayTest = (w, house) => `${sayAny(w.target, house)}${KEY_WORDS[w.key] ? `'s ${KEY_WORDS[w.key]}` : ''} ${OP_WORDS[w.op ?? 'is']} ${sayValue(w)}`;
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function matches(device, target = {}) {
  return ['id', 'kind', 'room', 'level'].every((k) => target[k] === undefined || target[k] === device[k])
    && (target.layer === undefined || KINDS[device.kind].layer === target.layer)
    && (target.kinds === undefined || target.kinds.includes(device.kind));
}

/** Nobody is in only when each of them is known to be out: a phone never
 *  heard from might be upstairs with its owner. */
const allOut = (people) => people.length > 0 && people.every((p) => p.home === false);
const onDays = (days, dow) => !days?.length || days.includes(dow);

/** Does this condition hold now? */
export function holds(cond, house, t) {
  const now = local(t);
  switch (cond.type) {
    case 'between': {
      const a = clockMinutes(cond.from); const b = clockMinutes(cond.to);
      return a <= b ? now.minutes >= a && now.minutes < b : now.minutes >= a || now.minutes < b;
    }
    case 'days': return onDays(cond.days, now.dow);
    case 'dark': return sunPosition(t, house.place).altitude < (cond.below ?? 0);
    case 'home': return cond.nobody ? allOut(house.people()) : house.people().some((p) => p.home && (!cond.person || p.id === cond.person));
    case 'state': return house.devices.filter((d) => d.status === 'in_use' && matches(d, cond.target))
      .some((d) => meets(house.state(d.id), cond));
    default: return false;
  }
}

const LATE = 20 * MIN;

/** The engine: call `tick` as time moves. */
export function createRules(house, onError = () => {}) {
  const heldSince = new Map();   // rule | trigger | device -> since when
  const wasTrue = new Map();

  /** `asked` is a person pressing Run: neither its conditions nor its
   *  rest stand in the way, and it counts as a run like any other. */
  function fire(rule, t, because, scope = {}, asked = false) {
    const blocked = !asked && (rule.if ?? []).find((c) => !holds(c, house, t));
    if (blocked) { rule.lastSkip = { at: t, because, blocked: sayCondition(blocked, house) }; return; }
    if (!asked && rule.lastRun && t - rule.lastRun < (rule.restMinutes ?? 0) * MIN) return;
    rule.lastRun = t; rule.runs = (rule.runs ?? 0) + 1; rule.lastBecause = because;
    house.emit({ type: 'rule', rule: rule.id, text: rule.name, because, at: t });
    for (const action of rule.then ?? []) {
      // `room: 'same'` means the room of whatever set this off.
      const a = action.target?.room === 'same' ? { ...action, target: { ...action.target, room: scope.room } } : action;
      if (house.act(a, { by: 'rule', rule: rule.id }, t)) continue;
      // Never go on to say "the water is off" when it is not.
      rule.lastFailed = t;
      house.emit({ type: 'notice', level: rule.critical ? 'alarm' : 'warn', rule: rule.id, at: t, text: `${rule.name} did not finish: could not ${sayAction(a, house)}` });
      return;
    }
  }

  function tick(from, to) {
    // After a long gap, what was missed stays missed: nobody wants this
    // morning's heating at teatime.
    const since = Math.max(from, to - LATE);
    for (const rule of house.rules) {
      if (!rule.enabled) continue;
      try { rule.when.forEach((w, i) => trigger(rule, w, i, since, to)); } catch (e) { rule.enabled = false; rule.broken = e.message; onError(e); house.emit({ type: 'notice', level: 'warn', rule: rule.id, at: to, text: `${rule.name} was switched off: it cannot be read` }); }
    }
  }

  function trigger(rule, w, i, from, to) {
    const key = `${rule.id}|${i}`;
    if (w.type === 'time' || w.type === 'sun') {
      // Both days the stride touches, so 23:58 is not lost to midnight.
      for (const day of new Set([from, to])) { const at = momentOn(w, day, house.place); if (at > from && at <= to && onDays(w.days, local(at).dow)) { fire(rule, to, w.type === 'time' ? `it was ${w.at}` : w.event); break; } }
    } else if (w.type === 'distance') {
      const near = house.people().find((p) => (!w.person || p.id === w.person) && p.home === false && p.approaching && p.miles <= w.miles);
      edge(rule, key, !!near, to, () => `${near.name} was ${near.miles.toFixed(1)} miles away`);
    } else if (w.type === 'home') {
      const first = w.event === 'first_arrives'; const some = house.people().some((p) => p.home); const none = allOut(house.people());
      edge(rule, key, !some && !none ? null : first ? some : none, to, () => (first ? 'someone came home' : 'the last person left'));
    } else if (w.type === 'state') {
      // Each device is timed by itself: the back door does not inherit
      // the minutes the front door has been open.
      for (const d of house.devices) {
        if (d.status !== 'in_use' || !matches(d, w.target)) continue;
        const k = `${key}|${d.id}`; const s = house.state(d.id);
        // A smoke or leak alarm whose first word is an alert is news.
        if (s.heard === null || !known(s[w.key])) { heldSince.delete(k); edge(rule, k, KINDS[d.kind].cls === 'safety' ? false : null, to); continue; }
        const now = meets(s, w); if (!now) heldSince.delete(k); else if (!heldSince.has(k)) heldSince.set(k, to);
        edge(rule, k, now && to - heldSince.get(k) >= (w.forMinutes ?? 0) * MIN, to, () => `${d.name} ${OP_WORDS[w.op ?? 'is']} ${sayValue(w)}`, { room: d.room });
      }
    }
  }

  // Fires when it BECOMES true, not for as long as it stays so. A rule
  // marked critical also acts on what is already true when the house
  // starts: a leak does not wait to be noticed twice. `now` is null while
  // nobody knows, and what comes after that counts as starting afresh.
  function edge(rule, key, now, t, because, scope) {
    if (now === null) { wasTrue.delete(key); return; }
    const before = wasTrue.get(key); wasTrue.set(key, now);
    if (now && (before === false || (before === undefined && rule.critical))) fire(rule, t, because(), scope);
  }

  function event(name, t) { for (const rule of house.rules) if (rule.enabled && rule.when?.some((w) => w.type === 'event' && w.name === name)) fire(rule, t, `${name} rang`); }
  return { tick, event, run: (rule, t) => fire(rule, t, 'you ran it', {}, true) };
}

/** When a time or sun trigger falls on t's day. */
export function momentOn(w, t, place) {
  if (w.type === 'sun') return sunTimes(t, place)[w.event] + (w.offset ?? 0) * MIN;
  const now = local(t);
  return t + (clockMinutes(w.at) - now.minutes) * MIN;
}

/** When a rule will next run by the clock or the sun, or null when it
 *  waits for something that cannot be foreseen. */
export function nextRun(rule, t, place) {
  if (!rule.enabled) return null;
  let best = null;
  for (const w of rule.when ?? []) {
    if (w.type !== 'time' && w.type !== 'sun') continue;
    for (let d = 0; d < 8; d++) {
      const at = momentOn(w, t + d * 1440 * MIN, place);
      if (at > t && onDays(w.days, local(at).dow)) { if (best === null || at < best) best = at; break; }
    }
  }
  return best;
}

// --- Saying a rule in words ------------------------------------------

const sayDays = (days) => {
  if (!days?.length || days.length === 7) return '';
  const s = [...days].sort().join('');
  if (s === '12345') return ' on weekdays';
  if (s === '06') return ' at weekends';
  return ` on ${days.map((d) => DAY_NAMES[d]).join(', ')}`;
};
const sayValue = (w) => {
  const v = w.value;
  if (w.key === 'open') return v ? 'open' : 'closed';
  if (w.key === 'locked') return v ? 'locked' : 'unlocked';
  if (w.key === 'on') return v ? 'on' : 'off';
  if (w.key === 'motion') return v ? 'moving' : 'still';
  if (w.key === 'alert') return v ? 'alerting' : 'clear';
  if (w.key === 'phase') return String(v);
  const unit = { temp: '\u00b0', humidity: '%', co2: ' ppm', watts: ' W', battery: '%', lpm: ' L/min', pm25: ' \u00b5g/m\u00b3' }[w.key] ?? '';
  return `${v}${unit}`;
};

/** The devices a target means, in words. */
export function sayTarget(target, house) {
  if (target.id) return house.device(target.id)?.name ?? 'a device that is no longer here';
  if (target.room === 'same') { const { room: _, ...rest } = target; return `that room's ${plural(rest.kind)}`; }
  const room = target.room ? house.rooms.find((r) => r.id === target.room)?.name : null;
  const fitted = house.devices.filter((d) => d.status === 'in_use' && matches(d, target));
  if (target.kind && fitted.length === 1 && !room) return `the ${KINDS[target.kind].label.toLowerCase()}`;
  const what = target.kind ? plural(target.kind) : target.layer ? { light: 'lights', heat: 'heating', sound: 'speakers' }[target.layer] ?? target.layer : 'everything';
  return room ? `the ${room.toLowerCase()} ${what}` : `all ${what}`;
}

export function sayTrigger(w, house) {
  switch (w.type) {
    case 'time': return `At ${w.at}${sayDays(w.days)}`;
    case 'sun': return `${w.offset ? `${Math.abs(w.offset)} minutes ${w.offset < 0 ? 'before' : 'after'} ` : 'At '}${w.event}${sayDays(w.days)}`;
    case 'state': return `When ${sayTest(w, house)}${w.forMinutes ? ` for ${w.forMinutes} minutes` : ''}`;
    case 'distance': return `When ${house.people().find((p) => p.id === w.person)?.name ?? 'someone'} is ${w.miles === 1 ? 'a mile' : `${w.miles} miles`} away and heading home`;
    case 'home': return w.event === 'first_arrives' ? 'When the first person comes home' : 'When the last person leaves';
    case 'event': return `When ${w.name} rings`;
    default: return 'When something happens';
  }
}

export function sayCondition(c, house) {
  switch (c.type) {
    case 'between': return `it is between ${c.from} and ${c.to}`;
    case 'days': return `it is${sayDays(c.days)}`;
    case 'dark': return 'it is dark';
    case 'home': return c.nobody ? 'nobody is home' : 'someone is home';
    case 'state': return sayTest(c, house).replace('goes above', 'is above').replace('drops below', 'is below');
    default: return 'a condition holds';
  }
}

export function sayAction(a, house) {
  if (a.type === 'scene') return `set the ${house.scenes.find((s) => s.id === a.scene)?.name ?? a.scene} scene`;
  if (a.type === 'tell') return `tell everyone "${a.text}"`;
  const s = a.set ?? {}; const who = sayTarget(a.target, house);
  if (s.on === true) return `turn on ${who}${s.level !== undefined ? ` to ${s.level}%` : ''}`;
  if (s.on === false) return `turn off ${who}`;
  if (s.target !== undefined) return `set ${who} to ${s.target}\u00b0`;
  if (s.locked !== undefined) return `${s.locked ? 'lock' : 'unlock'} ${who}`;
  if (s.position !== undefined) return `${s.position === 0 ? 'close' : s.position === 100 ? 'open' : `set to ${s.position}%`} ${who}`;
  if (s.open !== undefined) return s.open ? `open ${who}` : `shut ${who}`;
  if (s.phase !== undefined) return `${s.phase === 'running' ? 'start' : 'stop'} ${who}`;
  if (s.playing !== undefined) return `${s.playing ? 'play' : 'pause'} ${who}`;
  if (s.armed !== undefined) return s.armed === 'off' ? 'disarm the alarm' : `arm the alarm (${s.armed})`;
  return `change ${who}`;
}

/** A whole rule as one sentence. */
export function sayRule(rule, house) {
  const when = rule.when.map((w) => sayTrigger(w, house)).join(', or ').replace(/, or (At|When)/g, (m, w) => `, or ${w.toLowerCase()}`);
  const only = rule.if?.length ? `, if ${rule.if.map((c) => sayCondition(c, house)).join(' and ')}` : '';
  return `${when}${only}: ${rule.then.map((a) => sayAction(a, house)).join(', then ')}.`;
}

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const SOUND = {
  time: (w) => CLOCK.test(w.at ?? ''), sun: (w) => ['sunrise', 'sunset'].includes(w.event), home: (w) => ['first_arrives', 'last_leaves'].includes(w.event) || w.event === undefined,
  distance: (w) => w.miles > 0, event: (w) => !!w.name, state: (w) => !!w.key && Object.hasOwn(OPS, w.op ?? 'is') && w.value !== undefined && Object.keys(w.target ?? {}).length > 0,
  between: (w) => CLOCK.test(w.from ?? '') && CLOCK.test(w.to ?? ''), days: (w) => Array.isArray(w.days), dark: () => true,
};

/** Everything wrong with a rule before it is saved; empty when sound. */
export function checkRule(rule, house) {
  const problems = [];
  if (!rule.when?.length) problems.push('It never starts: add a trigger.');
  if (!rule.then?.length) problems.push('It does nothing: add an action.');
  for (const w of [...(rule.when ?? []), ...(rule.if ?? [])]) {
    if (!Object.hasOwn(SOUND, w.type ?? '') || !SOUND[w.type](w)) { problems.push(`"${w.type}" is not written in a way this can run.`); continue; }
    if (w.type === 'state' && !house.devices.some((d) => matches(d, w.target))) problems.push(`${sayAny(w.target, house)}: nothing matches.`);
  }
  for (const a of rule.then ?? []) {
    if (a.type === 'scene') { if (!house.scenes.some((s) => s.id === a.scene)) problems.push('It uses a scene that does not exist.'); continue; }
    if (a.type === 'tell') continue;
    if (!a.target || !Object.keys(a.target).length) { problems.push('It does not say which devices.'); continue; }
    const { room, ...rest } = a.target; const target = room === 'same' ? rest : a.target;
    const hit = house.devices.filter((d) => d.status === 'in_use' && matches(d, target));
    if (!hit.length) { problems.push(`${sayTarget(target, house)}: nothing fitted matches.`); continue; }
    const bad = hit.map((d) => ({ d, c: checkSettings(d.kind, a.set) })).find((x) => x.c.error);
    if (bad) { problems.push(bad.c.error); continue; }
    if (hit.some((d) => !ruleMay(d.kind, a.set))) problems.push(`${sayTarget(target, house)}: a person has to do that.`);
  }
  return problems;
}
