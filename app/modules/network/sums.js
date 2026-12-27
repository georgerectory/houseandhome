// sums.js - what is on the network and what each thing hangs from, how
// well it hears, what needs a look, and when the internet was away.
import { MIN, DAY } from '../../kernel/time.js';
import { rects } from '../../kernel/places.js';
import { signalAt } from '../house/layers.js';
import { signalWord } from '../../domain/joined.js';
import { WAYS, RADIO, linkOf, pathOf, standing, stoppedBy } from '../../domain/links.js';
import { known } from '../../kernel/capabilities.js';

export { signalWord };

export const boxes = (house) => house.devices.filter((d) => ['router', 'access_point'].includes(d.kind) && d.status === 'in_use');
/** Four posts, filled as far as the signal goes. */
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

/** Under this a battery wants changing. The same figure Today goes by. */
export const LOW = 12;
/** A Zigbee signal is on a scale of its own. The words are the same. */
export const meshWord = (lqi) => (lqi >= 60 ? 'Strong' : lqi >= 30 ? 'Fair' : 'Weak');
/** A thing's name under its room's heading, without the room in it:
 *  "Bedroom 3 light" is "Light" there, and "Smoke alarm, hall" is "Smoke
 *  alarm" in a Hallway. */
export function shortName(name, room) {
  const up = (s) => s.replace(/^./, (c) => c.toUpperCase()); const low = name.toLowerCase(); if (!room || low === room.toLowerCase()) return name;
  for (const r of [room, ...room.split(/ \/ | \(/), ...room.split(/[\s/-]+/).filter((w) => w.length > 3)].map((x) => x.toLowerCase())) if (low.startsWith(`${r} `) && !/^[\d]/.test(low.slice(r.length + 1))) return up(name.slice(r.length + 1));
  const end = low.lastIndexOf(', '); const tail = low.slice(end + 2); const said = room.toLowerCase();
  return end > 0 && tail.length > 2 && (said.startsWith(tail) || said.split(/[\s/-]+/).some((w) => w.length > 3 && w.startsWith(tail))) ? name.slice(0, end) : name;
}

/**
 * The network as a tree, from the internet inwards.
 *
 *   router   the one the line comes in to, or null
 *   posts    what the ways in hang from: the router, then each hub
 *   ways     on a post: [{ id, by, name, head, link, things }]. `head` is
 *            the point itself, `link` how that is joined to the post
 *   lost     ways nobody can draw a line to: not recorded, or recorded wrongly
 *   none     things joined to nothing at all, by their nature
 *   planned  things that are not fitted
 *   n        how many are joined, not counting the router
 *   up       whether the internet is there: true, false, or null
 *
 * A thing is { id, name, device, room, by, steps, ends, is, cause, low,
 * weak, look, db, read, rate, since }; `is` adds 'behind' to what `standing`
 * says: it is quiet because something nearer the internet is. `guests`
 * are phones, which come and go; `seen` is the router's own list, where
 * one with no `device` is not anything the house knows.
 */
export function tree({ devices, state = () => null, guests = [], seen = [], signal = () => null }) {
  const fitted = devices.filter((d) => d.status === 'in_use'); const all = new Map(fitted.map((d) => [d.id, d])); const find = (id) => all.get(id);
  const router = fitted.find((d) => d.kind === 'router' && !linkOf(d, state(d.id))?.via) ?? null;
  const things = new Map(); const none = [];
  for (const d of fitted) {
    const s = state(d.id); const link = linkOf(d, s); if (link?.by === 'none') { none.push(d); continue; }
    const { steps, ends } = pathOf(d.id, find, state); const cause = stoppedBy(steps, state); const own = standing(s); const is = own === 'off' ? 'off' : cause ? 'behind' : own; const heardOf = is === 'ok';
    const db = link?.by === 'wifi' && known(s?.rssi) ? s.rssi : null; const weak = heardOf && (db !== null ? signalWord(db) === 'Weak' : RADIO.has(link?.by) && known(s?.lqi) && meshWord(s.lqi) === 'Weak'); const low = heardOf && d.battery && known(s.battery) && s.battery <= LOW ? s.battery : null;
    things.set(d.id, { id: d.id, name: d.name, device: d, room: d.room ?? null, by: link?.by ?? null, via: link?.via ?? null, steps, ends, is, cause, low, weak, look: is === 'off' || is === 'behind' || weak || low !== null, db: db ?? (link?.by === 'wifi' && heardOf ? signal(d) : null), read: db !== null, rate: heardOf ? Math.max(s?.rx ?? 0, s?.tx ?? 0) : 0, since: s?.heard ?? null });
  }
  for (const g of guests) { const up = g.via && find(g.via) ? pathOf(g.via, find, state) : { steps: [], ends: 'unrecorded' }; const cause = stoppedBy(up.steps, state); things.set(g.id, { id: g.id, name: g.name, device: null, guest: true, room: g.room ?? null, by: 'wifi', via: g.via ?? null, steps: [{ id: g.id, name: g.name, device: null, by: 'wifi' }, ...up.steps], ends: up.ends, is: cause ? 'behind' : 'ok', cause, low: null, weak: false, look: !!cause, db: g.db ?? null, read: false, since: null }); }
  const strangers = seen.filter((x) => !x.device).map((x, i) => ({ id: `seen-${i}`, name: x.name || (x.maker ? `Something made by ${x.maker}` : 'Something with no name'), device: null, stranger: true, room: null, by: x.by ?? null, via: x.via ?? router?.id ?? null, steps: [], ends: 'internet', is: 'ok', cause: null, low: null, weak: false, look: true, db: null, read: false, since: x.first ?? null }));

  // What other things hang from: a point for Wi-Fi, a hub for the radios.
  const points = new Set(fitted.filter((d) => d !== router && ['access_point', 'router'].includes(d.kind)).map((d) => d.id)); const hubs = new Map();
  for (const t of things.values()) {
    if (t.by === 'wifi' && t.via && t.via !== router?.id && find(t.via)) points.add(t.via);
    if (RADIO.has(t.by)) { const hub = t.steps.find((s) => !RADIO.has(s.by)); if (hub) hubs.set(hub.id, (hubs.get(hub.id) ?? 0) + 1); }
  }
  const order = [...hubs].sort((a, b) => (find(b[0]).kind === 'hub') - (find(a[0]).kind === 'hub') || b[1] - a[1]).map(([id]) => id);
  const ways = new Map(); const put = (id, make, t) => { if (!ways.has(id)) ways.set(id, { id, things: [], head: null, link: null, post: null, ...make }); if (t) ways.get(id).things.push(t); };
  const own = router && { by: 'wifi', name: "Router's own Wi-Fi", link: 'wifi', post: router.id };
  for (const id of points) put(id, { by: 'wifi', name: find(id).name, head: things.get(id), link: things.get(id)?.by ?? null, post: router?.id ?? null });
  for (const t of things.values()) {
    if (t.device === router && router) continue; if (points.has(t.id) || hubs.has(t.id)) continue;
    if (!t.by) put('unrecorded', { by: null, name: 'Not recorded' }, t);
    else if (t.by === 'cable') put('cable', { by: 'cable', name: 'Cable', link: 'cable', post: router?.id ?? null }, t);
    else if (t.by === 'wifi') { const at = t.via && find(t.via) ? t.via : null; if (!at) put('wifi-lost', { by: 'wifi', name: 'Wi-Fi, point not recorded' }, t); else put(at, own, t); }
    else { const hub = t.steps.find((s) => !RADIO.has(s.by))?.id; if (!hub) put(`${t.by}-lost`, { by: t.by, name: `${WAYS[t.by]}, hub not recorded` }, t); else put(hub === order[0] ? t.by : `${t.by}-${hub}`, { by: t.by, name: WAYS[t.by], link: t.by, post: hub }, t); }
  }
  if (strangers.length) { put('strangers', { by: null, name: 'Not recognised', link: strangers.every((s) => s.by === 'cable') ? 'cable' : 'wifi', post: router?.id ?? null }); ways.get('strangers').things.push(...strangers); }
  const rank = (w) => (w.id === 'cable' ? 0 : w.id === router?.id ? 1 : w.head ? 2 : w.id === 'strangers' ? 9 : 3 + Object.keys(WAYS).indexOf(w.by) / 10); const list = [...ways.values()].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'en-GB', { numeric: true }));
  const on = (id) => list.filter((w) => w.post === id && w.post !== null); const posts = [{ id: router?.id ?? null, thing: router ? things.get(router.id) : null, ways: router ? on(router.id) : list.filter((w) => w.post === null && (w.head || w.id === 'cable')) }, ...order.map((id) => ({ id, thing: things.get(id), ways: on(id) }))];
  const drawn = new Set(posts.flatMap((p) => p.ways)); const lost = list.filter((w) => !drawn.has(w)); const unrecorded = ways.get('unrecorded')?.things.length ?? 0;
  const line = router && things.get(router.id);
  return { router, up: line?.is === 'ok' ? state(router.id).up ?? null : null, posts, lost, none, things, strangers, unrecorded, planned: devices.filter((d) => d.status === 'planned').length, n: [...things.values()].filter((t) => t.by && t.device !== router).length };
}

/** Everything about the tree that anybody can see. When this is the same,
 *  so is the picture, and it need not be drawn again. */
export const seenAs = (net) => JSON.stringify([net.up, net.posts.map((p) => [p.id, p.ways.map((w) => w.id)]), net.lost.map((w) => w.id), net.none.length, net.planned, [...net.things.values(), ...net.strangers].map((t) => [t.id, t.name, t.room, t.by, t.via, t.ends, t.is, t.cause?.id, t.low && Math.round(t.low), t.weak, t.db === null ? null : signalBars(t.db), t.rate >= 1 ? Math.round(t.rate) : 0, t.is === 'off' ? t.since : 0])]);

/** What needs a look, worst first: [{ id, kind, thing, n, value, since }].
 *  A thing that has gone quiet speaks for everything behind it (`n`), so a
 *  point that is off is one trouble and not thirty. */
export function needs(net) {
  const out = []; const behind = new Map(); for (const t of net.things.values()) if (t.cause && t.cause.id !== t.id) behind.set(t.cause.id, (behind.get(t.cause.id) ?? 0) + 1);
  for (const t of net.things.values()) {
    if (t.cause) { if (t.cause.id === t.id) out.push({ id: t.id, kind: 'off', thing: t, n: behind.get(t.id) ?? 0, since: t.since }); continue; }
    if (t.weak) out.push({ id: t.id, kind: 'weak', thing: t, n: 0, value: t.db }); else if (t.low !== null) out.push({ id: t.id, kind: 'low', thing: t, n: 0, value: Math.round(t.low) });
  }
  if (net.strangers.length) out.push({ id: 'strangers', kind: 'stranger', thing: net.strangers[0], n: net.strangers.length });
  const rank = { off: 0, weak: 1, low: 2, stranger: 3 }; return out.sort((a, b) => rank[a.kind] - rank[b.kind] || b.n - a.n || (a.value ?? 0) - (b.value ?? 0) || a.thing.name.localeCompare(b.thing.name, 'en-GB', { numeric: true }));
}

/** Whether what stopped a thing is further out than the whole of its way in,
 *  where it says so for itself. */
export const behindAll = (way, t) => t.is === 'behind' && !way.things.some((x) => x.id === t.cause.id);

/** One way's things in the order to show them: by room, in the order the
 *  house is lived in, or with what is in trouble pulled out in front. In
 *  each room what passes others on comes first, with those behind it. */
export function groups(way, rooms, name, { first = false } = {}) {
  const bad = first ? way.things.filter((t) => t.look && !t.stranger && !behindAll(way, t)) : []; const rest = way.things.filter((t) => !bad.includes(t)); const at = (r) => (r === null ? rooms.length + 1 : rooms.indexOf(r) < 0 ? rooms.length : rooms.indexOf(r));
  const by = new Map(); for (const t of rest) { const r = t.stranger || (t.guest && !t.room) ? '?' : t.room; if (!by.has(r)) by.set(r, []); by.get(r).push(t); }
  const alphabet = (a, b) => a.name.localeCompare(b.name, 'en-GB', { numeric: true }); const tidy = (list) => { const here = new Set(list.map((t) => t.id)); const kids = (id) => list.filter((t) => t.via === id).sort(alphabet); const tops = list.filter((t) => !here.has(t.via) || t.ends === 'loop').sort((a, b) => !!kids(b.id).length - !!kids(a.id).length || alphabet(a, b)); const out = []; const add = (t, under) => { if (out.some((x) => x.t === t)) return; out.push({ t, under }); if (t.ends !== 'loop') for (const k of kids(t.id)) add(k, t.id); }; for (const t of tops) add(t, null); return out; };
  return [...(bad.length ? [{ id: 'look', name: 'Needs a look', things: bad.sort(alphabet).map((t) => ({ t, under: null })) }] : []), ...[...by].sort((a, b) => (a[0] === '?') - (b[0] === '?') || at(a[0]) - at(b[0])).map(([r, list]) => ({ id: r ?? 'outside', name: r === '?' ? null : name(r ?? 'outside'), things: tidy(list) }))];
}
/** Which way a thing is found on, or null. */
export const wayOf = (net, id) => [...net.posts.flatMap((p) => p.ways), ...net.lost].find((w) => w.head?.id === id || w.things.some((t) => t.id === id)) ?? null;
/** Everything from a thing to the internet, and everything behind it. */
export function litBy(net, id) {
  const t = net.things.get(id) ?? net.strangers.find((s) => s.id === id); if (!t) return null; const up = new Set([id, ...t.steps.map((s) => s.id), ...(t.stranger ? [net.router?.id] : [])]);
  return { up, down: new Set([...net.things.values()].filter((x) => x.id !== id && x.steps.some((s) => s.id === id)).map((x) => x.id)) };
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
