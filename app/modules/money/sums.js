// sums.js - the money behind the work, read for a screen. Pure: rows in,
// values out. The split is allocate()'s. What the work costs, and when,
// is read in home/plans/costs.js, which the printed plan reads too.
import { fundable } from '../../engine/selectors.js';
import { allocate, projectFunding } from '../../engine/allocate.js';
import { isTrusted } from '../../engine/format.js';
import { nice } from '../../home/plans/plan.js';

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
export function otherwise(d) { const m = new Map(); for (const q of fundable(d)) { const i = d.items.find((x) => x.id === q.id); if (inPot(i) || !(Number(q.targetCost) > 0)) continue; const k = i.funding_stream; if (!m.has(k)) m.set(k, { key: k, name: FROM[k] ?? nice(k), n: 0, value: 0, sure: true, items: [] }); const g = m.get(k); g.n += 1; g.value += Number(q.targetCost); g.sure &&= isTrusted(i.cost_confidence); g.items.push(i); } return [...m.values()].sort((a, b) => b.value - a.value); }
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
