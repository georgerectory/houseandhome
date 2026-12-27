// common.js - sums every house screen shares, so that a room stands in the
// same place in the order, and a thing has the same words, on all of them.
import { purpose, roomArea } from '../../kernel/places.js';
import { matches } from '../../kernel/rules.js';
import { HOUR } from '../../kernel/time.js';

const ORDER = ['living', 'kitchen', 'dining', 'bedroom', 'office', 'bathroom', 'ensuite', 'hall', 'utility', 'wc', 'store'];
/** Rooms as people think of them: the ones lived in first, the loo and the
 *  cupboard last, and of two alike the larger. A drawing lists them in the
 *  order the walls were drawn, which is nobody's. */
export const inOrder = (rooms) => { const at = (r) => ORDER.indexOf(purpose(r)); return [...rooms].sort((a, b) => at(a) - at(b) || roomArea(b) - roomArea(a) || a.name.localeCompare(b.name, 'en-GB', { numeric: true })); };

/** Whether a thing's name already says which room it is in. "Kitchen
 *  speaker" does in a kitchen-diner; "Bedroom fan" does not, where there
 *  are three bedrooms. */
export function namesRoom(name, room) {
  const has = (words) => new RegExp(`(^|[^a-z])${words.toLowerCase().replace(/[^a-z0-9 ]/g, '.')}([^a-z0-9]|$)`).test(name.toLowerCase());
  return has(room) || room.split(/\s*[/-]\s*/).some((part) => part.length > 3 && part !== room && has(part));
}
/** A line under a name: its room, unless the name has it, then the rest. */
export const under = (name, room, rest) => [room && !namesRoom(name, room) ? room : null, rest].filter(Boolean).join('. ') || null;

/** Whether any step would reach something that is fitted. A scene or a rule
 *  for things that are not there is not offered as though it worked. */
export const canDo = (then, house) => (then ?? []).some((a) => (a.type === 'scene' ? canDo(house.scenes.find((s) => s.id === a.scene)?.then, house) : !!a.target && house.devices.some((d) => d.status === 'in_use' && matches(d, a.target.room === 'same' ? { ...a.target, room: undefined } : a.target))));

/** Whether a rule could ever run here: what it waits for is fitted, and so
 *  is something it would change. */
export const canRun = (rule, house) => canDo(rule.then, house) && (rule.when ?? []).some((w) => w.type !== 'state' || house.devices.some((d) => d.status === 'in_use' && matches(d, w.target)));

/** A chart's readings as rows of a table: the average of each `step`, one
 *  column a series, and null where a series said nothing. A step in which
 *  none of them spoke is left out. */
export function numbers(series, from, to, step = HOUR) {
  const out = []; for (let t = Math.floor(from / step) * step; t < to; t += step) { const row = series.map((s) => { const v = s.points.filter((p) => p[0] >= t && p[0] < t + step && p[0] >= from && p[1] !== null).map((p) => p[1]); return v.length ? v.reduce((a, x) => a + x, 0) / v.length : null; }); if (row.some((v) => v !== null)) out.push([t, ...row]); }
  return out;
}
