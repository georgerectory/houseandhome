// round.js - planning a round and keeping it while it is walked. The sums
// are pure; the one thing kept is the round you are in the middle of.
import { signal } from '../../vendor/ui.js';
import { planRound } from '../../domain/chores.js';
import { walkGraph, purpose } from '../../kernel/places.js';
import { stopsOf, shortest } from './route.js';

export const TOGETHER = 'both';
export const part = (j) => `${j.chore}|${j.room ?? ''}`;

/** Two people and one round: a job that is somebody's stays theirs, the
 *  rest is cut in two where the walk is, so nobody follows the other
 *  about. Nobody is given more than the minutes they said. */
export function shareOut(chores, people, minutes) {
  const load = new Map(people.map((p) => [p.id, 0])); const by = new Map(); const give = (c, id) => { by.set(c.id, id); load.set(id, load.get(id) + c.minutes); };
  for (const c of chores) if (load.has(c.assigned_to) && load.get(c.assigned_to) + c.minutes <= minutes) give(c, c.assigned_to);
  const half = chores.reduce((a, c) => a + c.minutes, 0) / people.length; let i = 0;
  for (const c of chores) { if (by.has(c.id) || c.assigned_to) continue; while (i < people.length - 1 && load.get(people[i].id) + c.minutes / 2 > half) i += 1; const order = [...people.slice(i), ...people.slice(0, i)]; const p = order.find((x) => load.get(x.id) + c.minutes <= minutes); if (p) give(c, p.id); }
  return by;
}

/** A plan worth keeping: [{ who, minutes, stops: [{ room, name, level, x, y, jobs: [{ chore, room, minutes }] }] }]. */
export function plan({ chores, logs, today, minutes, who, people, building }) {
  const graph = walkGraph(building); const start = (building.rooms.find((r) => r.id === 'hall' || purpose(r) === 'hall') ?? building.rooms[0]).id; const two = who === TOGETHER;
  const r = planRound({ chores, logs, today, minutes: two ? minutes * people.length : minutes, who: two || !who ? null : who, building }); const seen = [...new Map(r.jobs.map((j) => [j.chore.id, j.chore])).values()]; const by = two ? shareOut(seen, people, minutes) : null;
  const legs = two ? people.map((p) => ({ who: p.id, jobs: r.jobs.filter((j) => by.get(j.chore.id) === p.id) })) : [{ who: who || null, jobs: r.jobs }];
  return legs.filter((l) => l.jobs.length).map((l) => ({ who: l.who, minutes: [...new Map(l.jobs.map((j) => [j.chore.id, j.chore.minutes])).values()].reduce((a, m) => a + m, 0), stops: shortest(stopsOf(l.jobs), graph, start).map((s) => ({ room: s.room, name: s.name, level: s.level, x: s.x, y: s.y, jobs: s.jobs.map((j) => ({ chore: j.chore.id, room: j.room?.id ?? null })) })) }));
}
/** How much of a round is still to do: a job in three rooms counts a
 *  third for each. */
export function minutesLeft(leg, chores, done) { const parts = leg.stops.flatMap((s) => s.jobs); return Math.round(parts.filter((j) => !done(j)).reduce((a, j) => a + (chores.find((c) => c.id === j.chore)?.minutes ?? 0) / parts.filter((x) => x.chore === j.chore).length, 0)); }

/** How often it is really done, when that is not what was said: the
 *  middle gap of the last few, if there are enough to go on. */
export function trueRhythm(chore, logs) {
  const days = [...new Set(logs.filter((l) => l.chore_id === chore.id && !l.undone && !l.skipped).map((l) => l.done_on))].sort().slice(-7); if (days.length < 4) return null;
  const gaps = days.slice(1).map((d, i) => Math.round((Date.parse(d) - Date.parse(days[i])) / 864e5)).sort((a, b) => a - b); const mid = gaps[Math.floor(gaps.length / 2)]; return mid && Math.abs(mid / chore.every_days - 1) > 0.35 && Math.abs(mid - chore.every_days) > 1 ? mid : null;
}

// Once something is ticked the round stays put until it is finished, or
// until a different one is asked for: the list must not move under you.
const KEY = 'hh-round'; const kept = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
/** { day, id, legs, ticks: { part: true } } or null */
export const going = signal(kept());
export const keepRound = (r) => { going.value = r; try { if (r) localStorage.setItem(KEY, JSON.stringify(r)); else localStorage.removeItem(KEY); } catch { /* this visit only */ } };
