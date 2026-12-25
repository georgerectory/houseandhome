// plan.js - the renovation, read for a screen. Pure: rows in, values
// out. Placement, order, filters, readiness and priority are the
// engines'; this gathers their answers into bars, days and lists.
import { colStart, colEnd, topLevel, barKids, stepsOf, byOrder, childOrder, byTrade, byRoom, bySearch, isParked, themeLabel, isQuickJob, PARKED } from '../../engine/roadmap-model.js';
import { whatCanIDoToday } from '../../engine/readiness.js';
import { itemsOf } from '../../engine/checklist.js';
import { TRUSTED } from '../../engine/format.js';

export const THEMES = [['make_safe', 'Make safe'], ['make_dry', 'Make dry'], ['make_secure', 'Make secure'], ['make_warm', 'Make warm'], ['make_working', 'Make it work'], ['make_clean', 'Make clean'], ['systems_tech', 'Systems'], ['storage', 'Storage'], ['cosmetic', 'Looks'], ['outdoor', 'Outdoors'], ['comfort', 'Comfort']].map(([key, label], i) => ({ key, label, sort_order: (i + 1) * 10 }));
export const PHASES = [['before_purchase', 'Before buying'], ['move_in', 'Moving in'], ['strip_out', 'Stripping out'], ['first_year', 'First year'], ['second_year', 'Second year'], ['extension', 'Extension'], ['fit_out', 'Fitting out'], ['garden', 'Garden'], ['ongoing', 'Every year']];
export const phaseName = (k) => PHASES.find(([p]) => p === k)?.[1] ?? 'Not placed yet';
export const themeName = (k) => THEMES.find((t) => t.key === k)?.label ?? 'General';
/** P0 to P29: what kind of work, as the schema names them. */
export const WORK_PHASES = ['Purchase, legal, finance', 'Surveys and design', 'Site and safety', 'Salvage and protection', 'Garden and site clearance', 'Strip-out', 'Waste', 'Make watertight', 'Damp and drying', 'Structure and masonry', 'Roof and chimneys', 'Drainage and outside walls', 'Electrical first fix', 'Plumbing and heating first fix', 'Insulation', 'Plaster and wall finishes', 'Floors, ceilings, carpentry', 'Basic setup', 'Planning and regulations', 'Extension', 'Kitchen and bathrooms', 'Second fix and decoration', 'Windows and doors', 'Hard landscaping', 'Planting', 'Furniture', 'Technology and security', 'Workshop and tools', 'Lifestyle', 'Getting ready to sell'];
export const workPhaseName = (k) => (k == null || k === '' ? null : WORK_PHASES[Number(String(k ?? '').replace(/^P/, ''))] ?? null);
/** How a thing is come by. */
export const HOW = { new: 'New', used: 'Second-hand', reclaimed: 'Reclaimed', salvaged: 'Salvaged', made: 'Made', either: 'New or second-hand', hire: 'Hired', owned: 'Already here', gift: 'A present' };
export const BANDS = ['Done', 'Now', 'Next', 'Later'];
export const nice = (s) => { const t = String(s ?? '').replace(/[_-]/g, ' ').trim(); return t ? t[0].toUpperCase() + t.slice(1) : ''; };

const CLOSED = new Set(['done', 'dropped']);
export const isOpen = (i) => !CLOSED.has(i.status);
/** A list to tick on the day, not a job: it has boxes and says so. */
export const isChecklist = (i) => itemsOf(i.details).length > 0 && (i.tags ?? []).some((t) => t === 'viewing' || t === 'checklist' || t.startsWith('tier:'));
export const isWork = (i) => i.kind !== 'purchase' && !isChecklist(i);

/** The jobs themselves, each counted once and the same way everywhere: no
 *  headings, no steps, and parked if it or its project is. */
export function jobsOf(items) {
  const by = new Map(items.map((i) => [i.id, i])); const jobs = items.filter((i) => isWork(i) && i.level !== 'project' && i.level !== 'step' && i.status !== 'dropped');
  const off = (i) => isParked(i) || (by.has(i.parent_id) && isParked(by.get(i.parent_id))); const open = jobs.filter(isOpen).sort(byOrder);
  return { live: open.filter((i) => !off(i)), parked: open.filter(off), done: jobs.filter((i) => i.status === 'done').sort((a, b) => String(b.resolved_at ?? '').localeCompare(String(a.resolved_at ?? ''))) };
}

/** Narrow by trade, room and words without orphaning a job from its
 *  project, or emptying a project whose own name matched. */
export function narrow(items, { trade, room, q } = {}) {
  if (!trade && !room && !q?.trim()) return items;
  const hit = new Set(bySearch(byRoom(byTrade(items, trade), room), q).map((i) => i.id)); const all = new Map(items.map((i) => [i.id, i]));
  const keep = new Set(hit); for (const id of hit) for (let up = all.get(id)?.parent_id; up && all.has(up); up = all.get(up).parent_id) keep.add(up);
  if (q?.trim() && !trade && !room) for (const i of items) if (hit.has(i.parent_id)) keep.add(i.id);
  return items.filter((i) => keep.has(i.id));
}

const col = (n) => (n <= 1 ? 0 : Math.min(3, n - 1));
/** Among jobs in one project, what must come first comes first. */
function inTurn(kids, links) {
  const first = between(links, 'must_precede'); const mine = new Map(kids.map((k) => [k.id, k])); const deep = new Map();
  const depth = (id, seen = new Set()) => { if (deep.has(id)) return deep.get(id); if (seen.has(id)) return 0; seen.add(id); const n = Math.max(0, ...first.filter((l) => l.to_id === id && mine.has(l.from_id)).map((l) => depth(l.from_id, seen) + 1)); deep.set(id, n); return n; };
  return [...kids].sort((a, b) => colStart(a) - colStart(b) || depth(a.id) - depth(b.id) || childOrder(a, b));
}
/** A bar: where it starts and ends (0 done, 1 now, 2 next, 3 later). */
function bar(i, ctx, links) {
  const kids = (i.level === 'project' ? barKids(i, ctx) : stepsOf(i, ctx)).filter((k) => k.kind !== 'purchase' && k.status !== 'dropped');
  return { id: i.id, title: i.title, item: i, from: col(colStart(i)), to: col(colEnd(i)), kids: inTurn(kids, links).map((k) => bar(k, ctx, links)), done: kids.filter((k) => k.status === 'done').length, total: kids.length };
}
const pack = (id, title, bars) => { const live = bars.filter((b) => b.from > 0); const of = live.length ? live : bars; return { id, title, item: null, from: Math.min(...of.map((b) => b.from)), to: Math.max(...of.map((b) => b.to)), kids: bars, done: bars.filter((b) => b.item.status === 'done').length, total: bars.length }; };
const order = (a, b) => a.from - b.from || (a.to - a.from) - (b.to - b.from) || (a.item?.priority ?? 1e9) - (b.item?.priority ?? 1e9);

/**
 * The timeline: phases, and in each the bars. A project is a bar that
 * opens. Loose jobs draw as themselves until there are more than three,
 * and then gather under what they are for, so a long list still reads.
 */
export function board(items, ctx, { small = true, links = [] } = {}) {
  const tops = topLevel(items).filter((i) => isWork(i) && i.status !== 'dropped' && (small || !isQuickJob(i)));
  const live = tops.filter((i) => i.status !== 'done' && !isParked(i)); const groups = new Map();
  for (const i of live) { const k = i.phase ?? 'none'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); }
  const phases = [...PHASES.map(([k]) => k), 'none'].filter((k) => groups.has(k)).map((key) => {
    const mine = groups.get(key); const projects = mine.filter((i) => i.level === 'project'); const loose = mine.filter((i) => i.level !== 'project').sort(byOrder); let bars = [...projects, ...(loose.length <= 3 ? loose : [])].map((i) => bar(i, ctx, links));
    if (loose.length > 3) { const by = new Map(); for (const i of loose) { const t = i.theme ?? 'none'; if (!by.has(t)) by.set(t, []); by.get(t).push(i); } for (const [t, list] of by) bars.push(list.length === 1 ? bar(list[0], ctx, links) : pack(`${key}:${t}`, themeLabel({ theme: t }, ctx), list.map((i) => bar(i, ctx, links)).sort(order))); }
    bars = bars.sort(order); return { key, label: phaseName(key), bars, count: mine.reduce((n, i) => n + (i.level === 'project' ? barKids(i, ctx).filter((k) => isWork(k) && isOpen(k) && !isParked(k)).length : 1), 0) };
  });
  return { phases, finished: tops.filter((i) => i.status === 'done').map((i) => bar(i, ctx, links)), parked: jobsOf(items).parked };
}

// --- What waits on what ----------------------------------------------
const between = (links, kind) => (links ?? []).filter((l) => l.kind === kind && !l.valid_to && l.from_type === 'work_item' && l.to_type === 'work_item');
export function ties(id, items, links) {
  const by = new Map(items.map((i) => [i.id, i])); const get = (list, side) => list.map((l) => by.get(l[side])).filter(Boolean);
  const first = between(links, 'must_precede'); const need = between(links, 'requires_material');
  return { before: get(first.filter((l) => l.to_id === id), 'from_id'), after: get(first.filter((l) => l.from_id === id), 'to_id'), needs: get(need.filter((l) => l.from_id === id), 'to_id'), usedBy: get(need.filter((l) => l.to_id === id), 'from_id') };
}

/** What everything inside a project comes to: its jobs, and each thing
 *  they need once. Finished work counts what was paid. */
export function inAll(id, items, links) {
  const kids = items.filter((i) => i.parent_id === id && i.status !== 'dropped'); const ids = new Set(kids.map((k) => k.id)); const needs = new Set(between(links, 'requires_material').filter((l) => ids.has(l.from_id)).map((l) => l.to_id));
  const all = [...kids, ...items.filter((i) => needs.has(i.id) && !ids.has(i.id) && i.acquisition !== 'owned' && i.status !== 'dropped')]; const open = all.filter(isOpen); const sum = (l, k) => l.reduce((n, i) => n + (Number(i[k]) || 0), 0);
  return { left: sum(open, 'cost_expected'), sure: sum(open.filter((i) => TRUSTED.has(i.cost_confidence)), 'cost_expected'), spent: sum(all.filter((i) => i.status === 'done'), 'spent_actual'), unknown: open.filter((i) => i.cost_expected == null).length, jobs: kids.length, buys: all.length - kids.length };
}

const BAND = { now: 0, next: 1, later: 2, someday: 3 }; const soon = (a, b) => (BAND[a.horizon] ?? 3) - (BAND[b.horizon] ?? 3) || (a.priority ?? 1e9) - (b.priority ?? 1e9);
/** The jobs these two could start now: ready, theirs to do, not a heading
 *  and not a step inside something else. */
export function doable(rows, items, opts = {}) {
  const by = new Map(items.map((i) => [i.id, i]));
  return whatCanIDoToday(rows.map((r) => ({ ...by.get(r.id), ...r })).filter((r) => isWork(r) && r.level !== 'project' && r.level !== 'step' && r.performed_by !== 'contractor' && r.horizon !== 'someday'), opts).sort((a, b) => Number(!a.duration_known) - Number(!b.duration_known) || soon(a, b));
}
/** What cannot start, and the open things in its way. */
export function stuck(rows, items, links) {
  const by = new Map(items.map((i) => [i.id, i]));
  return rows.map((r) => ({ ...by.get(r.id), ...r })).filter((r) => isWork(r) && ['waiting_on_work', 'waiting_on_materials', 'blocked'].includes(r.readiness)).sort(soon).map((r) => { const t = ties(r.id, items, links); return { job: r, on: r.readiness === 'waiting_on_work' ? t.before.filter(isOpen) : r.readiness === 'waiting_on_materials' ? t.needs.filter((m) => isOpen(m) && m.acquisition !== 'owned') : [] }; });
}
/**
 * What to do about it: the things at the head of each queue, not every
 * link in the chain. Each says how much work it would set going in the
 * end, and what can be started today comes first.
 */
export function holdingUp(list, rows, items, links) {
  const by = new Map(items.map((i) => [i.id, i])); const state = new Map(rows.map((r) => [r.id, r.readiness])); const jam = new Map(list.map((s) => [s.job.id, s]));
  const next = new Map(); for (const l of [...between(links, 'must_precede').map((l) => [l.from_id, l.to_id]), ...between(links, 'requires_material').map((l) => [l.to_id, l.from_id])]) { if (!next.has(l[0])) next.set(l[0], []); next.get(l[0]).push(l[1]); }
  const heads = new Map(); const climb = (s, seen) => { for (const o of s.on) { if (seen.has(o.id)) continue; seen.add(o.id); const up = jam.get(o.id); if (up?.on.length) climb(up, seen); else heads.set(o.id, o); } }; for (const s of list) climb(s, new Set());
  return [...heads.values()].map((item) => { const holds = []; const seen = new Set([item.id]); const walk = [item.id]; while (walk.length) for (const id of next.get(walk.shift()) ?? []) { const i = by.get(id); if (seen.has(id) || !i || !isOpen(i)) continue; seen.add(id); holds.push(i); walk.push(id); } return { item, holds, can: state.get(item.id) === 'ready' }; })
    .sort((a, b) => Number(b.can) - Number(a.can) || b.holds.length - a.holds.length || (a.item.priority ?? 1e9) - (b.item.priority ?? 1e9));
}

/**
 * Clear days against the jobs that would fill them. Each day takes jobs
 * in order until about three quarters of its free hours are spoken for;
 * a job longer than one day takes a run of days if there is one.
 */
export function fillDays(days, jobs, { most = 4 } = {}) {
  const left = jobs.filter((j) => (j.duration_max_minutes ?? j.duration_min_minutes) != null); const used = new Set(); const out = [];
  for (let d = 0; d < days.length && out.length < most; d++) {
    const day = days[d]; if (used.has(day.key)) continue; let room = day.free * 60 * 0.75; const take = []; let run = 1;
    for (const j of [...left]) {
      const need = j.duration_max_minutes ?? j.duration_min_minutes;
      if (need <= room) { take.push(j); room -= need; left.splice(left.indexOf(j), 1); if (take.length === 3) break; } else if (!take.length && day.run > 1 && need <= day.run * day.free * 60 * 0.75) { take.push(j); run = Math.ceil(need / (day.free * 60 * 0.75)); left.splice(left.indexOf(j), 1); break; }
    }
    if (!take.length) continue; for (let r = 0; r < run; r++) if (days[d + r]) used.add(days[d + r].key); out.push({ ...day, jobs: take, taking: run });
  }
  return out;
}

const STATE = { ready: 'Ready to start', waiting_on_work: 'Waits for other work', waiting_on_materials: 'Waits for materials', waiting_on_money: 'Not paid for yet', blocked: 'Stopped', not_decided: 'Not decided', closed: 'Finished' };
export const readyWord = (r) => STATE[r] ?? 'Not known';
/** Priority, in a sentence somebody could argue with. */
export function whyHere(e = {}) {
  if (!e.base) return []; const of = (n) => ['', 'least', 'a little', 'middling', 'a lot', 'most'][n] ?? 'middling';
  return [{ label: 'The room', value: e.room_weight, word: of(e.room_weight) }, { label: 'What it is for', value: e.theme_weight, word: of(e.theme_weight) }, { label: 'What it buys', value: e.benefit_weight, word: of(e.benefit_weight) }, e.unblocks ? { label: `Frees ${e.unblocks} other${e.unblocks === 1 ? '' : 's'}`, add: e.unblocks_bonus } : null, e.decay_pressure ? { label: 'Getting worse with age', add: e.decay_pressure } : null, e.blocked_by ? { label: `Waits on ${e.blocked_by}`, add: e.blocked_penalty } : null].filter(Boolean);
}
export { PARKED };
