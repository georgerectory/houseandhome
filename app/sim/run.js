// run.js - the simulated house, moving.
//
// It drives the same kernel the real hub drives: people move, devices
// answer, rooms warm and cool, meters turn, and the rules fire on what
// they see. Replace this adapter with a real one and nothing above it
// can tell, which is the point.
//
// Steps can be any length up to ten minutes, so a week can be lived
// through in a blink to fill the charts, then real time takes over.

import { MIN, HOUR, DAY, local, startOfDay, dateKey } from '../kernel/time.js';
import { KINDS, initialState } from '../kernel/capabilities.js';
import { createHouse } from '../kernel/house.js';
import { purpose, roomArea, openingsOf, walkGraph } from '../kernel/places.js';
import { chance, between, noise, pick } from '../kernel/rng.js';
import { fitOut } from './fitout.js';
import { createPeople } from './people.js';
import { bendWeather, damp, weatherAt } from './weather.js';
import { tariffOn } from './prices.js';
import { RULES, SCENES } from './defaults.js';

const STANDBY = { tv: 0.6, speaker: 1.8, computer: 1.5, coffee: 0.8, oven: 1.2, dishwasher: 0.7, washer: 0.8, aircon: 1.5, purifier: 0.5, boiler: 6 };
/** What one go of each takes, so the year adds up to a believable one:
 *  - dishwasher, eco: 0.8 kWh, the average one sold in 2020 (European
 *    Commission, energy-efficient-products, read December 2026);
 *  - washing machine, cotton 40: about 1.1 kWh, Which?'s average of 64
 *    pounds a year at 26.32p for four washes a week (2026);
 *  - oven: 0.76 kWh, 84 kWh a year over 110 uses (European Commission);
 *  - kettle: 0.11 kWh a boil, 167 kWh a year over 1,500 boils (Energy
 *    Saving Trust, 412 homes);
 *  - fridge-freezer: about 300 kWh a year, Which?'s average of 79 pounds
 *    at 26.32p (2026).
 *  There is no tumble dryer and no separate freezer in this house. */
const MACHINES = { dishwasher: { hot: 1800, wet: 45, heats: [[0.08, 0.15], [0.72, 0.77]] }, washer: { hot: 1700, wet: 95, heats: [[0.08, 0.27], [0.7, 0.76]] } };
const BOIL = 2.4; const FLUSH = 6; // minutes at 2.8 kW; litres
const HANDS_OFF = 60 * MIN;
/** How much warmth a square metre of house holds, in watt-hours a degree.
 *  With this the year's gas comes to about 9,500 kWh, Ofgem's middle home. */
const HOLDS = 45;
/** What each simulated thing says first: the kernel itself claims nothing.
 *  `lastMotion` and `lastEvent` stay null until something has moved. */
const OPENING = {
  on: false, level: 100, kelvin: 2700, target: 18.5, heating: false, temp: 18.5, humidity: 52, mode: 'auto', pm25: 4, co2: 520, watts: 0, kwhToday: 0, kw: 0, lpm: 0, litresToday: 0, open: false, motion: false, locked: true, position: 100, armed: 'off', triggered: false, alert: false,
  playing: false, volume: 25, live: true, recording: false, phase: 'idle', minutesLeft: 0, battery: 100, online: true, rssi: -50, rx: 0, tx: 0, latency: 3, up: true, down: 0, upload: 0, capDown: 486, capUp: 68,
};
const opening = (kind) => ({ ...Object.fromEntries(Object.keys(initialState(kind)).filter((k) => k in OPENING).map((k) => [k, OPENING[k]])), ...({ fridge: { temp: 4.1, humidity: 60 }, stopcock: { open: true } }[kind]) });
const TRACKS = [['Evening Radio', 'The Long Wave'], ['Rain on Slate', 'Harbour Lights'], ['Six Mile Bottom', 'Fen Choir'], ['Second Kettle', 'The Back Kitchen']];

/** `start` is the moment to have reached: `days` are lived up to it. */
export function simulate(building, { start, days = 7, overrides = {}, lazy = false }) {
  let t = start - days * DAY; bendWeather();
  const folk = createPeople(building);
  const graph = walkGraph(building);
  let people = folk.all(t); let guests = [];
  const house = createHouse({
    rooms: building.rooms, devices: fitOut(building), rules: structuredClone(overrides.rules ?? RULES), scenes: structuredClone(SCENES),
    people: () => people, now: () => t,
  });
  const { devices } = house;
  const of = (kind, room) => devices.filter((d) => d.kind === kind && d.status === 'in_use' && d.source === 'simulated' && (room === undefined || d.room === room));
  const one = (kind, room) => of(kind, room)[0];
  const touched = new Map();     // what a person set by hand is left alone for a while
  const ran = new Map();
  const faults = new Map();      // scenario name -> when it began
  const rooms = new Map(building.rooms.map((r) => [r.id, {
    room: r, what: purpose(r), area: roomArea(r), temp: 18.5, humidity: 52, co2: 520, pm: 4,
    glass: openingsOf(building, r, 'window').reduce((a, w) => a + w.width * 1.15, 0), light: false, lastSeen: 0,
  }]));
  const mute = new Set();        // devices nothing is heard from any more
  const due = [];                // what happens at a moment: [when, what]
  let seen = t;                  // when anybody was last at home
  const pulses = new Map();      // short bursts: kettle, taps, showers
  const meters = { elec: 0, gas: 0, water: 0, day: dateKey(t) };
  let weather = weatherAt(t); const tell = (id, patch, how) => { if (!mute.has(id)) house.report(id, patch, how); };

  // Only simulated devices are ours to move. A real one beside them is
  // read and driven by its own adapter, and left alone here.
  house.use('simulated', {
    apply(device, settings, state, origin) {
      if (mute.has(device.id)) return null; // asked, and nothing comes back
      if (origin.by === 'person') touched.set(device.id, t);
      if (settings.phase === 'running') return cycle(device, settings.programme);
      if (settings.phase === 'idle') return { phase: 'idle', minutesLeft: 0 };
      if (settings.level !== undefined && KINDS[device.kind].caps.includes('onoff')) return { ...settings, on: settings.on ?? settings.level > 0 };
      if (settings.armed) return { ...settings, triggered: false };
      if (device.kind === 'kettle' || device.kind === 'coffee') { if (settings.on) pulse(device.id, device.kind === 'kettle' ? BOIL : 4); }
      if (settings.playing && !state.title) { const [title, artist] = pick(TRACKS, device.id, dateKey(t)); return { title, artist, ...settings }; }
      return settings;
    },
  });

  const cycle = (d, programme) => {
    const [name, mins] = { dishwasher: ['Eco 50', 185], washer: ['Cotton 40', 128], vacuum: ['Ground floor', 46], coffee: ['Two cups', 3], oven: ['Fan 180', 50] }[d.kind];
    return { phase: 'running', programme: programme || name, minutesLeft: mins, cycleLength: mins };
  };
  const free = (id) => t - (touched.get(id) ?? -Infinity) > HANDS_OFF;
  const person = (id, settings, who) => { if (free(id) && !mute.has(id)) { const s = house.state(id); if (Object.entries(settings).some(([k, v]) => s[k] !== v)) { house.command(id, settings, { by: 'person', who, confirmed: true }); touched.delete(id); } } };
  const pulse = (id, minutes) => pulses.set(id, { end: t + minutes * MIN, left: minutes });
  /** How much of a stride a short burst lasts. Two minutes of kettle are
   *  two minutes, however long the strides the week is lived in. */
  const part = (id, mins) => { const p = pulses.get(id); return p ? Math.min(1, p.left / mins) : 1; };

  // --- One stride ----------------------------------------------------
  function step(ms) {
    const from = t; t += ms; const mins = ms / MIN; const hours = ms / HOUR;
    const before = people; const stayed = guests; people = folk.all(t); guests = folk.staying(t); weather = weatherAt(t, house.place); if (people.some((p) => p.home) || guests.some((p) => p.home)) seen = t; const lived = Math.max(0.2, Math.min(1, Math.exp(-((t - seen) / HOUR - 20) / 12)));
    if (due.length) for (const d of due.splice(0)) if (d[0] <= t) d[1](); else due.push(d);
    // With no power the house's own computer is off as well: rooms cool,
    // people come and go, and nobody writes any of it down.
    if (faults.has('power')) { for (const r of rooms.values()) r.temp += (weather.temp - r.temp) * Math.min(1, hours * (r.glass * 0.8 + r.area * 0.22) / (r.area * 11)); return; }
    const now = local(t); const dark = weather.altitude < 1; const gloomy = dark || weather.cloud > 0.8 && weather.altitude < 9;
    const today = dateKey(t);
    if (today !== meters.day) { meters.day = today; for (const [k, f] of [['elec_meter', 'kwhToday'], ['gas_meter', 'kwhToday'], ['water_meter', 'litresToday']]) { const m = one(k); if (m) tell(m.id, { [f]: 0 }, { quiet: true }); } }

    // People: what each of them does on reaching a new part of the day.
    for (const [i, p] of people.entries()) {
      const was = before[i];
      if (p.home !== was.home) {
        const lock = one('lock'); const door = one('contact');
        // They let themselves in and out, and lock up behind them.
        if (lock) { tell(lock.id, { locked: false }, { cause: { by: 'person', who: p.name } }); pulse(lock.id, 1.5); }
        if (door) { tell(door.id, { open: true }, { cause: { by: 'person', who: p.name } }); pulse(door.id, 0.7); }
        house.emit({ type: 'presence', person: p.id, home: p.home, text: p.home ? `${p.name} home` : `${p.name} out` });
      }
      if (p.what !== was.what || p.since !== was.since) begin(p, now);
    }
    for (const [i, p] of guests.entries()) if (p.home && p.what !== stayed[i]?.what) begin(p, now);
    if (chance(today, 'post') < 0.98) for (const m of folk.deliveries(t)) if (crossed(m, from)) {
      const bell = one('doorbell'); if (bell) { tell(bell.id, { motion: true, lastEvent: t }); pulse(bell.id, 1.2); house.emit({ type: 'notice', level: 'info', device: bell.id, text: 'Someone at the door' }); house.engine.event('the doorbell', t); }
    }

    // Short bursts ending.
    for (const [id, { end }] of pulses) if (t >= end) {
      pulses.delete(id); const d = house.device(id); if (!d) continue;
      if (d.kind === 'lock') tell(id, { locked: true }); else if (d.kind === 'contact') tell(id, { open: false }); else if (d.kind === 'tap' || d.kind === 'shower') tell(id, { lpm: 0 }); else if (d.kind === 'doorbell' || d.kind === 'camera') tell(id, { motion: false }); else tell(id, { on: false });
    }

    // Rooms: occupancy, light by hand, air and heat.
    const mean = [...rooms.values()].reduce((a, r) => a + r.temp * r.area, 0) / [...rooms.values()].reduce((a, r) => a + r.area, 0);
    const boiler = one('boiler'); let heatDemand = 0; const flowTemp = !faults.has('boiler');
    for (const r of rooms.values()) {
      const here = [...people, ...guests].filter((p) => p.room === r.room.id); const awake = here.filter((p) => p.what !== 'asleep');
      if (awake.length) r.lastSeen = t;
      const sensor = one('motion', r.room.id);
      if (sensor) { const moving = awake.length > 0; const s = house.state(sensor.id); if (s.motion !== moving) tell(sensor.id, { motion: moving, lastMotion: moving ? t : s.lastMotion }, { quiet: true }); }
      byHand(r, awake, gloomy, now);

      const rad = one('radiator', r.room.id); const rs = rad && house.state(rad.id); const ac = one('aircon', r.room.id); const acs = ac && house.state(ac.id);
      const outside = weather.temp; const hall = r.temp; const loss = (r.glass * 0.8 + r.area * 0.22) / (r.area * 11); // per hour
      let gain = (weather.sun * r.glass * 0.09 + here.length * 85 + 40) / (r.area * HOLDS);
      if (rs) {
        const on = flowTemp && (rs.heating ? r.temp < rs.target + 0.15 : r.temp < rs.target - 0.25);
        const watts = on ? Math.min(1900, 420 + r.area * 78) : 0; gain += watts / (r.area * HOLDS); heatDemand += watts;
        if (rs.heating !== on) tell(rad.id, { heating: on }, { quiet: true });
      }
      if (one('towel_rail', r.room.id) && house.state(one('towel_rail', r.room.id).id).on) gain += 150 / (r.area * HOLDS);
      if (acs?.on) gain += (acs.mode === 'heat' ? 1 : -1) * 2400 / (r.area * HOLDS) * (acs.mode === 'heat' ? r.temp < acs.target : r.temp > acs.target ? 1 : 0);
      const k = Math.min(1, loss * hours);
      // Doors are open more than shut: a room without heat of its own
      // borrows it from the rest of the house.
      r.temp += (outside - hall) * k + gain * hours * Math.exp(-k) + (mean - hall) * Math.min(1, hours * 0.3);
      const steam = [...pulses.keys()].filter((id) => { const d = house.device(id); return d.room === r.room.id && d.kind === 'shower'; }).reduce((a, id) => a + mins * part(id, mins), 0);
      const fan = one('extractor', r.room.id); const venting = fan && house.state(fan.id).on;
      r.humidity += (damp(weather, r.temp, here.length * 0.3, lived) - r.humidity) * Math.min(1, hours * (venting ? 3.2 : 0.7)) + 11 * steam * Math.max(0, 1 - r.humidity / 96); // a shower leaves a bathroom in the high seventies
      r.humidity = Math.min(96, Math.max(28, r.humidity));
      r.co2 += (here.length * 470 / Math.max(6, r.area) * 9) * hours - (r.co2 - 430) * Math.min(1, hours * 0.75);
      const hob = one('hob', r.room.id); const purifier = one('purifier', r.room.id); const ps = purifier && house.state(purifier.id);
      r.pm += ((hob && house.state(hob.id).on ? 34 : 3.5 + 2 * noise('pm', t / HOUR)) - r.pm) * Math.min(1, hours * 1.4); if (ps?.on) r.pm += (1.5 - r.pm) * Math.min(1, hours * 2 * ps.level / 60);
      const temp = r1(r.temp); const humidity = Math.round(r.humidity); const co2 = Math.round(Math.max(420, r.co2) / 5) * 5;
      if (sensor) tell(sensor.id, { temp, humidity }, { quiet: true });
      if (rad) tell(rad.id, { temp, humidity }, { quiet: true });
      if (purifier) tell(purifier.id, { pm25: r1(Math.max(0.5, r.pm)), co2 }, { quiet: true });
      house.history.add(`temp:${r.room.id}`, t, r.temp, ms); house.history.add(`humidity:${r.room.id}`, t, r.humidity, ms); house.history.add(`co2:${r.room.id}`, t, Math.max(420, r.co2), ms);
    }

    // Machines running down their programmes.
    for (const d of devices) {
      if (d.status !== 'in_use') continue; const s = house.state(d.id);
      if (s.phase === 'running') { const left = s.minutesLeft - mins; if (left > 0) tell(d.id, { minutesLeft: left }, { quiet: true }); else { tell(d.id, { phase: 'idle', minutesLeft: 0, on: false }); house.emit({ type: 'notice', level: 'info', device: d.id, text: `${d.name} finished` }); } }
    }

    // Water, then gas, then every watt.
    let lpm = faults.has('leak') ? 2.4 : 0;
    for (const id of pulses.keys()) { const d = house.device(id); if (d.kind === 'tap' || d.kind === 'shower') lpm += house.state(id).lpm * part(id, mins); }
    for (const k of ['dishwasher', 'washer']) { const d = one(k); const s = d && house.state(d.id); if (s?.phase === 'running') { const done = 1 - s.minutesLeft / (s.cycleLength ?? 120); if (done % 0.31 < 0.035) lpm += k === 'washer' ? 4.4 : 1.1; } }
    // Cisterns: every couple of hours for whoever is in and up.
    for (const p of [...people, ...guests]) if (p.home && p.what !== 'asleep') { const slot = 130 * MIN; const n = Math.floor(t / slot); const at = (n + chance(p.id, n, 'flush')) * slot; if (at > from && at <= t) lpm += FLUSH / mins; }
    const valve = one('stopcock'); if (valve && !house.state(valve.id).open) lpm = 0;
    const hotTaps = [...pulses.keys()].filter((id) => ['tap', 'shower'].includes(house.device(id)?.kind)).length;
    const kw = flowTemp ? (heatDemand * 1.12) / 1000 + (hotTaps ? 15 * Math.min(1, lpm / 8) : 0) : 0;
    if (boiler) tell(boiler.id, { on: kw > 0.05, kw: r2(kw) }, { quiet: true });

    let watts = 0;
    for (const d of devices) {
      if (d.status !== 'in_use' || !KINDS[d.kind].caps.includes('power') || d.kind === 'elec_meter') continue;
      const w = draw(d, house.state(d.id), kw) * part(d.id, mins); watts += w;
      if (Math.abs((house.state(d.id).watts ?? 0) - w) > 0.4) tell(d.id, { watts: r1(w) }, { quiet: true });
      if (w > 0) house.history.addDaily(`device:${d.id}`, t, (w * hours) / 1000);
    }
    const unmeasured = 23 + 8 * noise('misc', t / (20 * MIN)); watts += unmeasured;
    house.history.addDaily('device:other', t, (unmeasured * hours) / 1000);
    meter('elec_meter', { watts: Math.round(watts) }, 'kwhToday', (watts * hours) / 1000);
    meter('gas_meter', { kw: r2(kw) }, 'kwhToday', kw * hours);
    meter('water_meter', { lpm: r1(lpm) }, 'litresToday', lpm * mins);
    house.history.add('watts', t, watts, ms); house.history.add('gas', t, kw, ms); house.history.add('lpm', t, lpm, ms); house.history.add('outside', t, weather.temp, ms);
    house.history.addDaily('kwh', t, (watts * hours) / 1000); house.history.addDaily('gas', t, kw * hours); house.history.addDaily('litres', t, lpm * mins);
    house.history.addDaily('degreeDays', t, Math.max(0, 15.5 - weather.temp) * (ms / DAY));

    network(ms, now);
    batteries(ms);
    for (const p of pulses.values()) p.left = Math.max(0, p.left - mins);
    house.expire();
    house.engine.tick(from, t);
  }

  const crossed = (minute, from) => { const at = startOfDay(t) + minute * MIN; return at > from && at <= t; };

  /** The first minute of an activity: what gets switched on, run or boiled. */
  function begin(p, now) {
    // Someone loads it and presses start, once a day at most.
    const run = (kind, who) => { const d = one(kind); if (d && house.state(d.id).phase === 'idle' && ran.get(kind) !== dateKey(t)) { ran.set(kind, dateKey(t)); house.command(d.id, { phase: 'running' }, { by: 'person', who: who.name }); touched.delete(d.id); } };
    const dry = one('stopcock') && !house.state(one('stopcock').id).open; const tap = (room, l, m) => { const d = one('tap', room); if (d && !dry) { tell(d.id, { lpm: l }); pulse(d.id, m); } };
    const burst = (kind, m) => { const d = one(kind); if (d && free(d.id)) { tell(d.id, { on: true }); pulse(d.id, m); } };
    switch (p.what) {
      case 'washing': { const s = one('shower', p.room) ?? one('shower'); if (s && !dry) { tell(s.id, { lpm: r1(between(7.5, 9.5, p.id, dateKey(t))) }); pulse(s.id, between(4.5, 7.5, dateKey(t), p.id, 's')); } break; }
      case 'washing up': tap(p.room, 4.2, 2); break;
      case 'breakfast': burst('coffee', 4); burst('kettle', BOIL); tap(p.room, 5, 1.5); break;
      case 'coffee': burst(chance(p.id, t) > 0.5 ? 'coffee' : 'kettle', BOIL); tap(p.room, 5, 0.6); break;
      case 'lunch': burst('kettle', BOIL); tap(p.room, 5, 2); break;
      case 'reading': case 'television': if (now.minutes > 1140) { if (chance(dateKey(t), 'dishes') < 0.72) run('dishwasher', p); for (const a of of('purifier')) person(a.id, { on: true, level: 55 }, p.name); } if (now.minutes < 700) { run('washer', p); for (const b of of('blind')) person(b.id, { position: 100 }, p.name); } break;
      case 'reading in bed': for (const b of of('blind')) person(b.id, { position: 0 }, p.name); for (const a of of('purifier')) person(a.id, { level: 15 }, p.name); break;
      case 'working': if (now.minutes < 640 && p.id === folk.people[0].id) { for (const b of of('blind')) person(b.id, { position: 100 }, p.name); if ([1, 3, 5].includes(now.dow)) run('vacuum', p); if (now.dow === 3) run('washer', p); } break;
      case 'dinner': if (p.id === folk.people[0].id) { if (chance(dateKey(t), 'roast') < 0.55) burst('oven', 46); burst('hob', 26); tap(p.room, 6, 4); } break;
      default:
    }
  }

  /** Lights, screens and blinds the way people work them. */
  function byHand(r, awake, gloomy, now) {
    const id = r.room.id; const evening = now.minutes > 1080; const who = awake[0]?.name;
    if (['living', 'kitchen', 'office', 'dining', 'bedroom', 'utility'].includes(r.what)) {
      const want = awake.length > 0 && gloomy; const cosy = evening && (r.what === 'living' || r.what === 'bedroom');
      if (want !== r.light) {
        for (const l of of('ceiling_light', id)) person(l.id, want && !(cosy && r.what === 'living') ? { on: true, level: r.what === 'bedroom' ? 45 : 80 } : { on: false }, who);
        for (const l of of('lamp', id)) person(l.id, { on: want }, who);
        for (const l of of('strip_light', id)) person(l.id, { on: want }, who);
        r.light = want;
      }
      const tv = one('tv', id); if (tv) person(tv.id, { on: awake.some((p) => p.what === 'television') }, who);
      const pcs = of('computer', id); const working = awake.filter((p) => ['working', 'pottering'].includes(p.what)).length; pcs.forEach((c, i) => person(c.id, { on: i < working }, who));
    }
    const sp = one('speaker', id); if (sp) { const play = !faults.has('internet') && awake.some((p) => ['dinner', 'breakfast', 'reading'].includes(p.what)) && r.what !== 'bedroom'; if (house.state(sp.id).playing !== play) person(sp.id, { playing: play }, who); }
  }

  function draw(d, s, kw) {
    const rated = d.watts; const idle = STANDBY[d.kind] ?? 0;
    switch (d.kind) {
      case 'fridge': return (t / MIN + 7) % 48 < 19 ? rated : 2;
      case 'dishwasher': case 'washer': { if (s.phase !== 'running') return idle; const m = MACHINES[d.kind]; const done = 1 - s.minutesLeft / (s.cycleLength ?? 120); return m.heats.some(([a, b]) => done > a && done < b) ? m.hot : m.wet; }
      case 'oven': return s.on ? ((t / MIN) % 9 < 4 ? rated : 60) : idle;
      case 'hob': return s.on ? rated * 0.62 : 0;
      case 'boiler': return kw > 0.05 ? rated : idle;
      case 'computer': return s.on ? rated * (0.34 + 0.12 * noise(d.id, t / (4 * MIN))) : idle; // a laptop and its screen, not flat out
      case 'tv': return s.on ? rated : idle;
      case 'speaker': return s.playing ? rated : idle;
      case 'vacuum': return s.phase === 'running' ? 3 : 9;
      case 'nas': return rated * 0.6; // its discs are asleep most of the day
      case 'router': case 'access_point': case 'hub': case 'camera': return rated * (0.94 + 0.06 * noise(d.id, t / (9 * MIN)));
      default: return s.on ? rated * (KINDS[d.kind].caps.includes('level') ? 0.12 + 0.88 * (s.level / 100) : 1) : idle;
    }
  }

  function meter(kind, now_, field, amount) {
    const d = one(kind); if (!d) return; const s = house.state(d.id);
    tell(d.id, { ...now_, [field]: r3((s[field] ?? 0) + amount) }, { quiet: true });
  }

  /** The house's own internet: what comes in, and which device takes it. */
  function network(ms, now) {
    const router = one('router'); if (!router) return;
    const down = faults.has('internet'); const aps = [router, ...of('access_point')];
    let rx = 0; let tx = 0;
    for (const d of devices) {
      if (!(d.wifi || d.cable) || d.status !== 'in_use' || d === router) continue; const s = house.state(d.id);
      let r = 0.004; let u = 0.003;
      if (d.kind === 'tv' && s.on) r = 7 + 3 * noise(d.id, t / (2 * MIN)); else if (d.kind === 'computer' && s.on) { r = 0.6 + 3 * Math.max(0, noise(d.id, t / (3 * MIN))); u = 0.4; } else if (d.kind === 'camera' || d.kind === 'doorbell') { u = s.motion ? 3.2 : 0.05; } else if (d.kind === 'speaker' && s.playing) r = 0.4; else if (d.kind === 'nas' && now.minutes > 120 && now.minutes < 165) u = 3;
      const near = nearest(aps, d); const rssi = Math.round(-34 - near.distance * 3.4 - near.floors * 9 + 2 * noise(d.id, t / (5 * MIN)));
      if (KINDS[d.kind].caps.includes('link')) tell(d.id, { rx: r2(down ? 0 : Math.max(0, r)), tx: r2(u), ...(d.cable ? { latency: 1 } : { rssi, latency: Math.round(2 + Math.max(0, -rssi - 50) / 5), via: near.id }) }, { quiet: true });
      if (d.kind !== 'access_point') { rx += Math.max(0, r); if (d.kind !== 'camera') tx += u; }
    }
    for (const p of people) if (p.home) rx += p.what === 'asleep' ? 0.02 : 0.1 + Math.max(0, noise(p.id, t / (3 * MIN))) * 2;
    const wobble = noise('wan', t / (6 * MIN));
    tell(router.id, { up: !down, online: true, down: down ? 0 : r1(rx), upload: down ? 0 : r1(tx), latency: down ? 0 : Math.round(13 + 4 * Math.abs(wobble) + rx / 40), capDown: Math.round(486 + 22 * noise('cap', t / (2 * HOUR))), capUp: Math.round(68 + 4 * noise('cup', t / (2 * HOUR))) }, { quiet: true });
    house.history.add('down', t, down ? 0 : rx, ms); house.history.add('up', t, down ? 0 : tx, ms); house.history.add('latency', t, down ? NaN : 13 + 4 * Math.abs(wobble) + rx / 40, ms); house.history.add('capDown', t, down ? 0 : 486 + 22 * noise('cap', t / (2 * HOUR)), ms);
    house.history.addDaily('gb', t, down ? 0 : (rx + tx) * (ms / 1000) / 8 / 1000);
  }
  const nearest = (aps, d) => aps.map((a) => ({ id: a.id, distance: Math.hypot(a.x - d.x, a.y - d.y), floors: a.level === d.level ? 0 : 1 })).sort((a, b) => a.distance + a.floors * 3 - b.distance - b.floors * 3)[0];

  let lastBattery = 0;
  function batteries(ms) {
    if (t - lastBattery < 6 * HOUR) return; lastBattery = t;
    for (const d of devices) if (d.battery) { const age = (t / DAY + between(0, 420, d.id, 'fitted')) % between(300, 520, d.id, 'life'); tell(d.id, { battery: Math.max(4, Math.round(100 - age * (100 / 520))) }, { quiet: true }); }
    void ms;
  }

  // --- Things that go wrong, on request ------------------------------
  let cutOff = null;
  const SCENARIOS = {
    doorbell: { label: 'Someone at the door', run() { const b = one('doorbell'); if (b) { tell(b.id, { motion: true, lastEvent: t }); pulse(b.id, 1.5); house.emit({ type: 'notice', level: 'info', device: b.id, text: 'Someone at the door' }); house.engine.event('the doorbell', t); } } },
    leak: { label: 'Leak under the sink', fault: true, run() { const l = one('leak'); if (l) { tell(l.id, { alert: true }); house.emit({ type: 'notice', level: 'alarm', device: l.id, text: l.name.replace('Leak sensor, ', 'Water by the ') }); } }, clear() { const l = one('leak'); if (l) tell(l.id, { alert: false }); } },
    smoke: { label: 'Smoke alarm test', fault: true, run() { const s = one('smoke'); if (s) { tell(s.id, { alert: true }); house.emit({ type: 'notice', level: 'alarm', device: s.id, text: `${s.name} sounding` }); } }, clear() { const s = one('smoke'); if (s) tell(s.id, { alert: false }); } },
    freezer: { label: 'Fridge door left open', fault: true, run() { const f = one('fridge'); if (f) { tell(f.id, { open: true, temp: 8.6 }); house.emit({ type: 'notice', level: 'warn', device: f.id, text: 'Fridge door open five minutes' }); } }, clear() { const f = one('fridge'); if (f) tell(f.id, { open: false, temp: 4.1 }); } },
    internet: { label: 'Internet goes down', fault: true, run() { house.emit({ type: 'notice', level: 'warn', text: 'Internet down. The house carries on.' }); }, clear() { house.emit({ type: 'notice', level: 'info', text: 'Internet back' }); } },
    power: { label: 'Power cut', fault: true, run() { const was = people.map((p) => p.home); const began = t; pulses.clear(); cutOff = () => {
      for (const r of rooms.values()) r.light = false;
      for (const d of devices) if (KINDS[d.kind].caps.includes('power') && 'on' in house.state(d.id) && house.state(d.id).on) tell(d.id, { on: false }); for (const k of ['dishwasher', 'washer', 'vacuum']) { const d = one(k); if (d) tell(d.id, { phase: 'idle', minutesLeft: 0 }); }
      const mins = Math.round((t - began) / MIN); house.emit({ type: 'notice', level: 'warn', text: `The power was off for ${mins < 90 ? `${mins} minutes` : `${Math.round(mins / 6) / 10} hours`}` });
      for (const [i, p] of people.entries()) if (p.home !== was[i]) house.emit({ type: 'presence', person: p.id, home: p.home, text: p.home ? `${p.name} home` : `${p.name} out` });
    }; }, clear() { cutOff?.(); cutOff = null; } },
    boiler: { label: 'Boiler stops', fault: true, run() { house.emit({ type: 'notice', level: 'warn', device: one('boiler')?.id, text: 'Boiler not answering' }); }, clear() { house.emit({ type: 'notice', level: 'info', text: 'Boiler running again' }); } },
  };

  const sim = {
    now: start, // the moment the week is lived up to
    house, building, graph, folk, tariff: tariffOn(dateKey(start)), rooms: () => rooms, weather: () => weather, time: () => t, scenarios: SCENARIOS, faults,
    trigger(name) { const s = SCENARIOS[name]; if (!s) return; if (s.fault && faults.has(name)) { faults.delete(name); s.clear(); } else { if (s.fault) faults.set(name, t); s.run(); } },
    /** For home/situations.js: what happens at a moment, weather unlike the
     *  usual, and a thing that stops: `silent` answers no more, `stuck`
     *  goes on saying the same. */
    at(when, what) { due.push([when, what]); }, bend: bendWeather, stick(id) { mute.add(id); }, hush(id, last = {}) { tell(id, { online: false, ...last }); mute.add(id); }, wake(id, said = {}) { mute.delete(id); tell(id, { online: true, ...said }); },
    /** Live up to a moment, in strides no longer than ten minutes. */
    runTo(target, stride = MIN) { let guard = 0; while (t < target - 1 && guard++ < 50000) step(Math.min(stride, target - t)); },
  };
  // Everything simulated has answered before the first stride. What is
  // only planned stays silent, as it would be.
  for (const d of devices) if (d.source === 'simulated' && d.status === 'in_use') house.report(d.id, { ...opening(d.kind), heard: t }, { quiet: true });

  /** Live the days before `start`: in long strides, then the last day by
   *  the minute. `budget` is how long to work before handing back, so a
   *  phone can draw while it happens. Returns how far it has got, 0 to 1. */
  sim.catchUp = (budget = Infinity, clock = () => performance.now()) => {
    const until = clock() + budget; const from = start - days * DAY;
    while (t < start - 1 && clock() < until) step(Math.min(t < start - 26 * HOUR ? 5 * MIN : MIN, start - t));
    return (t - from) / (start - from);
  };
  if (!lazy) { sim.catchUp(); touched.clear(); }
  return sim;
}

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
