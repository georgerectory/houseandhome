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
/** Whose card or present a line of the list is, or null. The list is read
 *  by everybody, so only what is hidden from nobody ever gets there. */
export const boughtFor = (line, people) => (line.source === 'occasion' ? people.find((p) => p.status !== 'closed' && String(line.label ?? '').endsWith(` for ${p.name}`)) ?? null : null);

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

const LITTLE = new Set('about again all and any away back big both buy day each every for from get good have home keep less long lot made make more much new not now off old one our out own place proper put some than that the them then this through too two week year with without your yourself'.split(' '));
const words = (s) => new Set(String(s ?? '').toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w)).filter((w) => !LITTLE.has(w)));
/** "Dentist" in the diary and "gums at the dentist" on a list are about
 *  the same thing when they share a word that says something. */
export const alike = (a, b) => { const said = words(b); return [...words(a)].some((w) => said.has(w)); };
/** Everybody outside the household that a date names, by the whole of
 *  their name or a first name no two of them share. */
export function peopleIn(event, people) { const said = ` ${`${event.title} ${event.notes ?? ''}`.toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/'s\b/g, '')} `; const others = people.filter((p) => p.kind !== 'member' && p.status !== 'closed'); const first = (p) => p.name.toLowerCase().split(' ')[0]; return others.filter((p) => said.includes(` ${p.name.toLowerCase()} `) || (!p.trade && first(p).length > 2 && said.includes(` ${first(p)} `) && others.filter((o) => first(o) === first(p)).length === 1)); }
/** What is in the diary towards a goal, soonest first. */
export const datesFor = (goal, events, now) => events.filter((e) => e.status !== 'cancelled' && (e.ends_at ?? e.starts_at) >= now && alike(goal.title, e.title)).sort((a, b) => a.starts_at - b.starts_at);
/** The goals a date is towards, out of the ones this person may see. */
export const goalsFor = (event, goals) => goals.filter((g) => g.status === 'active' && g.kind !== 'avoid' && alike(g.title, event.title));
const LEADS = [[/\b(buy|find|move)\b.*\b(house|home)\b/i, 'Finding a house', 'road', '#/road'], [/\b(cook|recipe|meal|dinner)/i, 'Recipes', 'recipes', '#/recipes'], [/\b(christmas|birthday|present|card)s?\b/i, 'Birthdays and cards', 'occasions', '#/occasions'], [/\b(walk|pub|trip|holiday|weekend|visit)s?\b/i, 'Days that are clear', 'calendar', '#/calendar?view=clear'], [/\bpasswords?\b/i, 'Logins', 'key', '#/records'], [/\b(sav(e|ing)|spend|budget|bill)s?\b/i, 'Bills and what could be saved', 'bills', '#/bills'], [/\b(clean|tidy)/i, 'Jobs', 'chores', '#/chores']];
/** The screen that helps with a goal, or null. */
export const leadOf = (goal) => { const l = LEADS.find(([said]) => said.test(goal.title)); return l ? { title: l[1], icon: l[2], href: l[3] } : null; };

/** How well a thing hears the Wi-Fi, in a word. Under -67 dBm video starts
 *  to suffer; under -75 it drops out. */
export const signalWord = (db) => (db >= -55 ? 'Strong' : db >= -67 ? 'Good' : db >= -75 ? 'Fair' : 'Weak');
/** How soon it answers, in a word. Past 50 ms a call begins to lag. */
export const replyWord = (ms) => (ms < 20 ? 'Quick' : ms < 50 ? 'Fine' : 'Slow');
