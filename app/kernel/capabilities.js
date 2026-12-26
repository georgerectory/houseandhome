// capabilities.js - the vocabulary every device is described in.
//
// A device is a list of capabilities, never a vendor's idea of itself.
// An adapter (simulated, Shelly, Hue, MQTT) translates its own protocol
// to these names; the rules, the screens and the 3D house read nothing
// else. Adding a make of device never touches a screen.

// A kind's safety class decides what a command needs before it runs.
//   benign    lights, music: run it
//   comfort   heating, blinds: run it, clamp to safe limits
//   cost      ovens, chargers: run it, say what it costs
//   security  locks, gates, alarm, cameras: a deliberate hold, logged
//   safety    smoke, leak, boiler: this system may read, never disable

/** Each capability: the state it holds, and the settings a command may
 *  carry. `clamp` runs on every command, whoever sent it.
 *
 *  Every reading starts null: not known, because no device has said. A
 *  made-up 19 degrees looks exactly like a real one. Only words that are
 *  allowed to be empty start as something else. */
export const CAPABILITIES = {
  onoff: { state: { on: null }, set: { on: 'boolean' } },
  level: { state: { level: null }, set: { level: [0, 100] } },
  warmth: { state: { kelvin: null }, set: { kelvin: [1800, 6500] } },
  thermostat: { state: { target: null, heating: null }, set: { target: [5, 28] } },
  climate: { state: { temp: null, humidity: null } },
  mode: { state: { mode: null }, set: { mode: 'string' } },
  air: { state: { pm25: null, co2: null } },
  power: { state: { watts: null } },
  energy: { state: { kwhToday: null } },
  gas: { state: { kw: null, kwhToday: null } },
  flow: { state: { lpm: null, litresToday: null } },
  valve: { state: { open: null }, set: { open: 'boolean' } },
  contact: { state: { open: null } },
  motion: { state: { motion: null, lastMotion: null } },
  lock: { state: { locked: null }, set: { locked: 'boolean' } },
  cover: { state: { position: null }, set: { position: [0, 100] } },
  alarm: { state: { armed: null, triggered: null }, set: { armed: ['off', 'home', 'away'] } },
  detector: { state: { alert: null } },
  media: { state: { playing: null, title: '', artist: '', volume: null }, set: { playing: 'boolean', volume: [0, 100], title: 'string', artist: 'string' } },
  stream: { state: { live: null, recording: null, lastEvent: null }, set: { recording: 'boolean' } },
  cycle: { state: { phase: null, minutesLeft: null, programme: '' }, set: { programme: 'string', phase: ['idle', 'running'] } },
  battery: { state: { battery: null } },
  link: { state: { online: null, rssi: null, rx: null, tx: null, latency: null } },
  wan: { state: { up: null, down: null, upload: null, latency: null, capDown: null, capUp: null } },
};
/** Whether a device has ever said this. Nought and false are answers. */
export const known = (v) => v !== null && v !== undefined;

/** Kinds of device: what they are called, what they can do, how a command
 *  is treated, what they draw, and the layer of the house they sit on. */
const K = (label, layer, caps, cls = 'benign', extra = {}) => ({ label, layer, caps, cls, ...extra });
export const KINDS = {
  ceiling_light: K('Ceiling light', 'light', ['onoff', 'level', 'warmth', 'power'], 'benign', { watts: 11 }),
  lamp: K('Lamp', 'light', ['onoff', 'level', 'warmth', 'power'], 'benign', { watts: 7 }),
  strip_light: K('Worktop lights', 'light', ['onoff', 'level', 'warmth', 'power'], 'benign', { watts: 14 }),
  outdoor_light: K('Outside light', 'light', ['onoff', 'level', 'power'], 'benign', { watts: 9 }),
  blind: K('Blind', 'light', ['cover', 'battery'], 'comfort'),
  radiator: K('Radiator', 'heat', ['thermostat', 'climate', 'battery'], 'comfort'),
  towel_rail: K('Towel rail', 'heat', ['onoff', 'power'], 'comfort', { watts: 150 }),
  boiler: K('Boiler', 'heat', ['onoff', 'gas', 'power'], 'safety', { watts: 85 }),
  aircon: K('Air conditioner', 'heat', ['onoff', 'thermostat', 'mode', 'power'], 'comfort', { watts: 780 }),
  heater: K('Electric heater', 'heat', ['onoff', 'power'], 'cost', { watts: 1500 }),
  fan: K('Fan', 'heat', ['onoff', 'level', 'power'], 'benign', { watts: 32, tint: 'air' }),
  purifier: K('Air purifier', 'heat', ['onoff', 'level', 'air', 'power'], 'benign', { watts: 28, tint: 'air' }),
  extractor: K('Extractor', 'heat', ['onoff', 'power'], 'benign', { watts: 24, tint: 'air' }),
  speaker: K('Speaker', 'sound', ['media', 'power'], 'benign', { watts: 8 }),
  tv: K('Television', 'sound', ['onoff', 'media', 'power'], 'benign', { watts: 95 }),
  fridge: K('Fridge-freezer', 'power', ['climate', 'contact', 'power'], 'safety', { watts: 90 }),
  oven: K('Oven', 'power', ['onoff', 'cycle', 'power'], 'cost', { watts: 2200 }),
  hob: K('Hob', 'power', ['onoff', 'power'], 'safety', { watts: 1800 }),
  dishwasher: K('Dishwasher', 'power', ['cycle', 'power'], 'cost', { watts: 1200 }),
  washer: K('Washing machine', 'power', ['cycle', 'power'], 'cost', { watts: 1100 }),
  kettle: K('Kettle', 'power', ['onoff', 'power'], 'cost', { watts: 2800 }),
  coffee: K('Coffee machine', 'power', ['onoff', 'cycle', 'power'], 'cost', { watts: 1350 }),
  computer: K('Computer', 'power', ['onoff', 'power', 'link'], 'benign', { watts: 160 }),
  vacuum: K('Robot vacuum', 'power', ['cycle', 'battery', 'link'], 'benign', { watts: 30 }),
  elec_meter: K('Electricity meter', 'power', ['power', 'energy'], 'safety'),
  gas_meter: K('Gas meter', 'heat', ['gas'], 'safety'),
  water_meter: K('Water meter', 'water', ['flow'], 'safety'),
  stopcock: K('Stopcock', 'water', ['valve'], 'security'),
  leak: K('Leak sensor', 'water', ['detector', 'battery'], 'safety'),
  tap: K('Tap', 'water', ['flow'], 'safety'),
  shower: K('Shower', 'water', ['flow'], 'safety'),
  router: K('Router', 'network', ['wan', 'link', 'power'], 'security', { watts: 14 }),
  access_point: K('Access point', 'network', ['link', 'power'], 'security', { watts: 9 }),
  hub: K('House hub', 'network', ['link', 'power'], 'security', { watts: 8 }),
  nas: K('File store', 'network', ['link', 'power'], 'security', { watts: 22 }),
  doorbell: K('Doorbell', 'security', ['stream', 'motion', 'link'], 'security'),
  camera: K('Camera', 'security', ['stream', 'motion', 'link', 'power'], 'security', { watts: 6 }),
  lock: K('Door lock', 'security', ['lock', 'battery'], 'security'),
  contact: K('Door sensor', 'security', ['contact', 'battery'], 'safety'),
  motion: K('Room sensor', 'security', ['motion', 'climate', 'battery'], 'safety'),
  smoke: K('Smoke alarm', 'security', ['detector', 'battery'], 'safety'),
  alarm: K('Alarm', 'security', ['alarm'], 'security'),
  gate: K('Gate', 'security', ['cover', 'link'], 'security'),
  garage: K('Garage door', 'security', ['cover', 'link'], 'security'),
  charger: K('Car charger', 'power', ['onoff', 'power', 'energy'], 'cost', { watts: 7200 }),
  solar: K('Solar panels', 'power', ['power', 'energy'], 'safety'),
  home_battery: K('Home battery', 'power', ['battery', 'power', 'mode'], 'cost'),
  sprinkler: K('Garden watering', 'water', ['valve', 'flow'], 'cost'),
};

/** What a rule or a scene may do by itself: these settings, at these
 *  values, and nothing sent along with them. Everything else that matters
 *  needs a person. Nothing here can let someone in, start something hot,
 *  turn the water back on, move a gate, or ease the alarm. */
const RULE_MAY = {
  lock: { locked: [true] }, stopcock: { open: [false] }, alarm: { armed: ['home', 'away'] },
  dishwasher: { phase: ['idle'] }, washer: { phase: ['idle'] }, oven: { on: [false], phase: ['idle'] }, kettle: { on: [false] }, heater: { on: [false] },
  coffee: true, charger: true, sprinkler: true, vacuum: true,
};
const GUARD = { off: 0, home: 1, away: 2 };
/** `state` is what the device says now. Without it, the answer is whether
 *  a rule could ever do this; with it, whether it may at this moment. */
export function ruleMay(kind, settings, state) {
  if (!Object.hasOwn(RULE_MAY, kind)) return ['benign', 'comfort'].includes(KINDS[kind]?.cls);
  const may = RULE_MAY[kind]; if (may === true) return true;
  const set = Object.entries(settings); if (!set.length || !set.every(([k, v]) => Object.hasOwn(may, k) && may[k].includes(v))) return false;
  // Out to in switches off the sensors indoors, so it counts as easing.
  // An alarm that has not said how it is set is taken to be fully set.
  return kind !== 'alarm' || state === undefined || GUARD[settings.armed] >= (GUARD[state?.armed] ?? 2);
}

/** What a long press may do straight away. A lamp and a front door must
 *  never share a gesture, so anything that matters opens its own sheet. */
export const holdable = (kind) => ['benign', 'comfort'].includes(KINDS[kind]?.cls);

/** Fresh state for a kind: every capability's readings, none known yet. */
export function initialState(kind) {
  const state = {};
  for (const c of KINDS[kind]?.caps ?? []) Object.assign(state, structuredClone(CAPABILITIES[c].state));
  return state;
}

/**
 * Check a command's settings against the device's capabilities.
 * Returns the settings that apply, numbers clamped to their range, or a
 * reason to refuse. An unknown setting is refused, never dropped: a rule
 * with a typing error must be seen to fail.
 */
export function checkSettings(kind, settings) {
  const caps = KINDS[kind]?.caps;
  if (!caps) return { error: `unknown kind of device: ${kind}` };
  const out = {};
  for (const [key, value] of Object.entries(settings ?? {})) {
    const holder = caps.find((c) => CAPABILITIES[c].set && Object.hasOwn(CAPABILITIES[c].set, key));
    const rule = holder ? CAPABILITIES[holder].set[key] : undefined;
    if (rule === undefined) return { error: `${KINDS[kind].label} cannot set ${key}` };
    if (rule === 'boolean') {
      if (typeof value !== 'boolean') return { error: `${key} must be true or false` };
      out[key] = value;
    } else if (rule === 'string') {
      out[key] = String(value).slice(0, 80);
    } else if (typeof rule[0] === 'number') {
      if (!Number.isFinite(value)) return { error: `${key} must be a number` };
      out[key] = Math.min(rule[1], Math.max(rule[0], value));
    } else {
      if (!rule.includes(value)) return { error: `${key} must be one of ${rule.join(', ')}` };
      out[key] = value;
    }
  }
  if (!Object.keys(out).length) return { error: 'nothing to set' };
  return { settings: out };
}

/** The colour a kind is drawn in: its layer's, unless it has its own. */
export const tintOf = (kind) => KINDS[kind].tint ?? KINDS[kind].layer;
/** Is this device doing something right now: yes, no, or null when it has
 *  not said. The one definition of "on" that the house, the lists and the
 *  counts share. */
export function activity(device, state) {
  const s = state ?? {}; const when = (v, test = Boolean) => (known(v) ? test(v) : null);
  switch (device.kind) {
    case 'radiator': return when(s.heating);
    case 'blind': return when(s.position, (p) => p < 100);
    case 'speaker': return when(s.playing);
    case 'dishwasher': case 'washer': case 'vacuum': return when(s.phase, (p) => p === 'running');
    case 'fridge': case 'contact': return when(s.open);
    case 'lock': return when(s.locked, (l) => !l);
    case 'motion': case 'camera': case 'doorbell': return when(s.motion);
    case 'smoke': case 'leak': return when(s.alert);
    case 'tap': case 'shower': case 'water_meter': return when(s.lpm, (l) => l > 0.05);
    case 'gas_meter': return when(s.kw, (k) => k > 0.05);
    case 'stopcock': return when(s.open, (o) => !o);
    case 'router': case 'access_point': case 'hub': case 'nas': return when(s.online);
    case 'alarm': return when(s.armed, (a) => a !== 'off');
    case 'sprinkler': return when(s.lpm, (l) => l > 0);
    case 'gate': case 'garage': return when(s.position, (p) => p > 0);
    case 'elec_meter': return when(s.watts, () => true);
    default: return when(s.on);
  }
}
export const isActive = (device, state) => activity(device, state) === true;

/** The one thing a long press does, or null when there is nothing to
 *  switch. Returns the settings to send and the words for the button.
 *  Where the state is not known, the safe way is the one offered. */
export function primaryAction(device, state) {
  const s = state ?? {};
  switch (device.kind) {
    case 'lock': return s.locked ? { settings: { locked: false }, label: 'Unlock' } : { settings: { locked: true }, label: 'Lock' };
    case 'blind': return known(s.position) && s.position < 50 ? { settings: { position: 100 }, label: 'Raise' } : { settings: { position: 0 }, label: 'Lower' };
    case 'gate': case 'garage': return s.position === 0 ? { settings: { position: 100 }, label: 'Open' } : { settings: { position: 0 }, label: 'Close' };
    case 'speaker': return s.playing ? { settings: { playing: false }, label: 'Pause' } : { settings: { playing: true }, label: 'Play' };
    case 'stopcock': return s.open === false ? { settings: { open: true }, label: 'Turn water on' } : { settings: { open: false }, label: 'Shut off water' };
    case 'alarm': return s.armed === 'home' || s.armed === 'away' ? { settings: { armed: 'off' }, label: 'Disarm' } : { settings: { armed: 'home' }, label: 'Arm at home' };
    case 'dishwasher': case 'washer': case 'vacuum':
      return known(s.phase) && s.phase !== 'running' ? { settings: { phase: 'running' }, label: 'Start' } : { settings: { phase: 'idle' }, label: 'Stop' };
    default:
      if (!KINDS[device.kind]?.caps.includes('onoff')) return null;
      if (device.kind === 'boiler' || device.kind === 'hob') return null;
      return s.on ?? KINDS[device.kind].cls === 'cost' ? { settings: { on: false }, label: 'Turn off' } : { settings: { on: true }, label: 'Turn on' };
  }
}

/** What stands wherever a reading would, until there is one. */
export const NOT_KNOWN = 'Not known';

/** One short line saying what a device is doing, for lists and labels.
 *  Whatever it has not said is left out; if that is everything, it says so. */
export function describe(device, state) {
  const s = state ?? {};
  // A device never heard from is not "locked" or "clear", and what one
  // that has gone quiet last said is not what it is now.
  if (s.heard === null) return NOT_KNOWN; if (s.online === false) return 'Not answering';
  const as = (v, say) => (known(v) ? say(v) : null); const all = (...parts) => parts.filter(Boolean).join(', ') || NOT_KNOWN;
  const yes = (v, on, off) => (known(v) ? (v ? on : off) : null); const one = (v, on, off) => yes(v, on, off) ?? NOT_KNOWN;
  const w = as(s.watts, (x) => (x >= 1000 ? `${(x / 1000).toFixed(1)} kW` : `${Math.round(x)} W`)); const ms = as(s.latency, (x) => `${Math.round(x)} ms`);
  const level = as(s.level, (x) => `${Math.round(x)}%`); const temp = as(s.temp, (x) => `${x.toFixed(1)}\u00b0`);
  const running = (...more) => (known(s.on) ? (s.on ? all('On', ...more) : 'Off') : NOT_KNOWN);
  switch (device.kind) {
    case 'ceiling_light': case 'lamp': case 'strip_light': case 'outdoor_light': case 'fan': case 'purifier': return running(level);
    case 'radiator': return all(temp, as(s.target, (x) => `${temp ? 'set' : 'Set'} to ${x}\u00b0`));
    case 'aircon': return s.on ? all(s.mode, as(s.target, (x) => `${x}\u00b0`), w) : one(s.on, 'On', 'Off');
    case 'boiler': return as(s.kw, (x) => (x > 0.05 ? `Firing, ${x.toFixed(1)} kW` : 'Standing by')) ?? NOT_KNOWN;
    case 'speaker': return s.playing ? all(s.title || 'Playing', as(s.volume, (x) => `volume ${Math.round(x)}`)) : one(s.playing, 'Playing', 'Quiet');
    case 'dishwasher': case 'washer': case 'vacuum':
      return s.phase === 'running' ? all(s.programme || 'Running', as(s.minutesLeft, (x) => `${Math.max(1, Math.round(x))} min left`)) : one(s.phase, 'Idle', 'Idle');
    case 'fridge': return temp ? all(temp, s.open && 'door open') : one(s.open, 'Door open', 'Door shut');
    case 'elec_meter': return all(w, as(s.kwhToday, (x) => `${x.toFixed(1)} kWh today`));
    case 'gas_meter': return all(as(s.kw, (x) => `${x.toFixed(1)} kW`), as(s.kwhToday, (x) => `${x.toFixed(1)} kWh today`));
    case 'water_meter': return all(as(s.lpm, (x) => `${x.toFixed(1)} L/min`), as(s.litresToday, (x) => `${Math.round(x)} L today`));
    case 'tap': case 'shower': return as(s.lpm, (x) => (x > 0.05 ? `Running, ${x.toFixed(1)} L/min` : 'Off')) ?? NOT_KNOWN;
    case 'router': return s.up ? all(as(s.down, (x) => `${Math.round(x)} Mb/s down`) ?? 'Online', ms) : one(s.up, 'Online', 'No internet');
    case 'access_point': case 'hub': case 'nas': return s.online ? all('Online', ms) : one(s.online, 'Online', NOT_KNOWN);
    case 'camera': case 'doorbell': return yes(s.motion, 'Movement now', 'Watching') ?? one(s.online, 'Online', NOT_KNOWN);
    case 'lock': return one(s.locked, 'Locked', 'Unlocked');
    case 'contact': return one(s.open, 'Open', 'Closed');
    case 'motion': return all(yes(s.motion, 'Movement', 'Still'), temp, as(s.humidity, (x) => `${Math.round(x)}%`));
    case 'smoke': case 'leak': return s.alert === false ? all('Clear', as(s.battery, (x) => `battery ${Math.round(x)}%`)) : one(s.alert, 'Alarm', 'Clear');
    case 'alarm': return s.triggered ? 'Triggered' : { off: 'Off', home: 'Armed, home', away: 'Armed, away' }[s.armed] ?? NOT_KNOWN;
    case 'blind': return as(s.position, (x) => (x >= 100 ? 'Up' : x <= 0 ? 'Down' : `${Math.round(x)}% open`)) ?? NOT_KNOWN;
    case 'gate': case 'garage': return as(s.position, (x) => (x > 0 ? 'Open' : 'Closed')) ?? NOT_KNOWN;
    case 'stopcock': return one(s.open, 'Water on', 'Water shut off');
    case 'sprinkler': return as(s.lpm, (x) => (x > 0 ? 'Watering' : 'Off')) ?? NOT_KNOWN;
    default: return running(w);
  }
}
