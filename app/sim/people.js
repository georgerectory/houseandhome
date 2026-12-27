// people.js - who is where, minute by minute.
//
// Two invented people with ordinary weeks. A day's plan is worked out
// once from the date and the person, so the same Tuesday always happens
// the same way. The plan drives everything a real household drives: the
// lights, the kettle, the shower, the doors, the phones on the Wi-Fi.

import { MIN, startOfDay, local, dateKey, BANK_HOLIDAYS } from '../kernel/time.js';
import { between, chance } from '../kernel/rng.js';
import { purpose } from '../kernel/places.js';

export const PEOPLE = [
  { id: 'alex', name: 'Alex', initials: 'A', phone: 'Alex\'s phone', officeDays: [2, 4], miles: 14, wake: 405 },
  { id: 'sam', name: 'Sam', initials: 'S', phone: 'Sam\'s phone', officeDays: [1, 2, 3], miles: 9, wake: 425 },
];

export function createPeople(building, people = PEOPLE) {
  const room = (p, n = 0) => { const list = building.rooms.filter((r) => purpose(r) === p); return (list[n] ?? list[0])?.id ?? null; };
  const main = building.rooms.find((r) => /master/i.test(r.name))?.id ?? room('bedroom');
  const hall = building.rooms.find((r) => purpose(r) === 'hall')?.id;
  const R = {
    bed: main, spare: building.rooms.find((r) => purpose(r) === 'bedroom' && r.id !== main)?.id ?? room('living'), wash: room('ensuite') ?? room('bathroom'), bath: room('bathroom') ?? room('ensuite'), kitchen: room('kitchen'), living: room('living'),
    desk: { alex: room('office', 0) ?? room('living'), sam: room('office', 1) ?? room('dining') ?? room('living') }, hall, utility: room('utility') ?? room('kitchen'),
  };
  const plans = new Map(); const guests = [];
  // A day unlike the others, when there is one: home/situations.js.
  let other = () => null;

  /** [{ from, to, room | null (out), what, miles }] in minutes of the day. */
  function plan(person, t) {
    const key = `${person.id}|${dateKey(t)}`;
    if (plans.has(key)) return plans.get(key);
    const { dow } = local(startOfDay(t) + 12 * 60 * MIN); const weekend = dow === 0 || dow === 6 || BANK_HOLIDAYS.has(dateKey(t));
    const j = (name, lo, hi) => between(lo, hi, key, name);
    const seg = []; let at = 0;
    const until = (to, where, what, extra) => { const end = Math.min(1440, Math.max(at, to)); if (end > at) seg.push({ from: at, to: end, room: where, what, ...extra }); at = end; };
    const wake = weekend ? j('wake', 480, 540) + (person.id === 'sam' ? 18 : 0) : person.wake + j('wake', -8, 14);
    until(wake, R.bed, 'asleep');
    until(at + 6, R.bed, 'waking');
    until(at + j('wash', 13, 21), person.id === 'alex' ? R.wash : R.bath, 'washing');
    until(at + 5, R.bed, 'dressing');
    until(at + j('breakfast', 18, 32), R.kitchen, 'breakfast');
    const goes = !weekend && person.officeDays.includes(dow);
    if (goes) {
      until(at + 3, R.hall, 'leaving'); const leave = at;
      const back = j('back', 1035, 1085);
      until(back, null, 'work', { miles: person.miles, travel: 28 + person.miles, leave });
      until(at + 4, R.hall, 'arriving');
      until(at + j('settle', 20, 40), R.living, 'reading');
    } else if (weekend) {
      until(j('slow', 610, 650), R.living, 'reading');
      if (dow === 6) until(j('tidy', 680, 710), R.utility, 'tidying');
      until(at + 3, R.hall, 'leaving'); const leave = at;
      until(leave + (dow === 6 ? 200 : 150) + (chance(key, 'long') * 50), null, dow === 6 ? 'shopping' : 'walking', { miles: dow === 6 ? 6 : 2.2, travel: dow === 6 ? 18 : 30, leave });
      until(at + 3, R.hall, 'arriving');
      until(j('pm', 960, 1040), person.id === 'alex' ? R.desk.alex : R.living, 'pottering');
    } else {
      until(j('break1', 625, 645), R.desk[person.id], 'working'); until(at + 7, R.kitchen, 'coffee');
      until(j('lunch', 755, 780), R.desk[person.id], 'working'); until(at + j('lunchfor', 24, 38), R.kitchen, 'lunch');
      until(j('break2', 905, 930), R.desk[person.id], 'working'); until(at + 6, R.kitchen, 'coffee');
      until(j('stop', 1045, 1075), R.desk[person.id], 'working');
      until(at + 20, R.living, 'reading');
    }
    until(1112, R.living, 'reading');
    until(1112 + between(48, 66, dateKey(t), 'dinner'), R.kitchen, 'dinner');
    until(1350 + (weekend ? 25 : 0) + j('bed', -12, 18), R.living, 'television');
    until(at + j('teeth', 7, 12), person.id === 'alex' ? R.wash : R.bath, 'washing up');
    until(at + 22, R.bed, 'reading in bed');
    until(1440, R.bed, 'asleep');
    if (plans.size > 60) plans.clear();
    const lives = other(person, dateKey(t), seg) ?? seg; plans.set(key, lives);
    return lives;
  }

  function where(person, t) {
    const { minutes } = local(t); const s = plan(person, t).find((x) => minutes >= x.from && minutes < x.to) ?? plan(person, t).at(-1);
    if (s.room) return { ...person, home: true, room: s.room, what: s.what, since: s.from, miles: 0, approaching: false };
    // Out: the distance grows on the way there and shrinks on the way back.
    // One that began before midnight, or ends after it, is not on the way.
    const gone = s.leaves === false ? Infinity : minutes - s.from; const left = s.returns === false ? Infinity : s.to - minutes; const travel = Math.min(s.travel, (s.to - s.from) / 2);
    const miles = s.miles * Math.min(1, gone / travel, left / travel);
    return { ...person, home: false, room: null, what: s.what, since: s.from, miles: Math.max(0.05, miles), approaching: left < travel, minutesAway: left };
  }

  /** Deliveries: a couple most days, always while it is light enough. */
  function deliveries(t) {
    const k = dateKey(t);
    return [0, 1].filter((i) => chance(k, 'parcel', i) < (i ? 0.45 : 0.75)).map((i) => Math.round(between(i ? 780 : 570, i ? 1010 : 740, k, 'parcelAt', i)));
  }
  return {
    people, plan, where, all: (t) => people.map((p) => where(p, t)), deliveries, rooms: R,
    /** Give (person, day, its plan) another plan to live, or nothing to leave it be. */
    instead(fn) { other = fn; plans.clear(); },
    /** Somebody staying. The house does not know them: it sees doors,
     *  lights and movement, and no phone. */
    invite(p) { guests.push({ officeDays: [], miles: 0, wake: 450, guest: true, ...p }); }, staying: (t) => guests.map((p) => where(p, t)),
  };
}
