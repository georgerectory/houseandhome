// chores.js - what needs doing, in what order, by whom.
//
// Need, not dates. A job is judged by how far past its own rhythm it
// is: a day late on the bins matters, a week late on the skirting does
// not. Nothing here ever counts "overdue": a missed week should cost a
// longer round next time, never a wall of red.
import { daysBetween, addDays } from '../kernel/time.js';
import { purpose, centre, walk, walkGraph } from '../kernel/places.js';

/** The last time it was done, from the log or from the job itself, the
 *  newer of the two: a job written down as done today is not due because
 *  the log is a week behind. `done_by` is null when nobody was named. */
export function lastDone(chore, logs) {
  const l = logs.filter((x) => x.chore_id === chore.id && !x.undone && !x.skipped).reduce((a, x) => (!a || x.done_on > a.done_on ? x : a), null);
  return chore.last_done_on && !(l?.done_on >= chore.last_done_on) ? { chore_id: chore.id, done_on: chore.last_done_on, done_by: null } : l;
}

/** 0 just done, 1 due, over 1 wanting it. Seasonal jobs sleep out of season. */
export function need(chore, logs, today) {
  if (chore.status !== 'active') return 0;
  const month = +today.slice(5, 7);
  if (chore.months?.length && !chore.months.includes(month)) return 0;
  const last = lastDone(chore, logs)?.done_on; const snooze = logs.filter((l) => l.chore_id === chore.id && l.skipped && !l.undone).reduce((a, l) => (l.done_on > a ? l.done_on : a), '');
  if (snooze && daysBetween(snooze, today) < Math.max(1, Math.round(chore.every_days / 3))) return 0;
  if (!last) return 1;
  return Math.max(0, daysBetween(last, today) / chore.every_days);
}
export const dueOn = (chore, logs, today) => { const last = lastDone(chore, logs)?.done_on; return last ? addDays(last, chore.every_days) : today; };

/** Lateness helps, up to a point, so a neglected trifle cannot outrank
 *  the kitchen forever; importance and being quick help too. */
export const score = (chore, logs, today) => { const n = need(chore, logs, today); return n < 0.85 ? 0 : (Math.min(n, 2.5) * chore.importance) / Math.sqrt(Math.max(3, chore.minutes)); };

export const RHYTHMS = [{ id: 'day', label: 'Daily', max: 2 }, { id: 'week', label: 'Weekly', max: 13 }, { id: 'month', label: 'Monthly', max: 60 }, { id: 'season', label: 'Seasonal', max: 200 }, { id: 'year', label: 'Yearly', max: 1e9 }];
export const rhythm = (c) => RHYTHMS.find((r) => c.every_days <= r.max);
export const sayEvery = (d) => ({ 1: 'every day', 2: 'every other day', 7: 'every week', 14: 'every fortnight', 30: 'every month', 91: 'every three months', 182: 'twice a year', 365: 'every year' }[d] ?? (d % 7 === 0 ? `every ${d / 7} weeks` : d > 45 ? `every ${Math.round(d / 30)} months` : `every ${d} days`));

export const roomsFor = (chore, building) => building.rooms.filter((r) => chore.rooms?.includes(purpose(r)) || chore.rooms?.includes(r.id));

/**
 * The best round for the minutes there are: choose by need, then put it
 * in an order a cleaner would: high and dry before low and wet, upstairs
 * before down, floors last, and the shortest walk between.
 * Returns { jobs: [{ chore, room, x, y, level }], minutes, metres, path }.
 */
export function planRound({ chores, logs, today, minutes = 20, who = null, building, start = 'hall' }) {
  const ranked = chores.filter((c) => c.kind !== 'admin' && (!who || !c.assigned_to || c.assigned_to === who)).map((c) => ({ c, s: score(c, logs, today) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.c.title.localeCompare(b.c.title));
  const chosen = []; let left = minutes;
  for (const { c } of ranked) if (c.minutes <= left) { chosen.push(c); left -= c.minutes; }
  const graph = walkGraph(building); const elev = new Map(building.levels.map((l) => [l.id, l.elevation]));
  const jobs = chosen.flatMap((c) => { const rs = roomsFor(c, building); return (rs.length ? rs : [null]).map((r, i, all) => ({ chore: c, room: r, first: i === 0, last: i === all.length - 1 })); });
  // Two passes, so floors come after everything that drops onto them.
  const pass = (j) => (j.chore.order >= 4 ? 1 : 0); const ordered = []; const hall = building.rooms.find((r) => r.id === start || purpose(r) === start) ?? building.rooms[0]; let at = hall.id;
  for (const p of [0, 1]) {
    let rest = jobs.filter((j) => pass(j) === p);
    while (rest.length) {
      const top = Math.max(...rest.map((j) => elev.get(j.room?.level) ?? -9)); const here = rest.filter((j) => (elev.get(j.room?.level) ?? -9) === top);
      const near = here.map((j) => ({ j, d: j.room ? walk(graph, at, j.room.id).metres : 99 })).sort((a, b) => a.d - b.d || a.j.chore.order - b.j.chore.order)[0].j;
      // Finish a room before leaving it.
      const same = here.filter((j) => j.room?.id === near.room?.id).sort((a, b) => a.chore.order - b.chore.order);
      ordered.push(...same); rest = rest.filter((j) => !same.includes(j)); if (near.room) at = near.room.id;
    }
  }
  let metres = 0; const path = []; let from = hall.id;
  for (const j of ordered) { if (!j.room) continue; const w = walk(graph, from, j.room.id); metres += w.metres; path.push(...w.path.map((id) => graph.nodes.get(id)).map((n) => ({ x: n.x, y: n.y, level: n.level, room: n.room }))); from = j.room.id; }
  return { jobs: ordered.map((j) => { const [x, y] = j.room ? centre(j.room) : [0, 0]; return { ...j, x, y, level: j.room?.level ?? null }; }), chores: chosen, minutes: chosen.reduce((a, c) => a + c.minutes, 0), metres, path };
}

/** How much each room wants attention, 0 to 1, for tinting the drawing. */
export function roomNeed(chores, logs, today, building) {
  const out = {}; for (const c of chores) { const n = need(c, logs, today); for (const r of roomsFor(c, building)) out[r.id] = Math.max(out[r.id] ?? 0, Math.min(1, (n - 0.4) / 1.2) * (0.5 + c.importance / 10)); }
  return out;
}

/** Who has done what lately, in minutes: a fact, not a league table. */
export const shared = (chores, logs, people, today, days = 28) => people.map((p) => ({ person: p, minutes: logs.filter((l) => l.done_by === p.id && !l.undone && !l.skipped && daysBetween(l.done_on, today) < days).reduce((a, l) => a + (chores.find((c) => c.id === l.chore_id)?.minutes ?? 0), 0) }));
