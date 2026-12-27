// costs.js - what the open work comes to, and when the money for it would
// be there, read for a screen or a printed page. Pure: rows in, values
// out. The totals are the database's own rollup and the walk through the
// months is cashOverTime()'s.
import { monthsBetween, spareIn } from '../../engine/cash-over-time.js';
import { cashPlan, variable } from '../../engine/cash-plan.js';
import { WHOLE_HOUSE, nice, workPhaseName } from './plan.js';

const add = (l, f) => l.reduce((n, x) => n + f(x), 0);
// --- What it costs ----------------------------------------------------
/** The three that each cover all of the work once. The rest are tags,
 *  which overlap and must never be added together. */
export const WAYS = [{ id: 'room', label: 'Room' }, { id: 'phase', label: 'Kind of work' }, { id: 'trade', label: 'Trade' }];
export const TAGS = [['plan', 'Plan'], ['case', 'Day one, by how it goes'], ['condition', 'Condition'], ['stage', 'Building stages'], ['idea', 'Ideas']];
const NONE = { unplaced: 'Not placed yet', unassigned: 'No trade set', 'whole-house': WHOLE_HOUSE }; const CASE = { low: 'If it goes well', mid: 'As expected', base: 'As expected', high: 'If it goes badly' };
export function rollup(rows, dim, rooms = []) {
  const name = new Map(rooms.map((r) => [r.key, r.name])); const say = (k) => (dim === 'room' ? name.get(k) ?? NONE[k] ?? nice(k) : dim === 'phase' ? workPhaseName(/^P\d+$/.test(k) ? k : null) ?? NONE[k] ?? nice(k) : dim === 'case' ? CASE[k] ?? nice(k) : NONE[k] ?? nice(k));
  return rows.filter((r) => r.dim === dim && Number(r.cost_high || r.cost_base) > 0).map((r) => ({ key: r.key, label: say(r.key), n: r.items, unpriced: r.items - r.items_costed, low: Number(r.cost_low), base: Number(r.cost_base), high: Number(r.cost_high), unsure: Number(r.cost_base_unconfirmed) })).sort((a, b) => b.base - a.base);
}
export const whole = (list) => ({ n: add(list, (r) => r.n), low: add(list, (r) => r.low), base: add(list, (r) => r.base), high: add(list, (r) => r.high), unsure: add(list, (r) => r.unsure) });

// --- Over time ---------------------------------------------------------
const START = '2027-04';
/** Whether the money and offer figures written down are for this house.
 *  They are the household's, and belong to the one house they name. */
export const forThisHouse = (road, d) => { const ref = variable(road.variables, 'offer.property_ref'); return !ref || ref === d.property?.ref; };
/** The plan of the money for this house, from this month or the first. */
export const moneyPlan = (road, d, today) => cashPlan(road.variables, d.cost_rollup, { start: today.slice(0, 7) > START ? today.slice(0, 7) : START, roomNames: Object.fromEntries((d.rooms ?? []).map((r) => [r.key, r.name])) });
const WANTS = [[/net_pay_now/, 'take-home pay and the planned monthly costs'], [/works_buffer/, 'the cash kept for the work'], [/cost_rollup/, 'work with prices']];
export const missing = (plan) => (plan?.missing ?? []).map((m) => WANTS.find(([r]) => r.test(m))?.[1] ?? 'a figure nobody has written down');
/** The spare in force when the plan starts, and the next change to it. */
export function spareAt(plan) { const after = plan.spare.filter((s) => monthsBetween(plan.start, s.from) > 0); return { now: spareIn(plan.start, plan.spare), next: after[0] ?? null }; }
/** Work with no room of its own that no group of the plan holds. Some of
 *  it is marked for day one or the essentials, so is in there already:
 *  naming it again would count it twice. */
const IN_PLAN = ['case:low', 'plan:essentials'];
export function leftOut(rows, plan, items = []) {
  if (plan.items.some((i) => i.id === 'room:whole-house')) return 0; const all = Number(rows.find((r) => r.dim === 'room' && r.key === 'whole-house')?.cost_base ?? 0);
  const held = items.filter((i) => !i.room_id && !['done', 'dropped'].includes(i.status) && (i.tags ?? []).some((t) => IN_PLAN.includes(t)));
  return Math.max(0, all - add(held, (i) => Number(i.cost_expected ?? 0)));
}
/** Each group as a stretch of time: from when the last one was paid for
 *  to when this one is. What never fits is kept, and says so. */
export function spans(plan, run) {
  if (!run) return []; const month = new Map(run.items.map((i) => [i.id, i.month])); const at = (id) => (month.has(id) ? monthsBetween(plan.start, month.get(id)) : null); let from = 0; const end = Math.max(1, ...run.items.map((i) => at(i.id)));
  return plan.items.map((g) => { const to = at(g.id); const s = { ...g, from, to, month: month.get(g.id) ?? null, end }; if (to != null) from = to; return s; });
}
/** What never gets paid for on these figures, in a sentence. The way
 *  round it is a decision, so it names the choices and makes none. */
export function neverFits(list) {
  const no = list.filter((s) => s.to == null).map((s) => s.label); if (!no.length) return null;
  return `${no.length > 3 ? `${no.slice(0, 2).join(', ')} and ${no.length - 2} more` : no.join(' and ')} ${no.length === 1 ? 'does' : 'do'} not fit in 20 years. That needs another way: more of it done by hand, a further advance, or borrowing against what the work adds. It is yours to decide.`;
}
