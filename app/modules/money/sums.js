// sums.js - the money behind the work, read for a screen. Pure: rows in,
// values out. The split is allocate()'s, the walk through the months is
// cashOverTime()'s, and the cost totals are the database's own rollup.
import { fundable } from '../../engine/selectors.js';
import { allocate, projectFunding } from '../../engine/allocate.js';
import { monthsBetween, spareIn } from '../../engine/cash-over-time.js';
import { isTrusted } from '../../engine/format.js';
import { workPhaseName, nice } from '../../home/plans/plan.js';

const inPot = (i) => !i.funding_stream || i.funding_stream === 'pot'; const add = (l, f) => l.reduce((n, x) => n + f(x), 0);
/** What the pot is saving for, in order. The same rows the database
 *  allocates to: open, priced, paid from the pot, not yet paid for. */
export function queue(d) {
  const by = new Map(d.items.map((i) => [i.id, i]));
  return fundable(d).filter((q) => inPot(by.get(q.id)) && Number(q.targetCost) > 0 && Number(q.allocatedBalance) < Number(q.targetCost)).map((q) => { const i = by.get(q.id); return { ...q, targetCost: Number(q.targetCost), allocatedBalance: Number(q.allocatedBalance), room: i.room_name ?? null, kind: i.kind, confidence: i.cost_confidence, sure: isTrusted(i.cost_confidence) }; });
}
const SAID = [['confirmed', 'Confirmed'], ['quoted', 'Quoted'], ['researched', 'Looked up'], ['drafted', 'A guess'], ['carried_over', 'From before']];
/** Where it all stands: to find, put aside, and how sure anybody is. */
export function standing(d) {
  const by = new Map(d.items.map((i) => [i.id, i])); const all = fundable(d).filter((q) => inPot(by.get(q.id)) && Number(q.targetCost) > 0); const left = queue(d); const need = (q) => q.targetCost - q.allocatedBalance;
  const how = (q) => (q.sure ? 'confirmed' : SAID.some(([k]) => k === q.confidence) ? q.confidence : 'drafted');
  return { cost: add(all, (q) => Number(q.targetCost)), aside: add(all, (q) => Number(q.allocatedBalance)), left: add(left, need), n: left.length, paid: all.length - left.length, sure: add(left.filter((q) => q.sure), need), how: SAID.map(([k, name]) => ({ key: k, name, value: add(left.filter((q) => how(q) === k), need) })).filter((x) => x.value > 0) };
}
const FROM = { mortgage: 'The mortgage', advance: 'A further advance on the mortgage', build_finance: 'Building finance', income: 'Day-to-day money' };
/** Open work paid for some other way, so the pot and the cost of all the
 *  work can be told apart and still agree. */
export function otherwise(d) { const m = new Map(); for (const q of fundable(d)) { const i = d.items.find((x) => x.id === q.id); if (inPot(i) || !(Number(q.targetCost) > 0)) continue; const k = i.funding_stream; if (!m.has(k)) m.set(k, { key: k, name: FROM[k] ?? nice(k), n: 0, value: 0, sure: true, titles: [] }); const g = m.get(k); g.n += 1; g.value += Number(q.targetCost); g.sure &&= isTrusted(i.cost_confidence); g.titles.push(q.title); } return [...m.values()].sort((a, b) => b.value - a.value); }
const options = (d) => ({ decay: d.allocation_settings?.decay, floorShare: d.allocation_settings?.floor_share });
/** One amount shared out, with what each thing had before it. */
export function shareOut(d, amount) { const q = queue(d); const was = new Map(q.map((x) => [x.id, x])); return allocate(q, amount, options(d)).map((r) => ({ ...was.get(r.id), ...r, before: was.get(r.id).allocatedBalance })); }
/**
 * What fills up first at this much a month. Months are only given when
 * the amount and every price are confirmed; otherwise it is an order and
 * nothing more, because one real quote would move it by years.
 */
export function fillsFirst(d, monthly) {
  const q = queue(d); if (!q.length || !(monthly > 0)) return { list: [], dated: false }; const was = new Map(q.map((x) => [x.id, x]));
  return { dated: isTrusted(d.pot?.contribution_confidence) && q.every((x) => x.sure), list: projectFunding(q, monthly, options(d)).filter((p) => p.monthsToFund).map((p, n) => ({ ...was.get(p.id), months: p.monthsToFund, n })).sort((a, b) => a.months - b.months || a.n - b.n) };
}

// --- What it costs ----------------------------------------------------
/** The three that each cover all of the work once. The rest are tags,
 *  which overlap and must never be added together. */
export const WAYS = [{ id: 'room', label: 'Room' }, { id: 'phase', label: 'Kind of work' }, { id: 'trade', label: 'Trade' }];
export const TAGS = [['plan', 'Plan'], ['case', 'Day one, by how it goes'], ['condition', 'Condition'], ['stage', 'Building stages'], ['idea', 'Ideas']];
const NONE = { unplaced: 'Not placed yet', unassigned: 'No trade set', 'whole-house': 'The whole house' }; const CASE = { low: 'If it goes well', mid: 'As expected', base: 'As expected', high: 'If it goes badly' };
export function rollup(rows, dim, rooms = []) {
  const name = new Map(rooms.map((r) => [r.key, r.name])); const say = (k) => (dim === 'room' ? name.get(k) ?? NONE[k] ?? nice(k) : dim === 'phase' ? workPhaseName(/^P\d+$/.test(k) ? k : null) ?? NONE[k] ?? nice(k) : dim === 'case' ? CASE[k] ?? nice(k) : NONE[k] ?? nice(k));
  return rows.filter((r) => r.dim === dim && Number(r.cost_high || r.cost_base) > 0).map((r) => ({ key: r.key, label: say(r.key), n: r.items, unpriced: r.items - r.items_costed, low: Number(r.cost_low), base: Number(r.cost_base), high: Number(r.cost_high), unsure: Number(r.cost_base_unconfirmed) })).sort((a, b) => b.base - a.base);
}
export const whole = (list) => ({ n: add(list, (r) => r.n), low: add(list, (r) => r.low), base: add(list, (r) => r.base), high: add(list, (r) => r.high), unsure: add(list, (r) => r.unsure) });

// --- Over time ---------------------------------------------------------
const WANTS = [[/net_pay_now/, 'take-home pay and the planned monthly costs'], [/works_buffer/, 'the cash kept for the work'], [/cost_rollup/, 'work with prices']];
export const missing = (plan) => (plan?.missing ?? []).map((m) => WANTS.find(([r]) => r.test(m))?.[1] ?? 'a figure nobody has written down');
/** The spare in force when the plan starts, and the next change to it. */
export function spareAt(plan) { const after = plan.spare.filter((s) => monthsBetween(plan.start, s.from) > 0); return { now: spareIn(plan.start, plan.spare), next: after[0] ?? null }; }
/** Work with no room of its own is not one of the plan's groups. */
export const leftOut = (rows, plan) => (plan.items.some((i) => i.id === 'room:whole-house') ? 0 : Number(rows.find((r) => r.dim === 'room' && r.key === 'whole-house')?.cost_base ?? 0));
/** Each group as a stretch of time: from when the last one was paid for
 *  to when this one is. What never fits is kept, and says so. */
export function spans(plan, run) {
  if (!run) return []; const month = new Map(run.items.map((i) => [i.id, i.month])); const at = (id) => (month.has(id) ? monthsBetween(plan.start, month.get(id)) : null); let from = 0; const end = Math.max(1, ...run.items.map((i) => at(i.id)));
  return plan.items.map((g) => { const to = at(g.id); const s = { ...g, from, to, month: month.get(g.id) ?? null, end }; if (to != null) from = to; return s; });
}
