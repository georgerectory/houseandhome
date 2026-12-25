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
import { KINDS } from './capabilities.js';

const OPS = {
  is: (a, b) => a === b, not: (a, b) => a !== b,
  above: (a, b) => a > b, below: (a, b) => a < b,
};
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
    case 'home': return cond.nobody ? !house.people().some((p) => p.home) : house.people().some((p) => p.home && (!cond.person || p.id === cond.person));
    case 'state': return house.devices.filter((d) => d.status === 'in_use' && matches(d, cond.target))
      .some((d) => OPS[cond.op ?? 'is'](house.state(d.id)?.[cond.key], cond.value));
    default: return false;
  }
}

/** The engine: call `tick` as time moves and `onState` as devices change. */
export function createRules(house) {
  const heldSince = new Map();
  const wasTrue = new Map();

  function fire(rule, t, because) {
    const blocked = (rule.if ?? []).find((c) => !holds(c, house, t));
    rule.lastConsidered = t;
    if (blocked) { rule.lastSkip = { at: t, because, blocked: sayCondition(blocked, house) }; return; }
    if (rule.lastRun && t - rule.lastRun < (rule.restMinutes ?? 1) * MIN) return;
    rule.lastRun = t; rule.runs = (rule.runs ?? 0) + 1; rule.lastBecause = because;
    house.emit({ type: 'rule', rule: rule.id, text: `${rule.name}: ${because}`, at: t });
    for (const action of rule.then ?? []) house.act(action, { by: 'rule', rule: rule.id }, t);
  }

  function tick(from, to) {
    for (const rule of house.rules) {
      if (!rule.enabled) continue;
      for (const [i, w] of (rule.when ?? []).entries()) {
        if (w.type === 'time' || w.type === 'sun') {
          const at = momentOn(w, to, house.place);
          if (at > from && at <= to && onDays(w.days, local(at).dow)) fire(rule, to, w.type === 'time' ? `it was ${w.at}` : `${w.event} at ${clockLabel(local(at).minutes)}`);
        } else if (w.type === 'distance') {
          const near = house.people().find((p) => (!w.person || p.id === w.person) && !p.home && p.approaching && p.miles <= w.miles);
          edge(rule, i, !!near, to, () => `${near.name} was ${near.miles.toFixed(1)} miles away`);
        } else if (w.type === 'state') {
          const hit = house.devices.find((d) => d.status === 'in_use' && matches(d, w.target) && OPS[w.op ?? 'is'](house.state(d.id)?.[w.key], w.value));
          const key = `${rule.id}|${i}`;
          if (!hit) { heldSince.delete(key); edge(rule, i, false, to); continue; }
          if (!heldSince.has(key)) heldSince.set(key, to);
          if (to - heldSince.get(key) >= (w.forMinutes ?? 0) * MIN) edge(rule, i, true, to, () => `${hit.name} ${OP_WORDS[w.op ?? 'is']} ${sayValue(w)}`);
        } else if (w.type === 'home') {
          const any = house.people().some((p) => p.home);
          edge(rule, i, w.event === 'first_arrives' ? any : !any, to, () => (any ? 'the first person came home' : 'the last person left'));
        }
      }
    }
  }

  // A state rule fires when it BECOMES true, not for as long as it stays so.
  function edge(rule, i, now, t, because) {
    const key = `${rule.id}|${i}`; const before = wasTrue.get(key);
    wasTrue.set(key, now);
    if (now && before === false) fire(rule, t, because());
  }

  function event(name, t) {
    for (const rule of house.rules) {
      if (rule.enabled && rule.when?.some((w) => w.type === 'event' && w.name === name)) fire(rule, t, `${name} rang`);
    }
  }
  return { tick, event, run: (rule, t) => fire({ ...rule, if: [] }, t, 'you ran it') };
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

/** Everything wrong with a rule before it is saved; empty when sound. */
export function checkRule(rule, house) {
  const problems = [];
  if (!rule.when?.length) problems.push('It never starts: add a trigger.');
  if (!rule.then?.length) problems.push('It does nothing: add an action.');
  for (const a of rule.then ?? []) {
    if (a.type === 'scene') { if (!house.scenes.some((s) => s.id === a.scene)) problems.push('It uses a scene that does not exist.'); continue; }
    if (a.type === 'tell') continue;
    const hit = house.devices.filter((d) => d.status === 'in_use' && matches(d, a.target ?? {}));
    if (!hit.length) problems.push(`${sayTarget(a.target ?? {}, house)}: nothing fitted matches.`);
    // A rule may lock up. It may never let someone in: opening a door is
    // a person's decision, made with a hold.
    if (a.set?.locked === false || a.set?.armed === 'off' || (a.set?.position > 0 && hit.some((d) => ['gate', 'garage'].includes(d.kind)))) problems.push('A rule may not unlock, open a gate or disarm. A person does that.');
  }
  return problems;
}
