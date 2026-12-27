// live.js - the real house, running: the same kernel the app rehearses
// on, with adapters that reach real things instead of a simulator.
//
// Nothing here is guessed. A room with no sensor has no temperature, a
// device that has gone quiet is shown as quiet, and a day the hub was
// off is a gap in the chart.
import { createHouse } from '../app/kernel/house.js';
import { MIN, HOUR, dateKey } from '../app/kernel/time.js';
import { KINDS, known } from '../app/kernel/capabilities.js';
import { simulate } from '../app/sim/run.js';
import { PROFILES } from './profiles.js';
import { topicMatches } from './mqtt.js';

/** How far a device may land from what was asked and still have done it:
 *  a lamp rounds its brightness, a valve its half degrees. */
const NEAR = { level: 2, position: 3, kelvin: 90, target: 0.5 };
const SAMPLE = 10_000;

/** The invented household, for trying the hub before there is a house. */
export function exampleHouse(building, { now }) {
  const sim = simulate(building, { start: now(), days: 8, lazy: true }); while (sim.catchUp(200) < 1);
  return { house: sim.house, building, example: true, name: 'The example house', tariff: sim.tariff, tick: () => sim.runTo(now()), hear: () => {}, topics: [], arrive: () => false, weather: () => sim.weather() };
}

/** Everything wrong with house.json, in words, before anything runs. A
 *  house with a made-up tariff or a device nobody can reach would look
 *  right and be wrong. */
export function checkConfig(c) {
  const out = []; const ids = new Set(); const rooms = new Set((c.building?.rooms ?? []).map((r) => r.id));
  if (!c.building) out.push('There is no drawing of the house.'); if (!c.place || typeof c.place.lat !== 'number' || typeof c.place.lon !== 'number') out.push('It does not say where it is: place needs lat and lon, for sunrise and sunset.');
  if (c.mqtt?.password && !c.mqtt.username) out.push('mqtt has a password and no username.');
  const t = c.tariff; if (!(t?.electricity?.unit > 0) || !(t?.electricity?.standing >= 0)) out.push('There is no electricity tariff, so nothing could be costed.');
  for (const d of c.devices ?? []) {
    if (ids.has(d.id)) out.push(`${d.id} is there twice.`); ids.add(d.id); if (!KINDS[d.kind]) out.push(`${d.id}: "${d.kind}" is not a kind of device.`); if (d.room && d.room !== 'outside' && !rooms.has(d.room)) out.push(`${d.id}: there is no room called ${d.room}.`);
    if (d.mqtt && !PROFILES[d.mqtt.as]) out.push(`${d.id}: "${d.mqtt.as}" is not a make this knows.`); if (d.status === 'in_use' && !d.mqtt && !d.ping) out.push(`${d.id} is marked as fitted, with no way to reach it.`); if (d.source === 'simulated') out.push(`${d.id} is simulated. A real house has no pretend devices: mark it planned.`);
  }
  return out;
}

export function realHouse(config, { now, keep, onError = () => {}, offset = 0 }) {
  const building = config.building; const asked = new Map(); const energy = new Map();
  const here = new Map((config.people ?? []).map((p) => [p.id, { id: p.id, name: p.name, initials: p.initials ?? p.name[0], home: null, miles: null, approaching: false, ...(keep?.get(`where:${p.id}`) ?? {}) }]));
  const saved = keep?.states() ?? {}; const chosen = keep?.get('rules', {}) ?? {}; const accepted = keep?.get('accepted', []) ?? [];
  // One accepted at home under the same id is a new wording of the old one.
  const each = (written, kind) => [...new Map([...(written ?? []), ...accepted.filter((r) => r.kind === kind).map((r) => r.body)].map((r) => [r.id, r])).values()];
  const rules = each(config.rules, 'rule').map((r) => ({ ...r, enabled: chosen[r.id] ?? r.enabled ?? true }));
  const scenes = each(config.scenes, 'scene');
  const devices = (config.devices ?? []).map(({ mqtt, ping, ...d }) => ({ status: 'planned', source: 'none', ...d, state: saved[d.id] }));
  const house = createHouse({ rooms: building?.rooms ?? [], devices, rules, scenes, people: () => [...here.values()], place: config.place, now, onError });
  const wired = (config.devices ?? []).filter((d) => d.mqtt && PROFILES[d.mqtt.as]).map((d) => ({ id: d.id, c: d.mqtt, p: PROFILES[d.mqtt.as], topics: PROFILES[d.mqtt.as].hears(d.mqtt) }));
  let publish = () => false; let last = now(); let sampled = 0;

  house.use('mqtt', { apply(device, settings) {
    const w = wired.find((x) => x.id === device.id); const out = w?.p.write(w.c, settings); if (!out) throw new Error('This device cannot be told that.');
    asked.set(device.id, { settings, at: now() }); for (const [topic, body] of out) if (!publish(topic, body)) throw new Error('The house is not connected to its devices.');
    return null; // it is done when the device says so
  } });

  /** What a device said, in our words, into the kernel. */
  function heard(id, patch) {
    const a = asked.get(id); if (a && now() - a.at < 6000) for (const [k, v] of Object.entries(a.settings)) if (NEAR[k] && typeof patch[k] === 'number' && Math.abs(patch[k] - v) <= NEAR[k]) patch[k] = v;
    if (patch.motion === true) patch.lastMotion = now();
    if (patch.kwhTotal !== undefined) { const was = energy.get(id); if (was !== undefined && patch.kwhTotal >= was && patch.kwhTotal - was < 50) house.history.addDaily(`device:${id}`, now(), patch.kwhTotal - was); energy.set(id, patch.kwhTotal); }
    house.report(id, patch);
  }

  /** Onto the charts, ten seconds at a time. History turns away what a
   *  device has not said, so an unknown is a gap there and never a 0. */
  function sample(t, ms) {
    const h = house.history; const kwh = (watts, hours) => (known(watts) ? (watts * hours) / 1000 : null); const hours = ms / HOUR; const today = dateKey(t); const fresh = (d) => { const s = house.state(d.id); return d.status === 'in_use' && s.heard && t - s.heard < 3 * HOUR && s.online !== false ? s : null; };
    for (const r of house.rooms) { const s = house.roomClimate(r.id); if (s?.heard && t - s.heard < 3 * HOUR) { h.add(`temp:${r.id}`, t, s.temp, ms); h.add(`humidity:${r.id}`, t, s.humidity, ms); } }
    let named = 0;
    for (const d of house.devices) {
      const s = fresh(d); if (!s) continue; const said = dateKey(s.heard) === today; // a day's total from before midnight is not today's
      if (d.kind === 'elec_meter') { h.add('watts', t, s.watts, ms); if (s.kwhToday) { if (said) h.setDaily('kwh', today, s.kwhToday); } else h.addDaily('kwh', t, kwh(s.watts, hours)); }
      else if (d.kind === 'gas_meter') { h.add('gas', t, s.kw, ms); if (said) h.setDaily('gas', today, s.kwhToday); }
      else if (d.kind === 'water_meter') { h.add('lpm', t, s.lpm, ms); if (said) h.setDaily('litres', today, s.litresToday); }
      else if (d.kind === 'router') { h.add('down', t, s.down, ms); h.add('up', t, s.upload, ms); h.add('latency', t, s.up ? s.latency : null, ms); h.add('capDown', t, s.up === false ? 0 : s.capDown, ms); if (known(s.down) && known(s.upload)) h.addDaily('gb', t, ((s.down + s.upload) * ms) / 8e6); }
      else if (s.watts > 0) { named += s.watts; if (!energy.has(d.id)) h.addDaily(`device:${d.id}`, t, kwh(s.watts, hours)); }
      if (d.room === 'outside' && typeof s.temp === 'number') { h.add('outside', t, s.temp, ms); h.addDaily('degreeDays', t, Math.max(0, 15.5 - s.temp) * (ms / (24 * HOUR))); }
    }
    const meter = house.devices.find((d) => d.kind === 'elec_meter'); const m = meter && fresh(meter); if (m && known(m.watts)) h.addDaily('device:other', t, kwh(Math.max(0, m.watts - named), hours));
  }

  return {
    house, building, example: false, name: config.name ?? 'Home', tariff: config.tariff, weather: () => null, topics: wired.flatMap((w) => w.topics), speakWith: (fn) => { publish = fn; },
    hear(topic, text) { for (const w of wired) if (w.topics.some((f) => topicMatches(f, topic))) { try { const patch = w.p.read(w.c, topic, text); if (patch && Object.keys(patch).length) heard(w.id, patch); } catch (e) { onError(e); } } },
    heard,
    tick() { const t = now(); house.engine.tick(last, t); house.expire(); if (t - sampled >= SAMPLE) { sample(t, Math.min(t - (sampled || t - SAMPLE), MIN)); sampled = t; } last = t; },
    /** A phone says where its owner is. Distance only, never a place. */
    arrive(id, { home, miles }) { const p = here.get(id); if (!p) return false; const was = p.miles; const before = p.home; if (typeof home === 'boolean') { p.home = home; if (home) { p.miles = 0; p.approaching = false; } } if (home === false && before !== false && !Number.isFinite(miles)) p.miles = null; if (Number.isFinite(miles) && p.home === false) { p.approaching = known(was) && before === false && miles < was - 0.05; p.miles = Math.max(0, Math.min(500, miles)); } keep?.set(`where:${id}`, { home: p.home, miles: p.miles }); if (p.home !== before && before !== null) house.emit({ type: 'presence', person: p.id, home: p.home, text: p.home ? `${p.name} home` : `${p.name} out` }); return true; },
  };
}
