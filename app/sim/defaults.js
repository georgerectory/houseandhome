// defaults.js - the rules and scenes a new house starts with.
//
// Few on purpose: people keep simple automations and switch off clever
// ones. Each can be paused from its own card.

const WORKDAYS = [1, 2, 3, 4, 5];

export const SCENES = [
  { id: 'evening', name: 'Evening', note: 'Lamps on low, the bright lights off, blinds down.', then: [
    { target: { kind: 'ceiling_light', level: 'ground' }, set: { on: false } }, { target: { kind: 'lamp' }, set: { on: true, level: 45, kelvin: 2400 } }, { target: { kind: 'strip_light' }, set: { on: true, level: 30 } }, { target: { kind: 'blind' }, set: { position: 0 } }] },
  { id: 'film', name: 'Film', note: 'One lamp, the television on, speakers quiet.', then: [
    { target: { kind: 'ceiling_light', level: 'ground' }, set: { on: false } }, { target: { kind: 'lamp' }, set: { on: true, level: 15, kelvin: 2200 } }, { target: { kind: 'tv' }, set: { on: true } }, { target: { kind: 'speaker' }, set: { playing: false } }] },
  { id: 'bright', name: 'Bright', note: 'Every ceiling light on, for cleaning or finding things.', then: [
    { target: { kind: 'ceiling_light' }, set: { on: true, level: 100, kelvin: 4000 } }, { target: { kind: 'strip_light' }, set: { on: true, level: 100 } }] },
  { id: 'night', name: 'Goodnight', note: 'Everything off, doors locked, alarm set for home.', then: [
    { target: { layer: 'light', kinds: ['ceiling_light', 'lamp', 'strip_light', 'outdoor_light'] }, set: { on: false } }, { target: { kind: 'tv' }, set: { on: false } }, { target: { kind: 'speaker' }, set: { playing: false } }, { target: { kind: 'lock' }, set: { locked: true } }, { target: { kind: 'alarm' }, set: { armed: 'home' } }, { target: { kind: 'radiator' }, set: { target: 16 } }] },
  { id: 'out', name: 'Going out', note: 'Lights and screens off, heating back, doors locked.', then: [
    { target: { layer: 'light', kinds: ['ceiling_light', 'lamp', 'strip_light'] }, set: { on: false } }, { target: { kind: 'tv' }, set: { on: false } }, { target: { kind: 'speaker' }, set: { playing: false } }, { target: { kind: 'fan' }, set: { on: false } }, { target: { kind: 'radiator' }, set: { target: 16 } }, { target: { kind: 'lock' }, set: { locked: true } }] },
];

export const RULES = [
  { id: 'warm-morning', name: 'Warm for the morning', enabled: true, when: [{ type: 'time', at: '06:00', days: WORKDAYS }, { type: 'time', at: '07:15', days: [0, 6] }], if: [{ type: 'home' }], then: [{ target: { kind: 'radiator' }, set: { target: 19.5 } }] },
  { id: 'towels', name: 'Warm towels', enabled: true, when: [{ type: 'time', at: '06:15' }], if: [{ type: 'home' }], then: [{ target: { kind: 'towel_rail' }, set: { on: true } }] },
  { id: 'towels-off', name: 'Towel rails off', enabled: true, when: [{ type: 'time', at: '08:30' }], then: [{ target: { kind: 'towel_rail' }, set: { on: false } }] },
  { id: 'night-back', name: 'Heating back at night', enabled: true, when: [{ type: 'time', at: '22:30' }], then: [{ target: { kind: 'radiator' }, set: { target: 16.5 } }] },
  { id: 'nobody-home', name: 'Nobody home', enabled: true, when: [{ type: 'home', event: 'last_leaves' }], then: [{ type: 'scene', scene: 'out' }, { target: { kind: 'alarm' }, set: { armed: 'away' } }] },
  { id: 'heading-home', name: 'Warm the house on the way home', enabled: true, when: [{ type: 'distance', miles: 5 }], then: [{ target: { kind: 'radiator' }, set: { target: 20 } }] },
  { id: 'porch', name: 'Porch light for arrivals', enabled: true, when: [{ type: 'distance', miles: 1 }], if: [{ type: 'dark' }], then: [{ target: { kind: 'outdoor_light' }, set: { on: true, level: 80 } }] },
  { id: 'outside-dusk', name: 'Outside lights at dusk', enabled: true, when: [{ type: 'sun', event: 'sunset', offset: 15 }], then: [{ target: { kind: 'outdoor_light' }, set: { on: true, level: 60 } }] },
  { id: 'outside-off', name: 'Outside lights off', enabled: true, when: [{ type: 'time', at: '23:15' }], then: [{ target: { kind: 'outdoor_light' }, set: { on: false } }] },
  { id: 'blinds-open', name: 'Blinds up in the morning', enabled: true, when: [{ type: 'time', at: '07:40' }], then: [{ target: { kind: 'blind' }, set: { position: 100 } }] },
  { id: 'blinds-dusk', name: 'Blinds down at dusk', enabled: true, when: [{ type: 'sun', event: 'sunset', offset: 30 }], then: [{ target: { kind: 'blind' }, set: { position: 0 } }] },
  { id: 'dishwasher-late', name: 'Dishwasher after dinner', enabled: true, when: [{ type: 'time', at: '20:15' }], then: [{ target: { kind: 'dishwasher' }, set: { phase: 'running', programme: 'Eco 50' } }] },
  { id: 'washing', name: 'A wash on washing days', enabled: true, when: [{ type: 'time', at: '10:15', days: [2, 4, 6, 0] }], then: [{ target: { kind: 'washer' }, set: { phase: 'running', programme: 'Cotton 40' } }] },
  { id: 'vacuum', name: 'Vacuum while the house is quiet', enabled: true, when: [{ type: 'time', at: '11:00', days: [1, 3, 5] }], then: [{ target: { kind: 'vacuum' }, set: { phase: 'running' } }] },
  { id: 'lock-door', name: 'Lock up behind us', enabled: true, when: [{ type: 'state', target: { kind: 'lock' }, key: 'locked', value: false, forMinutes: 3 }], then: [{ target: { kind: 'lock' }, set: { locked: true } }] },
  { id: 'steam', name: 'Clear the steam', enabled: true, when: [{ type: 'state', target: { kind: 'motion' }, key: 'humidity', op: 'above', value: 68, forMinutes: 2 }], then: [{ target: { kind: 'extractor' }, set: { on: true } }] },
  { id: 'steam-off', name: 'Extractors off when dry', enabled: true, when: [{ type: 'state', target: { kind: 'extractor' }, key: 'on', value: true, forMinutes: 25 }], then: [{ target: { kind: 'extractor' }, set: { on: false } }] },
  { id: 'clean-air', name: 'Clean the air after cooking', enabled: true, when: [{ type: 'time', at: '18:30' }], then: [{ target: { kind: 'purifier' }, set: { on: true, level: 60 } }] },
  { id: 'air-off', name: 'Purifiers down at night', enabled: true, when: [{ type: 'time', at: '22:45' }], then: [{ target: { kind: 'purifier' }, set: { on: true, level: 15 } }] },
  { id: 'leak-shut', name: 'Shut the water off on a leak', enabled: true, when: [{ type: 'state', target: { kind: 'leak' }, key: 'alert', value: true }], then: [{ target: { kind: 'stopcock' }, set: { open: false } }, { type: 'tell', level: 'alarm', text: 'A leak was found, so the water has been shut off at the main stopcock.' }] },
  { id: 'cold-coffee', name: 'Coffee when Alex is close', enabled: false, when: [{ type: 'distance', person: 'alex', miles: 1 }], then: [{ target: { kind: 'coffee' }, set: { on: true } }] },
];
