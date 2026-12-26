// sums.js - what is on the network, how well each thing hears it, and
// when the internet was away.
import { MIN, DAY } from '../../kernel/time.js';
import { rects } from '../../kernel/places.js';
import { signalAt } from '../house/layers.js';

export const boxes = (house) => house.devices.filter((d) => ['router', 'access_point'].includes(d.kind) && d.status === 'in_use');
/** Under -67 dBm video starts to suffer; under -75 it drops out. */
export const signalWord = (db) => (db >= -55 ? 'Strong' : db >= -67 ? 'Good' : db >= -75 ? 'Fair' : 'Weak');
export const signalBars = (db) => ({ Strong: 4, Good: 3, Fair: 2, Weak: 1 })[signalWord(db)];
/** The box a spot hears loudest, and how loudly. */
export function nearest(aps, x, y, level) { let best = null; for (const a of aps) { const db = signalAt([a], x, y, level); if (!best || db > best.db) best = { box: a, db }; } return best; }

/** Everything joined: [{ id, name, device, cable, via, db, read }]. `read`
 *  says the device gave the signal itself; if not, it is worked out from
 *  where the device stands on the drawing. A phone is put at the middle
 *  of the room it is in, and nowhere when that is not known. */
export function joined(house, people = [], middle = () => null, state = house.state) {
  const aps = boxes(house); const out = [];
  for (const d of house.devices) {
    if (d.status !== 'in_use' || aps.includes(d) || !(d.wifi || d.cable)) continue; const s = state(d.id);
    if (d.cable) { out.push({ id: d.id, name: d.name, device: d, cable: true, via: null, db: null, read: false }); continue; }
    const n = nearest(aps, d.x, d.y, d.level); const own = Number.isFinite(s?.rssi); out.push({ id: d.id, name: d.name, device: d, cable: false, via: s?.via ?? n?.box.id ?? null, db: own ? s.rssi : n?.db ?? null, read: own });
  }
  for (const p of people) if (p.home && p.phone) { const at = p.room && middle(p.room); const n = at && nearest(aps, at.x, at.y, at.level); out.push({ id: `phone-${p.id}`, name: p.phone, device: null, room: p.room, cable: false, via: n?.box.id ?? null, db: n?.db ?? null, read: false }); }
  return out;
}

/** Every room's middling and worst signal, weakest first. */
export function byRoom(house, building) {
  const aps = boxes(house); if (!aps.length) return [];
  return building.rooms.map((r) => { const v = []; for (const [x1, y1, x2, y2] of rects(r)) for (let x = x1 + 0.25; x < x2; x += 0.5) for (let y = y1 + 0.25; y < y2; y += 0.5) v.push(signalAt(aps, x, y, r.level)); v.sort((a, b) => a - b); return { room: r, worst: v[0], mean: v.reduce((a, x) => a + x, 0) / v.length }; }).sort((a, b) => a.worst - b.worst);
}

/** Times the internet was away: [{ from, to, now }]. A reply time that is
 *  missing while the rest was measured is a cut. The last day is read by
 *  the minute, the days before it by the quarter of an hour. A line that
 *  has never given a reply time cannot be judged by one missing. */
export function outages(history, t, days = 7) {
  if (!measured(history, t, days)) return [];
  const out = []; const day = t - DAY;
  const scan = (from, to, step) => { const reply = new Map(history.range('latency', from, to)); for (const [at, v] of history.range('down', from, to)) { if (v === null || (reply.get(at) ?? null) !== null) continue; const last = out.at(-1); if (last && at - last.to < step / 2) last.to = at + step; else out.push({ from: at, to: at + step, now: false }); } };
  if (days > 1) scan(t - days * DAY, day, 15 * MIN); scan(day, t, MIN);
  const last = out.at(-1); if (last && t - last.to < 2 * MIN) { last.now = true; last.to = t; } return out;
}
/** When the record of the line begins, within the last week, or null. */
export const since = (history, t, days = 7) => history.range('latency', t - days * DAY, t).find((p) => p[1] !== null)?.[0] ?? null;
/** Whether any traffic was counted: a router that is only asked if it is
 *  there says nothing about speed, and a nought would be made up. */
export const counted = (history, t) => history.range('down', t - DAY, t).some((p) => p[1] > 0);
/** Whether the line has been watched at all in the last week. */
export const measured = (history, t, days = 7) => since(history, t, days) !== null;
