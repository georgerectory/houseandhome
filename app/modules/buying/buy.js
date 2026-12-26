// buy.js - the shopping list, read for a screen. Pure: rows in, values
// out. Which things are on the list and why is the database's answer
// (demand_state); trips, funding and benchmarks are the engine's.
import { trips, funding, readyToBuy, benchmarks, targetCost, totals } from '../../engine/shopping.js';
import { secondHandCheck } from '../../engine/marketplace.js';
import { isTrusted } from '../../engine/format.js';
import { HOW, phaseName, themeName, nice } from '../../home/plans/plan.js';

const inScope = (i) => Number(i.cost_in_scope ?? 0); const byRank = (a, b) => (a.priority ?? 1e9) - (b.priority ?? 1e9);

/** The list in the four parts that decide what to do about a thing. */
export function parts(rows) {
  const open = rows.filter((i) => i.demand_state !== 'closed'); const here = open.filter((i) => i.is_covered); const rest = open.filter((i) => !i.is_covered).sort(byRank); const of = (s) => rest.filter((i) => i.demand_state === s);
  return { work: of('live'), house: of('standalone'), waits: of('dormant'), here };
}

/** What some of them come to. `sure` only when every price is. What is
 *  still to find is counted thing by thing: money put aside for one does
 *  not pay for another. */
export function sum(list, cost = inScope) {
  const priced = list.filter((i) => targetCost(i) != null); const total = priced.reduce((n, i) => n + cost(i), 0); const sure = priced.filter((i) => isTrusted(i.cost_confidence)).reduce((n, i) => n + cost(i), 0);
  return { n: list.length, total, sure: total === sure, saved: list.reduce((n, i) => n + Number(i.allocated_balance ?? 0), 0), left: priced.reduce((n, i) => n + (cost(i) ? funding(i).shortfall : 0), 0), hire: list.filter((i) => i.is_hire).reduce((n, i) => n + cost(i), 0), unpriced: list.length - priced.length };
}
export const parked = (i) => Number(i.cost_expected ?? 0);
/** What some of them might come to: the lowest figure on each added up,
 *  and the highest. Nothing when no two figures differ. */
export function spread(list) { const t = totals(list); return t.high > t.low ? { low: t.low, high: t.high } : null; }

const WHEN = { now: 'Now', next: 'Next', later: 'Later', someday: 'One day' };
export const AXES = [{ id: 'room', label: 'Room' }, { id: 'horizon', label: 'When' }, { id: 'phase', label: 'Stage' }, { id: 'theme', label: 'Purpose' }, { id: 'acquisition', label: 'How' }];
const named = { room: (k) => k, horizon: (k) => WHEN[k] ?? nice(k), phase: phaseName, theme: (k) => (k === 'Unclassified' ? 'No purpose set' : themeName(k)), acquisition: (k) => HOW[k] ?? nice(k) };
/** One run, one list: grouped by whatever decides when you go. */
export const runs = (list, axis) => trips(list, axis).map((t) => ({ key: t.key, label: (named[axis] ?? nice)(t.key), items: t.items, ...sum(t.items) }));
export const ready = (list) => readyToBuy(list);
/** What the pot is saving towards: what matters most of the things still
 *  short of their money, whatever they cost. */
export const nextUp = (list, n = 5) => list.filter((i) => !funding(i).funded).sort(byRank).slice(0, n);

/** The lines being looked for second-hand, and what they come to there
 *  beside what the list says. It changes no figure on the list. */
export function hunted(list, bench) {
  const by = new Map((bench ?? []).filter((b) => !b.nothing_outstanding && b.second_hand_good != null).map((b) => [b.work_item_id, b])); const lines = list.filter((i) => by.has(i.id) && i.acquisition !== 'new').map((i) => ({ i, good: Number(by.get(i.id).second_hand_good), fair: Number(by.get(i.id).second_hand_fair), sure: !by.get(i.id).is_unconfirmed, short: secondHandCheck(i, by.get(i.id))?.verdict === 'under' }));
  const add = (f) => lines.reduce((n, x) => n + f(x), 0); return { lines, listed: add((x) => Number(targetCost(x.i) ?? 0)), good: add((x) => x.good), fair: add((x) => x.fair), sure: lines.every((x) => x.sure), listSure: lines.every((x) => isTrusted(x.i.cost_confidence)), unpriced: lines.filter((x) => targetCost(x.i) == null).length, short: lines.filter((x) => x.short).map((x) => x.i) };
}

const USED = new Set(['marketplace', 'second_hand', 'reclamation']);
const range = (list) => (list.length ? { low: Math.min(...list.map((r) => Number(r.price_low ?? r.price_typical))), typical: list.reduce((n, r) => n + Number(r.price_typical ?? r.price_low), 0) / list.length, high: Math.max(...list.map((r) => Number(r.price_high ?? r.price_typical))) } : null);
/**
 * New against second-hand for one thing. Looked-up prices come first;
 * where nobody has looked, the Marketplace profile's own figures stand
 * in. A price older than six months is shown, and never compared.
 */
export function prices(item, refs, bench, now) {
  const marks = benchmarks(item, refs, now); const fresh = marks.filter((r) => !r.stale); const b = (bench ?? []).find((x) => x.work_item_id === item.id); const looked = (used) => range(fresh.filter((r) => USED.has(r.channel) === used));
  const used = looked(true) ?? (b && b.second_hand_fair != null ? { low: Number(b.second_hand_good), typical: Number(b.second_hand_fair), high: Number(b.second_hand_max ?? b.second_hand_fair), modelled: true } : null);
  const fromShop = looked(false) ?? (b?.cost_if_new ? { low: Number(b.cost_if_new), typical: Number(b.cost_if_new), high: Number(b.cost_if_new), modelled: true } : null);
  if (!marks.length && !used && !fromShop) return null;
  const target = targetCost(item); const top = Math.max(used?.high ?? 0, fromShop?.high ?? 0, target ?? 0);
  return { used, fresh: fromShop, target, top, marks, stale: marks.filter((r) => r.stale), saving: used && fromShop ? fromShop.typical - used.typical : null, check: secondHandCheck(item, used && { second_hand_good: used.low, second_hand_fair: used.typical }) };
}
/** One plain sentence about the figure on the list, or nothing. */
export function verdict(item, p, pounds) {
  if (!p || p.target == null) return null; const { used, fresh, target } = p; const wantsNew = item.acquisition === 'new';
  if (wantsNew && fresh) return target < fresh.low ? `The list says ${pounds(target)}. Nobody sells it new for that` : target > fresh.high ? `The list says ${pounds(target)}, more than any price found` : null;
  if (!used) return null; if (target < used.low) return `The list says ${pounds(target)}, less than even a good second-hand price`;
  if (fresh && target >= fresh.typical) return `The list allows ${pounds(target)}, enough to buy it new`;
  if (fresh && target >= fresh.low) return `The list allows ${pounds(target)}: enough for the cheapest new one, ${pounds(fresh.low)}, not for the usual ${pounds(fresh.typical)}`;
  return target > used.high ? `The list allows ${pounds(target)}, more than second-hand should cost` : null;
}

/** One stockpile: how far along, and the pace that finishes it. */
export function pile(s) {
  const goal = Number(s.quantity_to_collect ?? 0); const held = Number(s.quantity_held ?? 0); const left = Number(s.quantity_outstanding ?? Math.max(0, goal - held)); const whole = !/m²|m2|m³|tonne|^kg$|^m$/.test(s.unit ?? ''); const q = (n) => (whole ? Math.ceil(n) : Math.round(n * 10) / 10);
  return { goal: q(goal), held: q(held), left: q(left), part: goal ? held / goal : 0, done: left <= 0, spare: Number(s.wastage_pct ?? 0), rate: left > 0 && s.required_rate_per_month ? q(Number(s.required_rate_per_month)) : null, sure: isTrusted(s.quantity_confidence), priced: isTrusted(s.price_confidence), used: left > 0 ? s.outstanding_cost_reclaimed : null, fresh: left > 0 ? s.outstanding_cost_new : null };
}
