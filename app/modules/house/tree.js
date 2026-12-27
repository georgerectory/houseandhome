// tree.js - everything in the house, sorted for the list beside the
// drawing. Plain sums: a building and its devices in, groups out.
//
// A thing is { id, kind, name, room, level, d }. `d` is the device; a
// piece of furniture has none, and says how big it is instead.
import { KINDS } from '../../kernel/capabilities.js';
import { spare } from '../../scene/stand.js';
import { inOrder } from './common.js';

const fitted = (t) => (t.d && t.d.status !== 'in_use' ? 1 : 0); const switched = (t) => (['light', 'sound'].includes(KINDS[t.kind]?.layer) ? 0 : ['sensor', 'safety'].includes(KINDS[t.kind]?.cls) ? 2 : 1);
const tidy = (list) => [...list].sort((a, b) => fitted(a) - fitted(b) || switched(a) - switched(b) || a.name.localeCompare(b.name, 'en-GB', { numeric: true }));
const cm = (v) => `${Math.round(v * 100)}`;

/** Every device, then every piece of furniture that is not one of them. A
 *  house may write what is out of doors as `outside` or as no room. */
export function everything(building, devices) {
  const things = devices.map((d) => ({ id: d.id, kind: d.kind, name: d.name, room: d.room === 'outside' ? null : d.room ?? null, level: d.level, d }));
  const seen = new Map(); const pieces = spare(building, devices).map((f) => { const n = (seen.get(`${f.room}|${f.name}`) ?? 0) + 1; seen.set(`${f.room}|${f.name}`, n); return { id: f.id, kind: f.kind, name: n > 1 ? `${f.name} ${n}` : f.name, room: f.room, level: f.level, d: null, size: f.size, says: `${cm(f.size.w)} by ${cm(f.size.d)} cm` }; });
  return [...things, ...pieces];
}
/** By floor, then by room, with what stands outside at the end. */
export function byRoom(building, all) {
  const floors = building.levels.map((l) => ({ id: l.id, label: l.name, groups: inOrder(building.rooms.filter((r) => r.level === l.id)).map((r) => { const here = all.filter((t) => t.room === r.id); return { id: r.id, label: r.name, things: [...tidy(here.filter((t) => t.d)), ...tidy(here.filter((t) => !t.d))] }; }) }));
  const out = all.filter((t) => !t.room); return out.length ? [...floors, { id: 'outside', label: 'Outside', groups: [{ id: 'outside', label: 'Around the house', things: tidy(out) }] }] : floors;
}
/** By system: the lights together, whatever room they are in. */
export const bySystem = (layers, all) => layers.filter((l) => l.id !== 'all').map((l) => ({ ...l, things: tidy(all.filter((t) => t.d && KINDS[t.kind].layer === l.id)) }));
/** What has these words in its name or its room's. */
export function find(all, words, roomName) { const w = words.toLowerCase().split(/\s+/).filter(Boolean); return w.length ? tidy(all.filter((t) => { const s = `${t.name} ${roomName(t.room)} ${KINDS[t.kind]?.label ?? ''}`.toLowerCase(); return w.every((x) => s.includes(x)); })) : []; }
