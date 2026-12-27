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
      for (const day of new Set([from, to])) { const at = momentOn(w, day, house.place); if (at > from && at <= to && onDays(w.days, local(at).dow)) { fire(rule, to, `it was ${w.type === 'time' ? w.at : saySun(w)}`); break; } }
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
        edge(rule, k, now && to - heldSince.get(k) >= (w.forMinutes ?? 0) * MIN, to, () => sayWas(w, house, d), { room: d.room });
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
//
// As somebody would say it to the person beside them: "When a room is
// more than 68% humid for 2 minutes, turn on the extractor there."

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Things in a row, the last joined by "and". */
const list = (words, join = 'and') => (words.length < 2 ? words[0] ?? '' : `${words.slice(0, -1).join(', ')} ${join} ${words.at(-1)}`);
const which = (days) => { const s = [...new Set(days ?? [])].sort().join(''); return s === '' || s === '0123456' ? 'any' : s === '12345' ? 'weekdays' : s === '06' ? 'weekends' : 'some'; };
const sayDays = (days) => ({ any: '', weekdays: ' on weekdays', weekends: ' at weekends' }[which(days)] ?? ` on ${list([...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => `${DAY_NAMES[d]}s`))}`);
const saySun = (w) => (w.offset ? `${Math.abs(w.offset)} minutes ${w.offset < 0 ? 'before' : 'after'} ${w.event}` : w.event);
const long = (minutes) => (minutes % 60 === 0 && minutes >= 60 ? `${minutes / 60} ${minutes === 60 ? 'hour' : 'hours'}` : `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`);

/** A thing by its own name in the middle of a sentence: "the back door",
 *  but "Sam's lamp" and "TV" as they are written. */
const called = (name) => (/^\S+['\u2019]s?\s/.test(name) ? name : `the ${/^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name}`);
const an = (word) => `${/^[aeiou]/.test(word) ? 'an' : 'a'} ${word}`;
const PLURAL = { washer: 'washing machines', dishwasher: 'dishwashers', strip_light: 'worktop lights', boiler: 'boilers' };
const ONE = { contact: 'door' };
const one = (kind) => ONE[kind] ?? KINDS[kind].label.toLowerCase();
const plural = (kind) => PLURAL[kind] ?? `${one(kind).replace(/s$/, '')}s`;
const fittedFor = (target, house) => house.devices.filter((d) => d.status === 'in_use' && matches(d, target));
const roomOf = (id, house) => { const r = house.rooms.find((x) => x.id === id); return r ? called(r.name) : null; };
const GONE = 'a device that is no longer here';

/** One of the devices a target means: what a trigger waits for. */
export function sayAny(target, house) {
  if (target.id) return house.device(target.id) ? called(house.device(target.id).name) : GONE;
  const word = target.kind ? one(target.kind) : 'device'; const room = target.room ? roomOf(target.room, house) : null;
  return `${fittedFor(target, house).length === 1 ? `the ${word}` : an(word)}${room ? ` in ${room}` : ''}`;
}
/** The room a reading is of. A person cares how damp the bathroom is, not
 *  which sensor said so. */
function sayPlace(target, house, device = null) {
  const kind = device?.kind ?? target.kind ?? house.device(target.id)?.kind; if (!['motion', 'radiator', 'purifier', 'aircon'].includes(kind)) return null;
  const room = device?.room ?? target.room ?? house.device(target.id)?.room; if (room) return roomOf(room, house);
  const fitted = fittedFor(target, house); return fitted.length === 1 && fitted[0].room ? roomOf(fitted[0].room, house) : 'a room';
}

/** A yes or no, five ways: it happens, it has lasted, it is so, it
 *  happened, it had lasted. */
const TURNS = {
  open: [['opens', 'has been open', 'is open', 'opened', 'had been open'], ['shuts', 'has been shut', 'is shut', 'shut', 'had been shut']],
  locked: [['is locked', 'has been locked', 'is locked', 'was locked', 'had been locked'], ['is unlocked', 'has been unlocked', 'is unlocked', 'was unlocked', 'had been unlocked']],
  on: [['comes on', 'has been on', 'is on', 'came on', 'had been on'], ['goes off', 'has been off', 'is off', 'went off', 'had been off']],
  playing: [['starts playing', 'has been playing', 'is playing', 'started playing', 'had been playing'], ['goes quiet', 'has been quiet', 'is quiet', 'went quiet', 'had been quiet']],
  heating: [['starts to heat', 'has been heating', 'is heating', 'started to heat', 'had been heating'], ['stops heating', 'has not been heating', 'is not heating', 'stopped heating', 'had not been heating']],
  phase: [['starts', 'has been running', 'is running', 'started', 'had been running'], ['finishes', 'has been finished', 'is not running', 'finished', 'had been finished']],
  online: [['answers again', 'has been answering', 'is answering', 'answered again', 'had been answering'], ['stops answering', 'has not answered', 'is not answering', 'stopped answering', 'had not answered']],
  leak: [['finds water', 'has found water', 'has found water', 'found water', 'had found water'], ['is dry again', 'has been dry', 'is dry', 'was dry again', 'had been dry']],
  smoke: [['goes off', 'has been going off', 'is going off', 'went off', 'had been going off'], ['is clear again', 'has been clear', 'is clear', 'was clear again', 'had been clear']],
};
const MOVES = [['someone moves', 'someone has been moving', 'someone is moving', 'someone moved', 'someone had been moving'], ['it goes still', 'nobody has moved', 'nobody is moving', 'it went still', 'nobody had moved']];
const THAN = { above: 'more than', below: 'less than', is: 'exactly', not: 'anything but' };
/** A reading against a mark: "is more than 68% humid". */
const READS = {
  temp: (op, v) => `is ${{ above: 'warmer than', below: 'colder than', is: 'at', not: 'not at' }[op]} ${v}\u00b0`,
  humidity: (op, v) => `is ${THAN[op]} ${v}% humid`,
  co2: (op, v) => `has ${THAN[op]} ${v.toLocaleString('en-GB')} ppm of carbon dioxide in the air`,
  pm25: (op, v) => `has ${THAN[op]} ${v} \u00b5g/m\u00b3 of dust in the air`,
  watts: (op, v) => `draws ${THAN[op]} ${v.toLocaleString('en-GB')} W`,
  battery: (op, v) => `has ${THAN[op]} ${v}% of its battery left`,
  lpm: (op, v) => `reads ${THAN[op]} ${v} L/min`,
};
const past = (s) => s.replace(/^is /, 'was ').replace(/^has /, 'had ').replace(/^draws /, 'drew ');

/** What a test looks for. `now` is a condition, true or not this moment;
 *  `device` is the one that met it, and then it is told as what happened. */
function sayTest(w, house, { now = false, device = null } = {}) {
  const op = w.op ?? 'is'; const held = w.forMinutes && !now ? ` for ${long(w.forMinutes)}` : ''; const place = sayPlace(w.target, house, device); const named = device ? called(device.name) : sayAny(w.target, house); const thing = w.key === 'locked' ? named.replace(/\bdoor lock\b/, 'door').replace(/ lock$/, '') : named; const kind = device?.kind ?? w.target.kind ?? house.device(w.target.id)?.kind;
  if (READS[w.key] && Number.isFinite(w.value)) { const s = READS[w.key](op, w.value); return `${(['temp', 'humidity', 'co2', 'pm25'].includes(w.key) && place) || thing} ${device ? past(s) : s}${held}`; }
  const key = w.key === 'alert' ? (kind === 'leak' ? 'leak' : 'smoke') : w.key; const yes = w.key === 'phase' ? w.value === 'running' : w.value; const words = (w.key === 'motion' ? MOVES : Object.hasOwn(TURNS, key) ? TURNS[key] : null);
  if (w.key === 'armed' && op === 'is') return `the alarm ${device ? 'was' : 'is'} ${{ off: 'turned off', home: 'set for the night' }[w.value] ?? 'set for going out'}`;
  if (!words || !['is', 'not'].includes(op) || typeof yes !== 'boolean') return `${thing}: ${w.key} ${device ? 'was' : 'is'} ${op === 'is' ? '' : `${THAN[op]} `}${w.value}${held}`;
  const said = words[(op === 'is') === yes ? 0 : 1][device ? (held ? 4 : 3) : now ? 2 : held ? 1 : 0];
  return w.key === 'motion' ? `${said} ${place ? `in ${place}` : `by ${thing}`}${held}` : `${thing} ${said}${held}`;
}
/** Why a rule ran, as something that happened: "the bathroom was more
 *  than 68% humid for 2 minutes". */
const sayWas = (w, house, device) => sayTest(w, house, { device });

const ALL_LIGHTS = ['ceiling_light', 'lamp', 'strip_light', 'outdoor_light'];
/** The devices a target means, in words. */
export function sayTarget(target, house) {
  if (target.id) return house.device(target.id) ? called(house.device(target.id).name) : GONE;
  const there = target.room === 'same'; const { room: _, ...rest } = target; const fitted = fittedFor(there ? rest : target, house); const counts = new Map(); for (const d of fitted) counts.set(d.room, (counts.get(d.room) ?? 0) + 1);
  const single = there ? counts.size > 0 && Math.max(...counts.values()) === 1 : fitted.length === 1; const room = !there && target.room ? roomOf(target.room, house) : null;
  const what = target.kind ? (single ? KINDS[target.kind].label.toLowerCase() : target.kind === 'contact' ? 'door sensors' : plural(target.kind))
    : target.layer === 'light' ? (target.kinds && !target.kinds.includes('outdoor_light') ? 'lights indoors' : !target.kinds || ALL_LIGHTS.every((k) => target.kinds.includes(k)) ? 'lights' : list(target.kinds.map(plural)))
      : target.kinds ? list(target.kinds.map(plural)) : target.layer ? { heat: 'heating', sound: 'speakers and screens' }[target.layer] ?? target.layer : null;
  if (!what) return room ? `everything in ${room}` : there ? 'everything there' : 'everything';
  return `the ${what}${there ? ' there' : room ? ` in ${room}` : ''}${target.level && !room ? { ground: ' downstairs', first: ' upstairs' }[target.level] ?? ` on the ${target.level} floor` : ''}`;
}

export function sayTrigger(w, house) {
  switch (w.type) {
    case 'time': return `At ${w.at}${sayDays(w.days)}`;
    case 'sun': return `${w.offset ? '' : 'At '}${saySun(w)}${sayDays(w.days)}`;
    case 'state': return `When ${sayTest(w, house)}`;
    case 'distance': return `When ${house.people().find((p) => p.id === w.person)?.name ?? 'someone'} is ${w.miles === 1 ? 'a mile' : `${w.miles} miles`} away and heading home`;
    case 'home': return w.event === 'first_arrives' ? 'When the first person comes home' : 'When the last person leaves';
    case 'event': return `When ${w.name} rings`;
    default: return 'When something happens';
  }
}

export function sayCondition(c, house) {
  switch (c.type) {
    case 'between': return `it is between ${c.from} and ${c.to}`;
    case 'days': return { any: 'it is any day', weekdays: 'it is a weekday', weekends: 'it is the weekend' }[which(c.days)] ?? `it is a ${list(c.days.map((d) => DAY_NAMES[d]), 'or')}`;
    case 'dark': return 'it is dark';
    case 'home': return c.nobody ? 'nobody is in' : `${house.people().find((p) => p.id === c.person)?.name ?? 'someone'} is in`;
    case 'state': return sayTest(c, house, { now: true });
    default: return 'a condition holds';
  }
}

/** One step. `when` is what set the rule off, so that a thing which is
 *  the cause and the target both is "it" the second time. */
export function sayAction(step, house, when = []) {
  if (step.type === 'scene') return `set the house to ${house.scenes.find((s) => s.id === step.scene)?.name ?? step.scene}`;
  if (step.type === 'tell') return `tell everyone "${step.text}"`;
  const s = step.set ?? {}; const t = step.target ?? {}; const kind = t.kind ?? house.device(t.id)?.kind; const light = t.layer === 'light' || KINDS[kind]?.layer === 'light';
  const it = when.length === 1 && when[0].type === 'state' && when[0].target.kind === t.kind && t.kind && t.room === 'same'; const who = it ? 'it' : sayTarget(t, house); const bright = s.level === undefined ? '' : s.level === 100 && light ? ' at full brightness' : ` at ${s.level}%`;
  if (s.on === true) return `turn on ${who}${bright}`.replace('turn on it', 'turn it on');
  if (s.on === false) return it ? 'turn it off' : `turn off ${who}`;
  if (s.level !== undefined) return `set ${who} to ${s.level}%`;
  if (s.target !== undefined) return `set ${who} to ${s.target}\u00b0`;
  if (s.locked !== undefined) return `${s.locked ? 'lock' : 'unlock'} ${who.replace(/\bdoor lock(s?)\b/, 'door$1').replace(/ lock$/, '')}`;
  if (s.position !== undefined) { const [up, down] = kind === 'blind' ? ['raise', 'lower'] : ['open', 'close']; return s.position === 0 ? `${down} ${who}` : s.position === 100 ? `${up} ${who}` : `set ${who} to ${s.position}% open`; }
  if (s.open !== undefined) return kind === 'stopcock' ? (s.open ? 'turn the water back on' : 'shut off the water') : `turn ${s.open ? 'on' : 'off'} ${who}`;
  if (s.phase !== undefined) return `${s.phase === 'running' ? 'start' : 'stop'} ${who}`;
  if (s.playing !== undefined) return `${s.playing ? 'play' : 'pause'} ${who}`;
  if (s.armed !== undefined) return { off: 'turn the alarm off', home: 'set the alarm for the night' }[s.armed] ?? 'set the alarm for going out';
  return `change ${who}`;
}
/** Every step, in one breath. */
export const sayThen = (then, house, when) => list((then ?? []).map((x) => sayAction(x, house, when)));

/** A whole rule as one sentence, with one full stop when it ends in speech. */
export function sayRule(rule, house) {
  const when = list(rule.when.map((w, i) => { const s = sayTrigger(w, house); return i ? s.replace(/^(At|When)/, (m) => m.toLowerCase()) : s; }), 'or');
  const only = rule.if?.length ? `, if ${list(rule.if.map((c) => sayCondition(c, house)))}` : '';
  return `${when}${only}, ${sayThen(rule.then, house, rule.when)}.`.replace(/([.!?])"\.$/, '$1"');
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
    if (w.type === 'state' && !house.devices.some((d) => matches(d, w.target))) problems.push(`It waits for ${sayAny(w.target, house)}, and there is none.`);
  }
  for (const a of rule.then ?? []) {
    if (a.type === 'scene') { if (!house.scenes.some((s) => s.id === a.scene)) problems.push('It uses a scene that does not exist.'); continue; }
    if (a.type === 'tell') continue;
    if (!a.target || !Object.keys(a.target).length) { problems.push('It does not say which devices.'); continue; }
    const { room, ...rest } = a.target; const target = room === 'same' ? rest : a.target;
    const hit = house.devices.filter((d) => d.status === 'in_use' && matches(d, target));
    if (!hit.length) { problems.push(`It would change ${sayTarget(target, house)}, and nothing fitted matches.`); continue; }
    const bad = hit.map((d) => ({ d, c: checkSettings(d.kind, a.set) })).find((x) => x.c.error);
    if (bad) { problems.push(bad.c.error); continue; }
    if (hit.some((d) => !ruleMay(d.kind, a.set))) problems.push(`It would ${sayAction({ ...a, target }, house)}: a person has to do that.`);
  }
  return problems;
}
