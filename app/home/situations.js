// situations.js - the example house on a day when something is up.
//
// Chosen with ?as=<id>, and only ever done to the example. `happen` is
// what the running house does that day, from before its week is lived. The
// lists that differ are in data/example-day.js, under the same id. `at`
// holds the clock still where the day itself is the point.
import { AS } from '../data/as.js';
import { onSuchADay } from '../data/example-day.js';
import { DAY, HOUR, MIN, addDays, atClock, dateKey } from '../kernel/time.js';

/** A day's plan from [until which minute, room or null when out, what, more]. */
const plan = (...parts) => { let from = 0; return parts.map(([to, room, what, x]) => { const s = { from, to, room, what, ...x }; from = to; return s; }); };
/** The plan as it was, up to a minute of the day, and then something else. */
const until = (seg, m, ...then) => [...seg.filter((s) => s.from < m).map((s) => ({ ...s, to: Math.min(s.to, m) })), ...plan(...then).map((s, i) => ({ ...s, from: i ? s.from : m }))];
const OUT = { leaves: false, returns: false }; const fitted = (house, kind, room) => house.devices.find((d) => d.kind === kind && d.status === 'in_use' && (!room || d.room === room));

export const SITUATIONS = [
  { id: 'away', title: 'Both away for a week', says: 'Nobody is in, and the house looks after itself.', happen(house, sim) {
    const R = sim.folk.rooms; const left = addDays(dateKey(sim.now), -4); const far = { miles: 140, travel: 200 };
    sim.folk.instead((p, day) => (day < left ? null : day > left ? plan([1440, null, 'away', { ...far, ...OUT }]) : plan([450, R.bed, 'asleep'], [470, p.id === 'alex' ? R.wash : R.bath, 'washing'], [500, R.kitchen, 'breakfast'], [600, R.living, 'packing'], [603, R.hall, 'leaving'], [1440, null, 'away', { ...far, returns: false }])));
    // From the car: the alarm on, and the heating down to what keeps the pipes safe.
    sim.at(atClock(left, 612), () => { const by = { by: 'person', who: 'Alex', confirmed: true }; for (const d of house.devices) if (d.status === 'in_use' && d.kind === 'alarm') house.command(d.id, { armed: 'away' }, by); else if (d.kind === 'radiator') house.command(d.id, { target: 12 }, by); });
  } },
  { id: 'guest', title: 'Somebody is staying', says: 'Rosa has the spare room until Sunday.', happen(house, sim) {
    const R = sim.folk.rooms; const came = addDays(dateKey(sim.now), -1); const evening = [[1112, R.living, 'reading'], [1170, R.kitchen, 'dinner'], [1345, R.living, 'television'], [1356, R.bath, 'washing up'], [1440, R.spare, 'asleep']];
    sim.folk.invite({ id: 'guest', name: 'Rosa', initials: 'R' });
    sim.folk.instead((p, day) => (!p.guest ? null : day < came ? plan([1440, null, 'away', { miles: 40, ...OUT }]) : day === came ? plan([960, null, 'travelling', { miles: 40, travel: 60, leaves: false }], [964, R.hall, 'arriving'], ...evening) : plan([450, R.spare, 'asleep'], [470, R.bath, 'washing'], [500, R.kitchen, 'breakfast'], [750, R.living, 'reading'], [785, R.kitchen, 'lunch'], ...evening)));
  } },
  { id: 'ill', title: 'One of them is ill', says: 'Sam is in bed all day, and Alex has the jobs.', happen(house, sim) {
    const R = sim.folk.rooms; const from = addDays(dateKey(sim.now), -1);
    sim.folk.instead((p, day) => (p.id !== 'sam' || day < from ? null : plan([560, R.bed, 'asleep'], [572, R.bath, 'washing'], [1330, R.bed, 'resting'], [1340, R.bath, 'washing up'], [1440, R.bed, 'asleep'])));
  } },
  { id: 'nights', title: 'Working nights', says: 'Alex comes in at breakfast and sleeps until the afternoon.', happen(house, sim) {
    const R = sim.folk.rooms; const first = addDays(dateKey(sim.now), -3); const last = addDays(first, 5); const job = { miles: 14, travel: 42 };
    const going = [[1254, R.living, 'television'], [1257, R.hall, 'leaving'], [1440, null, 'work', { ...job, returns: false }]]; const back = [[430, null, 'work', { ...job, leaves: false }], [434, R.hall, 'arriving'], [455, R.kitchen, 'breakfast'], [475, R.wash, 'washing'], [930, R.bed, 'asleep'], [936, R.bed, 'waking'], [960, R.kitchen, 'coffee'], [1112, R.living, 'reading'], [1170, R.kitchen, 'dinner']];
    sim.folk.instead((p, day, usual) => (p.id !== 'alex' || day < first || day > last ? null : day === first ? until(usual, 1200, ...going) : day === last ? plan(...back, [1350, R.living, 'television'], [1440, R.bed, 'asleep']) : plan(...back, ...going)));
  } },
  { id: 'cut', title: 'A power cut, just over', says: 'Everything went off for two hours and has come back.', happen(house, sim) { sim.at(sim.now - 135 * MIN, () => sim.trigger('power')); sim.at(sim.now - 14 * MIN, () => sim.trigger('power')); } },
  { id: 'offline', title: 'The internet is down', says: 'The house carries on without it.', happen(house, sim) { sim.at(sim.now - 200 * MIN, () => sim.trigger('internet')); } },
  { id: 'leak', title: 'Water under the kitchen sink', says: 'The sensor found it, and the water has been turned off.', happen(house, sim) { sim.at(sim.now - 35 * MIN, () => sim.trigger('leak')); } },
  { id: 'frost', title: 'The boiler stops in a frost', says: 'It has locked itself out on the coldest night.', at: '2027-01-14T07:40', happen(house, sim) {
    const cold = (t) => Math.min(1, Math.max(0, (t - (sim.now - 2.5 * DAY)) / DAY)); sim.bend((w, t) => ({ ...w, temp: w.temp - cold(t) * (w.temp + 4.5 + 2.5 * Math.cos(((t - sim.now) / DAY) * 2 * Math.PI)) }));
    sim.at(sim.now - 5 * HOUR, () => { sim.trigger('boiler'); sim.hush(fitted(house, 'boiler').id, { on: false, kw: 0 }); });
  } },
  { id: 'quiet', title: 'Things that stopped answering', says: 'A flat battery, a silent sensor, one that is stuck, and the boiler.', happen(house, sim) {
    const R = sim.folk.rooms; const flat = house.devices.filter((d) => d.kind === 'contact' && d.status === 'in_use').at(-1); const silent = fitted(house, 'motion', R.desk.alex); const stuck = fitted(house, 'motion', R.bath);
    sim.at(sim.now - 3 * DAY, () => sim.stick(stuck.id)); sim.at(sim.now - 2 * DAY, () => sim.hush(flat.id, { battery: 2 })); sim.at(sim.now - 26 * HOUR, () => sim.hush(silent.id)); sim.at(sim.now - 50 * MIN, () => { sim.trigger('boiler'); sim.hush(fitted(house, 'boiler').id, { on: false, kw: 0 }); });
  } },
  { id: 'router', title: 'A new router', says: 'Everything on the Wi-Fi has to be joined again.', happen(house, sim) {
    const all = house.devices.filter((d) => d.status === 'in_use' && d.joined?.by === 'wifi'); const back = all.filter((d) => ['tv', 'speaker'].includes(d.kind)).slice(0, 2);
    sim.at(sim.now - 95 * MIN, () => { for (const d of all) sim.hush(d.id); }); sim.at(sim.now - 40 * MIN, () => { for (const d of back) sim.wake(d.id); });
  } },
  { id: 'panel', title: 'The panel on the wall', says: 'What anybody walking past may see.' },
  { id: 'late', title: 'A parcel lost, a bill paid twice', says: 'A delivery is six days late, and the water was paid for twice.' },
  { id: 'clocks', title: 'The day the clocks go forward', says: 'A day of 23 hours.', at: '2027-03-28T10:30' },
  { id: 'leap', title: 'The 29th of February', says: 'A birthday that comes round every four years.', at: '2028-02-29T09:15' },
  { id: 'christmas', title: 'Christmas morning', says: 'Eight for lunch, and the bins move.', at: '2026-12-25T09:30', happen(house, sim) {
    const R = sim.folk.rooms; const day = dateKey(sim.now); for (const [id, name] of [['g1', 'Rosa'], ['g2', 'Martin'], ['g3', 'Owen'], ['g4', 'Theo'], ['g5', 'Priya'], ['g6', 'Nadia']]) sim.folk.invite({ id, name, initials: name[0] });
    const here = [[960, R.kitchen, 'dinner'], [1200, R.living, 'television']]; const off = { miles: 12, travel: 30 };
    sim.folk.instead((p, k) => (p.guest ? (k !== day ? plan([1440, null, 'away', { ...off, ...OUT }]) : plan([690, null, 'travelling', { ...off, leaves: false }], [780, R.living, 'reading'], ...here, [1440, null, 'travelling', { ...off, returns: false }])) : k !== day ? null : plan([460, R.bed, 'asleep'], [480, p.id === 'alex' ? R.wash : R.bath, 'washing'], [510, R.kitchen, 'breakfast'], [600, R.living, 'presents'], [780, R.kitchen, 'coffee'], ...here, [1380, R.living, 'television'], [1440, R.bed, 'asleep'])));
  } },
  { id: 'messy', title: 'A great deal of everything', says: 'Very long names, blanks, and too much of it.', happen(house) {
    const long = 'that somebody named one evening and never thought about again'; house.devices.filter((d) => ['lamp', 'radiator', 'blind', 'motion', 'speaker'].includes(d.kind)).forEach((d, i) => { if (i % 3 === 0) d.name = `${d.name} ${long}`; });
    const lamp = fitted(house, 'lamp'); for (let i = 0; i < 24; i++) house.addDevice({ ...lamp, id: `lamp-more-${i}`, name: i % 3 ? `Lamp ${i + 2}` : `Lamp ${i + 2} ${long}`, x: lamp.x - 0.12 * (i % 6), y: lamp.y + 0.12 * Math.floor(i / 6) });
  } },
];
for (const s of SITUATIONS) s.change = (all, today) => onSuchADay(s.id, all, today);
/** Set the example's house going on the day that was asked for, if one was. */
export function happening(sim, which = SITUATIONS.find((s) => s.id === AS)) { which?.happen?.(sim.house, sim); return sim; }
/** Where to go to step into one, or out again with none. */
export const stepInto = (s) => (s ? `?as=${s.id}${s.at ? `&at=${s.at}` : ''}#/today` : `${typeof location === 'undefined' ? './' : location.pathname}#/today`);
