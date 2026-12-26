// plan.js - the renovation, read for a screen. Pure: rows in, values
// out. Placement, order, filters, readiness and priority are the
// engines'; this gathers their answers into bars, days and lists.
import { colStart, colEnd, byOrder, childOrder, byTrade, byRoom, bySearch, isParked, themeLabel, tradeGroups, isQuickJob, roomOf, WHOLE_HOUSE, PARKED } from '../../engine/roadmap-model.js';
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

/** Narrow by trade, room, kind and words without orphaning a job from
 *  its project, or emptying a project whose own name matched. Small jobs
 *  can be left out: repairs and upkeep that belong to no project. */
export function narrow(items, { trade, room, kind, q, small } = {}) {
  const all = small === 'off' ? items.filter((i) => !isQuickJob(i)) : items; if (!trade && !room && !kind && !q?.trim()) return all;
  const hit = new Set(bySearch(byRoom(byTrade(all, trade), room), q).filter((i) => !kind || i.kind === kind).map((i) => i.id)); const by = new Map(all.map((i) => [i.id, i]));
  const keep = new Set(hit); for (const id of hit) for (let up = by.get(id)?.parent_id; up && by.has(up) && !keep.has(up); up = by.get(up).parent_id) keep.add(up);
  if (q?.trim() && !trade && !room && !kind) for (const i of all) if (hit.has(i.parent_id)) keep.add(i.id);
  return all.filter((i) => keep.has(i.id));
}

const col = (n) => (n <= 1 ? 0 : Math.min(3, n - 1));
/** Among jobs in one project, what must come first comes first. */
function inTurn(kids, links) {
  const first = between(links, 'must_precede'); const mine = new Map(kids.map((k) => [k.id, k])); const deep = new Map();
  const depth = (id, seen = new Set()) => { if (deep.has(id)) return deep.get(id); if (seen.has(id)) return 0; seen.add(id); const n = Math.max(0, ...first.filter((l) => l.to_id === id && mine.has(l.from_id)).map((l) => depth(l.from_id, seen) + 1)); deep.set(id, n); return n; };
  return [...kids].sort((a, b) => colStart(a) - colStart(b) || depth(a.id) - depth(b.id) || childOrder(a, b));
}
const family = (items) => { const by = new Map(); for (const i of items) if (i.parent_id) by.set(i.parent_id, [...(by.get(i.parent_id) ?? []), i]); return by; };
/** A bar: where it starts and ends (0 done, 1 now, 2 next, 3 later), and
 *  what opens inside it. A project opens into its jobs and a job into
 *  its steps. A job set aside is under Parked, so it is not in here. */
function bar(i, at) {
  const kids = (at.kids.get(i.id) ?? []).filter((k) => k.kind !== 'purchase' && k.status !== 'dropped' && (k.level === 'step' ? i.level !== 'project' : k.status === 'done' || (isOpen(i) && !isParked(k)))); const done = kids.filter((k) => k.status === 'done');
  return { id: i.id, title: i.title, item: i, from: col(colStart(i)), to: col(colEnd(i)), kids: inTurn(at.done ? kids : kids.filter((k) => k.status !== 'done'), at.links).map((k) => bar(k, at)), done: done.length, total: kids.length };
}
const pack = (id, title, bars) => { const live = bars.filter((b) => b.from > 0); const of = live.length ? live : bars; return { id, title, item: null, from: Math.min(...of.map((b) => b.from)), to: Math.max(...of.map((b) => b.to)), kids: bars, done: bars.filter((b) => b.item.status === 'done').length, total: bars.length }; };
const order = (a, b) => a.from - b.from || (a.to - a.from) - (b.to - b.from) || (a.item?.priority ?? 1e9) - (b.item?.priority ?? 1e9);

/** Every row drawn in a bar, however deep. */
const within = (b) => [b.item, ...b.kids.flatMap(within)].filter(Boolean);

/**
 * The timeline: phases, and in each the bars. A project is a bar that
 * opens. Loose jobs draw as themselves until there are more than three,
 * and then gather under what they are for, so a long list still reads.
 * An open job whose project is finished, dropped or elsewhere is drawn
 * by itself: it still has to be done.
 */
export function board(items, ctx, { done = true, links = [] } = {}) {
  const jobs = jobsOf(items); const by = new Map(items.map((i) => [i.id, i])); const at = { kids: family(items), links, done }; const draw = (i) => bar(i, at); const flat = (list) => new Set(list.map(draw).flatMap(within).map((i) => i.id));
  const tops = items.filter((i) => isWork(i) && i.level !== 'step' && !by.has(i.parent_id)); const mine = tops.filter((i) => isOpen(i) && !isParked(i)); const drawn = flat(mine); const lost = new Set(jobs.live.filter((i) => !drawn.has(i.id)).map((i) => i.id));
  const live = [...mine, ...jobs.live.filter((i) => lost.has(i.id) && !lost.has(i.parent_id))]; const groups = new Map(); for (const i of live) { const k = i.phase ?? 'none'; groups.set(k, [...(groups.get(k) ?? []), i]); }
  const phases = [...PHASES.map(([k]) => k), 'none'].filter((k) => groups.has(k)).map((key) => {
    const here = groups.get(key); const loose = here.filter((i) => i.level !== 'project').sort(byOrder); const bars = [...here.filter((i) => i.level === 'project'), ...(loose.length <= 3 ? loose : [])].map(draw);
    if (loose.length > 3) { const why = new Map(); for (const i of loose) { const t = i.theme ?? 'none'; why.set(t, [...(why.get(t) ?? []), i]); } for (const [t, list] of why) bars.push(list.length === 1 ? draw(list[0]) : pack(`${key}:${t}`, themeLabel({ theme: t }, ctx), list.map(draw).sort(order))); }
    const inside = new Set(bars.flatMap(within).map((i) => i.id)); return { key, label: phaseName(key), bars: bars.sort(order), count: jobs.live.filter((i) => inside.has(i.id)).length };
  });
  const over = tops.filter((i) => i.status === 'done'); const shown = new Set([...flat(live), ...flat(over)]);
  return { phases, finished: done ? [...over, ...jobs.done.filter((i) => !shown.has(i.id))].map(draw) : [], parked: jobs.parked };
}

const inBand = (c) => Math.min(3, c - 1);
/**
 * The roadmap read four ways, from one count of the jobs. Every open job
 * is in each reading exactly once: in its bar, in the band it starts in,
 * under who does it, under where it is, or in what is parked.
 */
export function readings(items, ctx, { done = true, links = [] } = {}) {
  const jobs = jobsOf(items); const rooms = new Map(); for (const i of jobs.live) { const k = roomOf(i) ?? WHOLE_HOUSE; rooms.set(k, [...(rooms.get(k) ?? []), i]); }
  return { live: jobs.live, parked: jobs.parked, done: done ? jobs.done : [], line: board(items, ctx, { done, links }),
    when: [1, 2, 3].map((b) => ({ key: b, label: BANDS[b], items: jobs.live.filter((i) => inBand(colStart(i)) === b), still: jobs.live.filter((i) => inBand(colStart(i)) < b && inBand(colEnd(i)) >= b) })),
    trade: tradeGroups(jobs.live, ctx), room: [...rooms].map(([k, list]) => ({ key: k, label: k, items: list })).sort((a, b) => Number(a.key === WHOLE_HOUSE) - Number(b.key === WHOLE_HOUSE) || b.items.length - a.items.length) };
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

const STATE = { ready: 'Ready to start', waiting_on_work: 'Waits for other work', waiting_on_materials: 'Waits for materials', waiting_on_money: 'Not paid for yet', blocked: 'Stopped', not_decided: 'Not decided', closed: 'Finished' };
export const readyWord = (r) => STATE[r] ?? 'Not known';
/** Priority, in a sentence somebody could argue with. */
export function whyHere(e = {}) {
  if (!e.base) return []; const of = (n) => ['', 'least', 'a little', 'middling', 'a lot', 'most'][n] ?? 'middling';
  return [{ label: 'The room', value: e.room_weight, word: of(e.room_weight) }, { label: 'What it is for', value: e.theme_weight, word: of(e.theme_weight) }, { label: 'What it buys', value: e.benefit_weight, word: of(e.benefit_weight) }, e.unblocks ? { label: `Frees ${e.unblocks} other${e.unblocks === 1 ? '' : 's'}`, add: e.unblocks_bonus } : null, e.decay_pressure ? { label: 'Getting worse with age', add: e.decay_pressure } : null, e.blocked_by ? { label: `Waits on ${e.blocked_by}`, add: e.blocked_penalty } : null].filter(Boolean);
}
export { PARKED, WHOLE_HOUSE, roomOf };
