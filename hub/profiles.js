// profiles.js - what each make says, in this house's own words.
//
// A device in house.json names a profile and where it speaks:
//   { "source": "mqtt", "mqtt": { "as": "zigbee", "topic": "zigbee2mqtt/hall-sensor" } }
// A profile lists the topics to hear, turns a message into state, and
// turns a command into messages. Pure, so each is tested without the
// device. Adding a make is adding one here and nothing anywhere else.

const json = (text) => { try { return JSON.parse(text); } catch { return null; } };
const known = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && !Number.isNaN(v)));
const num = (v) => (v === undefined || v === null || v === '' ? undefined : Number(v));
/** True when any of them is, false when all that spoke say no. */
const either = (...said) => { const l = said.filter((v) => typeof v === 'boolean'); return l.length ? l.includes(true) : undefined; };
const pct = (v) => (v === undefined || v === null ? undefined : Math.max(0, Math.min(100, Math.round(v))));

export const PROFILES = {
  /** Anything through Zigbee2MQTT: lamps, plugs, blinds, valves, sensors. */
  zigbee: {
    hears: (c) => [c.topic, `${c.topic}/availability`],
    read(c, topic, text) {
      if (topic.endsWith('/availability')) return { online: (json(text)?.state ?? text) === 'online' };
      const j = json(text); if (!j) return null;
      return known({ on: j.state === 'ON' ? true : j.state === 'OFF' ? false : undefined, level: j.brightness === undefined ? undefined : pct((j.brightness / 254) * 100), kelvin: j.color_temp ? Math.round(1e6 / j.color_temp) : undefined, watts: num(j.power), temp: num(j.local_temperature ?? j.temperature), humidity: num(j.humidity), co2: num(j.co2), pm25: num(j.pm25), battery: num(j.battery), motion: j.occupancy ?? j.presence, open: j.contact === undefined ? undefined : !j.contact, alert: either(j.water_leak, j.smoke, j.carbon_monoxide, j.gas), position: num(j.position), target: num(j.occupied_heating_setpoint ?? j.current_heating_setpoint), heating: j.running_state === undefined ? undefined : j.running_state === 'heat', locked: j.lock_state === undefined ? undefined : j.lock_state === 'locked' });
    },
    write(c, s) { const out = known({ state: s.on !== undefined ? (s.on ? 'ON' : 'OFF') : s.locked !== undefined ? (s.locked ? 'LOCK' : 'UNLOCK') : undefined, brightness: s.level === undefined ? undefined : Math.round((s.level / 100) * 254), color_temp: s.kelvin ? Math.round(1e6 / s.kelvin) : undefined, position: s.position, [c.setpoint ?? 'occupied_heating_setpoint']: s.target }); return Object.keys(out).length ? [[`${c.topic}/set`, out]] : null; },
  },
  /** Shelly, second generation on: relays, dimmers, covers, meters. */
  shelly: {
    hears: (c) => [`${c.topic}/online`, `${c.topic}/status/${c.part ?? 'switch:0'}`],
    read(c, topic, text) { if (topic.endsWith('/online')) return { online: text === 'true' }; const j = json(text); if (!j) return null; return known({ on: j.output, level: pct(j.brightness), watts: num(j.apower ?? j.act_power ?? j.total_act_power), position: num(j.current_pos), kwhTotal: j.aenergy?.total === undefined ? undefined : j.aenergy.total / 1000 }); },
    write(c, s) {
      const [what, n] = (c.part ?? 'switch:0').split(':'); const say = (method, params) => [[`${c.topic}/rpc`, { id: 1, src: 'hub', method, params: { id: +n, ...params } }]];
      if (what === 'switch' && s.on !== undefined) return say('Switch.Set', { on: s.on });
      if (what === 'light' && (s.on !== undefined || s.level !== undefined)) return say('Light.Set', known({ on: s.on ?? (s.level > 0 ? true : undefined), brightness: s.level }));
      if (what === 'cover' && s.position !== undefined) return say('Cover.GoToPosition', { pos: s.position });
      return null;
    },
  },
  /** The smart meter's own radio, through a display that speaks MQTT. */
  meter: {
    hears: (c) => [c.topic],
    read(c, topic, text) { const j = json(text); const e = j?.electricitymeter; const g = j?.gasmeter; const i = (e ?? g)?.energy?.import; if (!e && !g) return null; return known({ watts: e?.power?.value === undefined ? undefined : Math.round(e.power.value * 1000), kwhToday: num(i?.day), kwhTotal: num(i?.cumulative) }); },
    write: () => null,
  },
  /** Anything else that says JSON: `map` is our word to a path in it. */
  plain: {
    hears: (c) => [c.topic],
    read(c, topic, text) { const j = json(text); if (j === null) return null; const at = (path) => path.split('.').reduce((o, k) => (o === undefined || o === null ? undefined : o[k]), j); return known(Object.fromEntries(Object.entries(c.map ?? {}).map(([ours, theirs]) => [ours, at(theirs)]))); },
    write: (c, s) => (c.set ? [[c.set, s]] : null),
  },
};
