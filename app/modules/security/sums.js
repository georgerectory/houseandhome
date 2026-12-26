// sums.js - the doors as pairs, and the day told once: a door opening,
// a lock turning and a person leaving are one thing that happened.
import { MIN } from '../../kernel/time.js';
import { known, NOT_KNOWN } from '../../kernel/capabilities.js';

const used = (d) => d.status === 'in_use';
/** Each way in: its sensor and its lock, matched by the room they are on. */
export function doors(house) {
  const locks = house.devices.filter((d) => d.kind === 'lock' && used(d)); const spare = new Set(locks);
  const out = house.devices.filter((d) => d.kind === 'contact' && used(d)).map((contact) => { const lock = locks.find((l) => spare.has(l) && l.room === contact.room) ?? null; spare.delete(lock); return { id: contact.id, name: contact.name, contact, lock }; });
  return [...out, ...[...spare].map((lock) => ({ id: lock.id, name: lock.name.replace(/ lock$/, ''), contact: null, lock }))];
}
/** What a door is, or null for a part that has not said, or has stopped
 *  answering: what it last said is not what the door is now. */
export function doorIs({ contact, lock }, state) { const c = contact && state(contact.id); const l = lock && state(lock.id); const ok = (s) => !!s?.heard && s.online !== false; return { open: ok(c) && known(c.open) ? c.open : null, locked: ok(l) && known(l.locked) ? l.locked : null, battery: Math.min(...[c, l].filter((s) => ok(s) && Number.isFinite(s.battery)).map((s) => s.battery)) }; }
const names = (list) => (list.length < 2 ? list[0]?.name ?? '' : `${list.slice(0, -1).map((d) => d.name).join(', ')} and ${list.at(-1).name}`);
/** Every door in one line: { title, bad, quiet }. All is well only when
 *  every part of every door has answered; `quiet` are the ones that have not. */
export function sayDoors(list) {
  const wide = list.filter((d) => d.is.open); const loose = list.filter((d) => d.is.locked === false); const quiet = list.filter((d) => (d.contact && d.is.open === null) || (d.lock && d.is.locked === null)); const sure = list.filter((d) => !quiet.includes(d));
  const word = (l) => (l.every((d) => d.lock && d.contact) ? 'shut and locked' : l.every((d) => d.lock) ? 'locked' : 'shut');
  const title = wide.length ? `${names(wide)} open` : loose.length ? `${names(loose)} unlocked` : !list.length ? 'No door is linked to the house yet' : !quiet.length ? word(list).replace(/^./, (c) => c.toUpperCase()) : sure.length ? `${names(sure)} ${word(sure)}` : NOT_KNOWN;
  return { title, bad: wide.length + loose.length > 0, wide, loose, quiet };
}

/** Who was in at a time gone by, read back from who came and went. */
const whereAt = (events, people, t) => {
  const now = new Map(people.map((p) => [p.id, p.home])); for (let i = events.length - 1; i >= 0 && events[i].at > t; i--) if (events[i].type === 'presence') now.set(events[i].person, !events[i].home);
  return people.map((p) => ({ ...p, home: now.get(p.id) }));
};
/** Empty only when each of them is known to be out. */
export const allOut = (people) => people.length > 0 && people.every((p) => p.home === false);
export const sayIn = (people) => { const list = people.filter((p) => p.home); return list.length ? `${list.map((p) => p.name).join(' and ')} in` : allOut(people) ? 'Nobody in' : 'Who is in is not known'; };
/** Each ring of the bell: [{ at, home, missed }], missed when nobody was. */
export function rings(house, from, to) { const bell = new Set(house.devices.filter((d) => d.kind === 'doorbell').map((d) => d.id)); return house.events.filter((e) => e.type === 'change' && e.active && bell.has(e.device) && e.at >= from && e.at <= to).map((e) => { const all = whereAt(house.events, house.people(), e.at); return { at: e.at, home: all.filter((p) => p.home), missed: allOut(all) }; }); }

/** What happened, newest first: [{ id, at, icon, tint, title, sub }], with
 *  `sub` a function of the clock so times are said the page's way. */
export function timeline(house, from, to, clock) {
  const ev = house.events.filter((e) => e.at >= from && e.at <= to); const told = new Set(); const out = []; const kind = (e) => house.device(e.device)?.kind; const pairs = doors(house); const pairOf = (id) => pairs.find((p) => p.contact?.id === id || p.lock?.id === id);
  const later = (e, active) => ev.find((x) => x.type === 'change' && x.device === e.device && x.active === active && x.at >= e.at && x.id > e.id);
  const by = (e) => e.who ?? (e.rule ? house.rules.find((r) => r.id === e.rule)?.name : null);
  for (const e of ev) if (e.type === 'presence') {
    const near = ev.filter((x) => x.type === 'change' && !told.has(x.id) && ['lock', 'contact'].includes(kind(x)) && x.at >= e.at - 2 * MIN && x.at <= e.at + 4 * MIN); const way = near.find((x) => kind(x) === 'contact' && x.active); const pair = way && pairOf(way.device); const same = near.filter((x) => pair && pairOf(x.device) === pair); same.forEach((x) => told.add(x.id));
    const shut = same.findLast((x) => kind(x) === 'lock' && !x.active); out.push({ id: e.id, at: e.at, icon: 'walk', title: e.text, sub: pair ? `${pair.name}${shut ? `, locked again ${clock(shut.at)}` : ''}` : null });
  }
  for (const e of ev) {
    if (e.type !== 'change' || told.has(e.id)) continue; const k = kind(e); const d = house.device(e.device); const add = (x) => out.push({ id: e.id, at: e.at, ...x });
    if (k === 'doorbell' && e.active) add({ icon: 'bell', title: 'Doorbell', sub: sayIn(whereAt(house.events, house.people(), e.at)) });
    else if (k === 'camera' && e.active) add({ icon: 'camera', title: `Movement, ${d.name.replace(/^Camera, /, '')}` });
    else if (k === 'contact' && e.active) { const end = later(e, false); add({ icon: 'door', title: `${d.name} opened`, sub: [by(e), end ? `shut ${clock(end.at)}` : 'still open'].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase()) }); }
    else if (k === 'lock' && e.active) { const end = later(e, false); add({ icon: 'unlock', title: `${pairOf(d.id)?.name ?? d.name} unlocked`, sub: [by(e), end ? `locked ${clock(end.at)}` : 'still unlocked'].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase()) }); }
    else if (k === 'alarm') add({ icon: 'security', title: e.active ? 'Alarm set' : 'Alarm turned off', sub: by(e) });
    else if ((k === 'smoke' || k === 'leak') && e.active) add({ icon: 'alert', tint: 'alarm', title: k === 'smoke' ? `${d.name} sounded` : d.name.replace(/^Leak sensor, /, 'Water by the '), sub: later(e, false) ? `Clear ${clock(later(e, false).at)}` : 'Not clear yet' });
    else if (k === 'stopcock') add({ icon: 'water', tint: 'water', title: e.active ? 'Water shut off' : 'Water turned on', sub: by(e) });
    else if ((k === 'gate' || k === 'garage') && e.active) add({ icon: 'panel', title: `${d.name} opened`, sub: by(e) });
  }
  return out.sort((a, b) => b.at - a.at || b.id - a.id);
}
