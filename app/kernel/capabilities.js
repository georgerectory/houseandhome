// capabilities.js - the vocabulary every device is described in.
//
// A device is a list of capabilities, never a vendor's idea of itself.
// An adapter (simulated, Shelly, Hue, MQTT) translates its own protocol
// to these names; the rules, the screens and the 3D house read nothing
// else. Adding a make of device never touches a screen.

/** Safety classes decide what a command needs before it runs.
 *  benign    lights, music: run it
 *  comfort   heating, blinds: run it, clamp to safe limits
 *  cost      ovens, chargers: run it, say what it costs
 *  security  locks, gates, alarm, cameras: a deliberate hold, logged
 *  safety    smoke, leak, boiler: this system may read, never disable */
export const CLASSES = ['benign', 'comfort', 'cost', 'security', 'safety'];

/** Each capability: the state it holds, and the settings a command may
 *  carry. `clamp` runs on every command, whoever sent it. */
export const CAPABILITIES = {
  onoff: { state: { on: false }, set: { on: 'boolean' } },
  level: { state: { level: 100 }, set: { level: [0, 100] } },
  warmth: { state: { kelvin: 2700 }, set: { kelvin: [1800, 6500] } },
  thermostat: { state: { target: 19, heating: false }, set: { target: [5, 28] } },
  climate: { state: { temp: 19, humidity: 50 } },
  mode: { state: { mode: 'auto' }, set: { mode: 'string' } },
  air: { state: { pm25: 4, co2: 550 } },
  power: { state: { watts: 0 } },
  energy: { state: { kwhToday: 0 } },
  gas: { state: { kw: 0, kwhToday: 0 } },
  flow: { state: { lpm: 0, litresToday: 0 } },
  valve: { state: { open: true }, set: { open: 'boolean' } },
  contact: { state: { open: false } },
  motion: { state: { motion: false, lastMotion: null } },
  lock: { state: { locked: true }, set: { locked: 'boolean' } },
  cover: { state: { position: 100 }, set: { position: [0, 100] } },
  alarm: { state: { armed: 'off', triggered: false }, set: { armed: ['off', 'home', 'away'] } },
  detector: { state: { alert: false } },
  media: { state: { playing: false, title: '', artist: '', volume: 25 }, set: { playing: 'boolean', volume: [0, 100], title: 'string', artist: 'string' } },
  stream: { state: { live: true, recording: false, lastEvent: null }, set: { recording: 'boolean' } },
  cycle: { state: { phase: 'idle', minutesLeft: 0, programme: '' }, set: { programme: 'string', phase: ['idle', 'running'] } },
  battery: { state: { battery: 100 } },
  link: { state: { online: true, rssi: -50, rx: 0, tx: 0, latency: 3 } },
  wan: { state: { up: true, down: 0, upload: 0, latency: 14, capDown: 500, capUp: 70 } },
};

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
  fan: K('Fan', 'heat', ['onoff', 'level', 'power'], 'benign', { watts: 32 }),
  purifier: K('Air purifier', 'heat', ['onoff', 'level', 'air', 'power'], 'benign', { watts: 28 }),
  extractor: K('Extractor', 'heat', ['onoff', 'power'], 'benign', { watts: 24 }),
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

/** What a rule or a scene may do by itself. Everything not listed needs a
 *  person: nothing here can let someone in, start something hot, turn
 *  the water back on, or move a gate. */
const RULE_MAY = {
  lock: (s) => s.locked === true, stopcock: (s) => s.open === false, alarm: (s) => s.armed === 'home' || s.armed === 'away',
  dishwasher: (s) => s.phase === 'idle', washer: (s) => s.phase === 'idle', oven: (s) => s.on === false, kettle: (s) => s.on === false,
  coffee: () => true, charger: () => true, sprinkler: () => true, vacuum: () => true, heater: (s) => s.on === false,
};
export function ruleMay(kind, settings) {
  if (Object.hasOwn(RULE_MAY, kind)) return RULE_MAY[kind](settings);
  return ['benign', 'comfort'].includes(KINDS[kind]?.cls);
}

/** What a long press may do straight away. A lamp and a front door must
 *  never share a gesture, so anything that matters opens its own sheet. */
export const holdable = (kind) => ['benign', 'comfort'].includes(KINDS[kind]?.cls);

/** Fresh state for a kind: every capability's defaults, merged. */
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

/** Is this device doing something right now? The one definition of "on"
 *  that the house, the lists and the counts share. */
export function isActive(device, state) {
  if (!state) return false;
  switch (device.kind) {
    case 'radiator': return !!state.heating;
    case 'blind': return state.position < 100;
    case 'speaker': return !!state.playing;
    case 'dishwasher': case 'washer': case 'vacuum': return state.phase === 'running';
    case 'fridge': return !!state.open;
    case 'lock': return !state.locked;
    case 'contact': return !!state.open;
    case 'motion': case 'camera': case 'doorbell': return !!state.motion;
    case 'smoke': case 'leak': return !!state.alert;
    case 'tap': case 'shower': case 'water_meter': return state.lpm > 0.05;
    case 'gas_meter': return state.kw > 0.05;
    case 'stopcock': return !state.open;
    case 'router': case 'access_point': case 'hub': case 'nas': return !!state.online;
    case 'alarm': return state.armed !== 'off';
    case 'sprinkler': return state.lpm > 0;
    case 'gate': case 'garage': return state.position > 0;
    case 'elec_meter': return true;
    default: return !!state.on;
  }
}

/** The one thing a long press does, or null when there is nothing to
 *  switch. Returns the settings to send and the words for the button. */
export function primaryAction(device, state) {
  const s = state ?? {};
  switch (device.kind) {
    case 'lock': return s.locked ? { settings: { locked: false }, label: 'Unlock' } : { settings: { locked: true }, label: 'Lock' };
    case 'blind': return s.position < 50 ? { settings: { position: 100 }, label: 'Open' } : { settings: { position: 0 }, label: 'Close' };
    case 'gate': case 'garage': return s.position > 0 ? { settings: { position: 0 }, label: 'Close' } : { settings: { position: 100 }, label: 'Open' };
    case 'speaker': return s.playing ? { settings: { playing: false }, label: 'Pause' } : { settings: { playing: true }, label: 'Play' };
    case 'stopcock': return s.open ? { settings: { open: false }, label: 'Shut off water' } : { settings: { open: true }, label: 'Turn water on' };
    case 'alarm': return s.armed === 'off' ? { settings: { armed: 'home' }, label: 'Arm at home' } : { settings: { armed: 'off' }, label: 'Disarm' };
    case 'dishwasher': case 'washer': case 'vacuum':
      return s.phase === 'running' ? { settings: { phase: 'idle' }, label: 'Stop' } : { settings: { phase: 'running' }, label: 'Start' };
    default:
      if (!KINDS[device.kind]?.caps.includes('onoff')) return null;
      if (device.kind === 'boiler' || device.kind === 'hob') return null;
      return s.on ? { settings: { on: false }, label: 'Turn off' } : { settings: { on: true }, label: 'Turn on' };
  }
}

/** One short line saying what a device is doing, for lists and labels. */
export function describe(device, state) {
  const s = state ?? {};
  // A device that has never been heard from is not "locked" or "clear".
  if (s.heard === null) return 'Not heard from';
  const w = s.watts >= 1000 ? `${(s.watts / 1000).toFixed(1)} kW` : `${Math.round(s.watts ?? 0)} W`;
  switch (device.kind) {
    case 'ceiling_light': case 'lamp': case 'strip_light': case 'outdoor_light': return s.on ? `On, ${Math.round(s.level)}%` : 'Off';
    case 'radiator': return `${s.temp?.toFixed(1)}\u00b0, set to ${s.target}\u00b0`;
    case 'aircon': return s.on ? `${s.mode}, ${s.target}\u00b0, ${w}` : 'Off';
    case 'boiler': return s.kw > 0.05 ? `Firing, ${s.kw.toFixed(1)} kW` : 'Standing by';
    case 'fan': case 'purifier': return s.on ? `On, ${Math.round(s.level)}%` : 'Off';
    case 'speaker': return s.playing ? `${s.title || 'Playing'}, volume ${Math.round(s.volume)}` : 'Quiet';
    case 'dishwasher': case 'washer': case 'vacuum':
      return s.phase === 'running' ? `${s.programme || 'Running'}, ${Math.max(1, Math.round(s.minutesLeft))} min left` : 'Idle';
    case 'fridge': return `${s.temp?.toFixed(1)}\u00b0${s.open ? ', door open' : ''}`;
    case 'elec_meter': return `${w}, ${s.kwhToday?.toFixed(1)} kWh today`;
    case 'gas_meter': return `${s.kw?.toFixed(1)} kW, ${s.kwhToday?.toFixed(1)} kWh today`;
    case 'water_meter': return `${s.lpm?.toFixed(1)} L/min, ${Math.round(s.litresToday)} L today`;
    case 'tap': case 'shower': return s.lpm > 0.05 ? `Running, ${s.lpm.toFixed(1)} L/min` : 'Off';
    case 'router': return s.up ? `${Math.round(s.down)} Mb/s down, ${Math.round(s.latency)} ms` : 'No internet';
    case 'access_point': case 'hub': case 'nas': return s.online ? `Online, ${Math.round(s.latency)} ms` : 'Offline';
    case 'camera': case 'doorbell': return s.motion ? 'Movement now' : 'Watching';
    case 'lock': return s.locked ? 'Locked' : 'Unlocked';
    case 'contact': return s.open ? 'Open' : 'Closed';
    case 'motion': return `${s.motion ? 'Movement' : 'Still'}, ${s.temp?.toFixed(1)}\u00b0, ${Math.round(s.humidity)}%`;
    case 'smoke': case 'leak': return s.alert ? 'Alarm' : `Clear, battery ${Math.round(s.battery)}%`;
    case 'alarm': return s.triggered ? 'Triggered' : { off: 'Off', home: 'Armed, home', away: 'Armed, away' }[s.armed];
    case 'blind': return s.position >= 100 ? 'Open' : s.position <= 0 ? 'Closed' : `${Math.round(s.position)}% open`;
    case 'gate': case 'garage': return s.position > 0 ? 'Open' : 'Closed';
    case 'stopcock': return s.open ? 'Water on' : 'Water shut off';
    case 'sprinkler': return s.lpm > 0 ? 'Watering' : 'Off';
    default: return s.on ? `On, ${w}` : 'Off';
  }
}
