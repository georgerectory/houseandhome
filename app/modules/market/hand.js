// hand.js - what somebody has just typed and ticked while standing in
// front of a thing. On this device only, and for half a day: a phone
// that locks in a shop must not lose it, and next week's chest of
// drawers must not start with last week's answers.
import { signal } from '../../vendor/ui.js';
import * as prefs from '../../data/prefs.js';
import { now } from '../../data/now.js';

const KEY = 'hh-market-hand'; const KEEP = 12 * 3600e3;
const fresh = (all) => Object.fromEntries(Object.entries(all ?? {}).filter(([, x]) => x && Math.abs(now() - x.at) < KEEP));
const read = () => { try { return fresh(JSON.parse(prefs.get(KEY) ?? '{}')); } catch { return {}; } };
export const held = signal(read());
const save = (all) => { held.value = all; prefs.setJSON(KEY, all); };
export const keep = (id, x) => save({ ...fresh(held.value), [id]: { ...x, at: now() } });
export const drop = (id) => { const all = { ...held.value }; delete all[id]; save(all); };
