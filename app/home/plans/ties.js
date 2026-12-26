// ties.js - what belongs with what, read off the plans. Pure: rows in,
// rows out. Every screen that names a room, a thing to buy or a material
// asks here what else goes with it, so they all give the same answer.
import { isOpen } from './plan.js';

const words = (s) => String(s ?? '').toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3).map((w) => w.replace(/s$/, ''));
const named = (text, name) => new RegExp(`(^|[^a-z])${String(name).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z])`).test(String(text ?? '').toLowerCase());
/** The household's rooms a piece of writing names. */
export const roomsNamed = (text, rooms) => (rooms ?? []).filter((r) => named(text, r.name));
/** Where a material goes, from the note that says so. */
export const goesOn = (r) => /^goes on:\s*(.+)$/im.exec(r.notes ?? '')?.[1] ?? r.room_name ?? null;

/** A material and a thing to buy are the same stuff when they share a
 *  word that is not the room's, and the material goes in that room. */
function same(m, i) {
  if (!i.room_name || !named(goesOn(m), i.room_name)) return false; const room = new Set(words(i.room_name)); const said = new Set([...words(m.name), ...words(m.category)].filter((w) => !room.has(w))); return words(i.title).some((w) => said.has(w));
}
const kept = (m) => m.status !== 'rejected' && m.status !== 'retired';
export const materialsFor = (i, book) => (book ?? []).filter((m) => kept(m) && same(m, i));
export const thingsFor = (m, items) => (items ?? []).filter((i) => i.kind === 'purchase' && isOpen(i) && same(m, i));

/** A drawn room is known to the household by its key. Two bedrooms can
 *  share one, so the room itself is asked for first. */
export function sameRoom(room, rooms) { const it = (rooms ?? []).find((r) => r.id === room?.id); if (it || !room?.roomKey) return it ?? null; const all = rooms.filter((r) => r.roomKey === room.roomKey); return all.length === 1 ? all[0] : null; }
/** The work in a room, what is to be bought for it, and what is kept
 *  there. `live` is the open jobs, already counted. */
export function inRoom(d, key, live) {
  const name = (d.rooms ?? []).find((r) => r.key === key)?.name ?? null; if (!name) return { name: null, jobs: 0, buys: 0, things: [], stores: [] };
  return { name, jobs: live.filter((j) => j.room_name === name).length, buys: d.items.filter((i) => i.kind === 'purchase' && isOpen(i) && i.room_name === name).length, things: (d.assets ?? []).filter((a) => a.room_key === key && a.status !== 'retired').map((a) => a.name), stores: (d.storage ?? []).filter((s) => s.room_key === key).map((s) => (s.label_code ? `${s.name}, label ${s.label_code}` : s.name)) };
}
