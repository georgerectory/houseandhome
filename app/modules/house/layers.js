// layers.js - what each layer of the drawing shows, worked out from the
// running house. Returns plain lists; the drawing knows no devices.
import { KINDS, tintOf, isActive, known, describe, NOT_KNOWN } from '../../kernel/capabilities.js';
import { KIND_ICON } from '../../ui/icons.js';
import { rects } from '../../kernel/places.js';
import { roomNeed } from '../../domain/chores.js';
import { rows, today } from '../../data/store.js';

export const LAYERS = [
  { id: 'all', label: 'Everything', icon: 'house' }, { id: 'light', page: 'lights', label: 'Lights', icon: 'lights', tint: 'light' }, { id: 'heat', page: 'climate', label: 'Warmth', icon: 'climate', tint: 'heat' }, { id: 'power', page: 'energy', label: 'Power', icon: 'energy', tint: 'power' }, { id: 'water', page: 'energy', label: 'Water', icon: 'water', tint: 'water' },
  { id: 'network', page: 'network', label: 'Wi-Fi', icon: 'network', tint: 'network' }, { id: 'security', page: 'security', label: 'Security', icon: 'security', tint: 'security' }, { id: 'sound', page: 'sound', label: 'Sound', icon: 'sound', tint: 'sound' }, { id: 'clean', page: 'chores', label: 'Cleaning', icon: 'chores', tint: 'clean' },
];
/** Working is their usual state, so it is not drawn as news. */
const STEADY = new Set(['router', 'access_point', 'hub', 'nas', 'elec_meter']);
const SPIN = { fan: 9, extractor: 7, washer: 5 };
const LIGHTS = new Set(['ceiling_light', 'lamp', 'strip_light', 'outdoor_light']);
/** A lamp's own colour, from its warmth in kelvin: an ordinary lamp's
 *  when it has not said. */
export const glowOf = (k) => (!known(k) ? '#ffcf7d' : k < 2500 ? '#ffb347' : k < 3300 ? '#ffcf7d' : k < 4500 ? '#ffeccb' : '#dbe9ff');
const mix = (a, b, k) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const [x, y] = [p(a), p(b)]; return `#${x.map((v, i) => Math.round(v + (y[i] - v) * Math.min(1, Math.max(0, k))).toString(16).padStart(2, '0')).join('')}`; };
export const warmthColour = (t, C) => (t < 18 ? mix(C.water, C.lamp, (t - 14) / 4) : mix(C.lamp, C.heat, (t - 18) / 4));

/** How a system is, in a word or a figure: the answer somebody opens the
 *  list for, never how many things are in it. */
export function howIs(layer, house, state) {
  const all = house.devices.filter((d) => d.status === 'in_use' && KINDS[d.kind].layer === layer); if (!all.length) return 'Nothing fitted'; const of = (...kinds) => all.filter((d) => kinds.includes(d.kind));
  const said = (key, list = all) => list.filter((d) => state(d.id)?.online !== false && known(state(d.id)?.[key])).map((d) => state(d.id)[key]); const fig = (v, say) => (v === undefined ? NOT_KNOWN : say(v));
  if (said('alert').some(Boolean) || said('triggered').some(Boolean)) return layer === 'water' ? 'Leak' : 'Alarm';
  if (layer === 'light') { const lamps = of(...LIGHTS); if (!lamps.length) return 'Nothing fitted'; const on = said('on', lamps); const n = on.filter(Boolean).length; return n ? `${n} on` : on.length === lamps.length ? 'All off' : NOT_KNOWN; }
  if (layer === 'heat') { const t = said('temp', of('radiator')); return t.length ? `${(t.reduce((a, x) => a + x, 0) / t.length).toFixed(1)}\u00b0` : NOT_KNOWN; }
  if (layer === 'power') return fig(said('watts', of('elec_meter'))[0], (w) => (w >= 1000 ? `${(w / 1000).toFixed(1)} kW` : `${Math.round(w)} W`));
  if (layer === 'water') return said('open', of('stopcock'))[0] === false ? 'Shut off' : fig(said('lpm', of('water_meter'))[0], (x) => (x > 0.05 ? `${x.toFixed(1)} L/min` : 'None in use'));
  if (layer === 'network') return fig(said('up', of('router'))[0], (up) => (up ? 'Online' : 'No internet'));
  if (layer === 'sound') { const on = [...said('playing', of('speaker')), ...said('on', of('tv'))]; return on.some(Boolean) ? 'Playing' : on.length === all.length ? 'Quiet' : NOT_KNOWN; }
  if (layer === 'security') { const doors = said('open', of('contact')); const locks = said('locked', of('lock')); if (doors.some(Boolean)) return 'Open'; if (locks.includes(false)) return 'Unlocked'; const n = of('contact', 'lock').length; return !n || doors.length + locks.length < n ? NOT_KNOWN : locks.length ? 'Locked' : 'Shut'; }
  return null;
}

/** Every device as the drawing wants it: what it is, where, and how it
 *  looks now. `room` is the one being looked into, where nothing is left
 *  out for belonging to another layer. */
export function thingsOn(layer, house, state, C, { room = null } = {}) {
  return house.devices.map((d) => {
    const s = state(d.id); const k = KINDS[d.kind]; const fitted = d.status === 'in_use'; const on = fitted && isActive(d, s); const alert = !!s?.alert || !!s?.triggered || (d.kind === 'router' && s?.up === false); const lit = LIGHTS.has(d.kind); const mine = layer !== 'all' && k.layer === layer; const here = room && d.room === room;
    const show = mine || alert ? 'full' : layer === 'all' ? (fitted || here ? 'full' : 'none') : here ? 'faint' : 'none';
    // On its own layer a router that is working is not news: only what
    // has changed from the usual is filled in.
    const busy = alert || (d.kind === 'boiler' ? (s?.kw ?? 0) > 0.05 : on && d.kind !== 'blind' && (!STEADY.has(d.kind) || layer === 'network')); const colour = alert ? C.alarm : lit ? glowOf(s?.kelvin) : C[tintOf(d.kind)] ?? C.lamp;
    return { id: d.id, name: d.name, kind: d.kind, room: d.room, level: d.level, x: d.x, y: d.y, h: d.h, facing: d.facing, width: d.width, icon: KIND_ICON[d.kind] ?? 'info', says: fitted ? describe(d, s) : 'Not fitted', show, mark: mine || alert, on: busy, off: !fitted, lit, level01: lit ? (s?.level ?? 100) / 100 : 1, spin: SPIN[d.kind] ?? 0, colour, glow: lit && on && ['all', 'light'].includes(layer) ? 0.35 + 0.65 * ((s.level ?? 100) / 100) : 0, glowColour: glowOf(s?.kelvin), ...(d.kind === 'blind' ? { drop: known(s?.position) ? 1 - s.position / 100 : 0.12 } : {}), ...(d.kind === 'home_battery' ? { fill: (s?.battery ?? 0) / 100 } : {}) };
  });
}

export function roomsOn(layer, house, building, state, C) {
  const out = {};
  if (layer === 'clean') { const need = roomNeed(rows('chores'), rows('chore_logs'), today(), building); for (const r of building.rooms) out[r.id] = { colour: C.clean, a: 0.08 + 0.5 * (need[r.id] ?? 0) }; return out; }
  for (const r of building.rooms) {
    if (layer === 'heat') { const c = house.roomClimate(r.id); if (c) out[r.id] = known(c.temp) ? { colour: warmthColour(c.temp, C), a: 0.42, text: `${c.temp.toFixed(1)}\u00b0` } : { colour: C.line, a: 0, text: 'Not known' }; continue; }
    if (layer === 'power') { const said = house.devices.filter((d) => d.room === r.id && d.status === 'in_use' && KINDS[d.kind].caps.includes('power')).map((d) => state(d.id)?.watts); const read = said.filter(known); if (said.length && !read.length) { out[r.id] = { colour: C.line, a: 0, text: 'Not known' }; continue; } const w = read.reduce((a, x) => a + x, 0); out[r.id] = { colour: C.power, a: Math.min(0.5, Math.sqrt(w) / 90), text: w >= 1000 ? `${(w / 1000).toFixed(1)} kW` : `${Math.round(w)} W` }; continue; }
    if (layer === 'security') { const m = house.devices.find((d) => d.room === r.id && d.kind === 'motion'); out[r.id] = { colour: C.security, a: m && state(m.id)?.motion ? 0.34 : 0 }; continue; }
    if (layer === 'sound') { const p = house.devices.some((d) => d.room === r.id && KINDS[d.kind].layer === 'sound' && d.status === 'in_use' && isActive(d, state(d.id))); out[r.id] = { colour: C.sound, a: p ? 0.32 : 0 }; continue; }
    if (layer === 'all' || layer === 'light') { const l = house.devices.filter((d) => d.room === r.id && LIGHTS.has(d.kind) && isActive(d, state(d.id))); const k = Math.min(1, l.reduce((a, d) => a + ((state(d.id).level ?? 100) / 100) * (d.kind === 'ceiling_light' ? 0.75 : 0.4), 0)); out[r.id] = { colour: l.length ? glowOf(state(l[0].id).kelvin) : C.lamp, a: k * (C.dark ? 0.3 : 0.55), lit: l.length ? glowOf(state(l[0].id).kelvin) : null }; }
  }
  return out;
}

export function runsOn(layer, house, state, C) {
  const one = (k) => house.devices.find((d) => d.kind === k && d.status === 'in_use'); const using = (f) => house.devices.filter((d) => d.status === 'in_use' && f(d, state(d.id)));
  if (layer === 'power') { const m = one('elec_meter'); return m ? using((d, s) => d !== m && (s?.watts ?? 0) > 12).map((d) => ({ from: m, to: d, on: true, colour: C.power, speed: 0.8 + Math.min(3, state(d.id).watts / 700) })) : []; }
  if (layer === 'heat') { const b = one('boiler'); return b ? using((d, s) => d.kind === 'radiator' && s.heating).map((d) => ({ from: b, to: d, on: true, colour: C.heat, speed: 1.1 })) : []; }
  if (layer === 'water') { const m = one('water_meter'); return m ? using((d, s) => ['tap', 'shower', 'washer', 'dishwasher'].includes(d.kind) && ((s.lpm ?? 0) > 0.05)).map((d) => ({ from: m, to: d, on: true, colour: C.water, speed: 1.6 })) : []; }
  if (layer === 'network') { const r = one('router'); if (!r) return []; return [...using((d) => d.kind === 'access_point').map((d) => ({ from: r, to: d, on: true, colour: C.network, speed: 2.4 })), ...using((d, s) => d.wifi && s?.via && house.device(s.via) && (s.rx > 0.05 || s.tx > 0.4)).map((d) => ({ from: house.device(state(d.id).via), to: d, on: true, colour: C.network, speed: 1 + Math.min(3, (state(d.id).rx ?? 0) / 6) }))]; }
  return [];
}

/** Wi-Fi strength at one spot, in dBm: distance, and 9 dB a floor. */
export const signalAt = (aps, x, y, level) => Math.max(...aps.map((a) => -34 - Math.hypot(a.x - x, a.y - y) * 3.4 - (a.level === level ? 0 : 9)));

/** Wi-Fi strength over every floor, in half-metre squares. The same sum
 *  the simulator uses: distance, and 9 dB for each floor between. */
export function wifiField(house, building, C) {
  const aps = house.devices.filter((d) => ['router', 'access_point'].includes(d.kind) && d.status === 'in_use'); const out = []; const step = 0.45;
  for (const r of building.rooms) for (const [x1, y1, x2, y2] of rects(r)) { const nx = Math.max(1, Math.round((x2 - x1) / step)); const ny = Math.max(1, Math.round((y2 - y1) / step)); const w = (x2 - x1) / nx; const h = (y2 - y1) / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = x1 + (i + 0.5) * w; const y = y1 + (j + 0.5) * h; const db = signalAt(aps, x, y, r.level); const good = Math.min(1, Math.max(0, (db + 72) / 34)); out.push([x1 + i * w, y1 + j * h, x1 + (i + 1) * w, y1 + (j + 1) * h, r.level, mix(C.works, C.network, good * 1.5), 0.14 + 0.36 * Math.abs(good - 0.25)]); } }
  return out;
}
