// joined.js - what belongs with what, in one place.
//
// A thing met on one screen leads to everything it touches: a room to its
// jobs, a warranty to its day in the calendar, a thing to buy to the
// dinner it is for. Each answer is worked out from the rows as they stand,
// so nothing here is stored and nothing can fall out of step. The same
// joins between plans and money are rows in `knowledge_links`.
import { matches } from '../kernel/rules.js';
import { need, roomsFor } from './chores.js';

const open = (r) => !['closed', 'dropped', 'cancelled'].includes(r.status);
/** Papers that run out, each on its day: [{ record, on }]. */
export const endings = (records) => records.filter((r) => r.status === 'active' && r.ends_on).map((record) => ({ record, on: record.ends_on }));
/** What has been ordered and not come: [{ order, on }]. A late one is
 *  expected today, not lost in a day that has gone. */
export const arrivals = (orders, today) => orders.filter((o) => o.status === 'placed' && o.arrives_on).map((order) => ({ order, on: order.arrives_on < today ? today : order.arrives_on, late: order.arrives_on < today }));
/** Dinners by day, with what is being cooked: [{ meal, recipe, on }]. */
export const dinners = (meals, recipes) => meals.filter(open).map((meal) => ({ meal, on: meal.on_date, recipe: recipes.find((r) => r.id === meal.recipe_id) ?? null })).filter((d) => d.recipe || d.meal.label);
/** The next dinner that uses something from the shop, or null. */
export const dinnerFor = (productId, meals, recipes, today) => (productId ? dinners(meals, recipes).filter((d) => d.on >= today && d.recipe?.ingredients?.some((i) => i.product_id === productId)).sort((a, b) => (a.on < b.on ? -1 : 1))[0] ?? null : null);

/** The rules that wait for a device, and those that move it. */
export function rulesOf(device, house) {
  const hears = (r) => [...(r.when ?? []), ...(r.if ?? [])].some((w) => w.target && matches(device, w.target)); const moves = (then) => (then ?? []).some((a) => (a.type === 'scene' ? moves(house.scenes.find((s) => s.id === a.scene)?.then) : a.target && matches(device, a.target.room === 'same' ? { ...a.target, room: undefined } : a.target)));
  return house.rules.map((rule) => ({ rule, hears: hears(rule), moves: moves(rule.then) })).filter((x) => x.hears || x.moves);
}
/** A room's own jobs, the most needed first: [{ chore, need }]. */
export const jobsIn = (room, building, chores, logs, today) => chores.filter((c) => c.status === 'active' && roomsFor(c, building).some((r) => r.id === room.id)).map((chore) => ({ chore, need: need(chore, logs, today) })).sort((a, b) => b.need - a.need);
/** What is planned for a room. Plans and the drawing share its key. */
export const workIn = (room, jobs) => (room.roomKey ? jobs.filter((j) => j.room_key === room.roomKey) : []);
/** The papers for what stands in a room, and those that name it. */
export const papersIn = (room, devices, records) => { const kinds = new Set(devices.filter((d) => d.room === room.id).flatMap((d) => [d.kind, d.id])); const said = new RegExp(`\\b${room.name.replace(/[^\w ]/g, '')}\\b`, 'i'); return records.filter((r) => r.status === 'active' && (kinds.has(r.device) || said.test(`${r.title} ${r.notes ?? ''}`))); };
