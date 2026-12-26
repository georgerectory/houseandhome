// route.js - the shortest way round. The house decides what comes before
// what (upstairs first, floors last); inside each of those legs the rooms
// are put in the order that wastes fewest steps, every order considered.
import { rects, sides, walk } from '../../kernel/places.js';

/** The jobs of a round as stops: one room, everything to do in it. */
export function stopsOf(jobs) {
  const out = []; for (const j of jobs) { const id = j.room?.id ?? null; const last = out.at(-1); if (last && last.room === id) last.jobs.push(j); else out.push({ room: id, name: j.room?.name ?? 'Outside', level: j.level, x: j.x, y: j.y, wet: j.chore.order >= 4, jobs: [j] }); } return out;
}

/**
 * Reorder stops for the shortest walk, without moving any across the line
 * between one leg and the next. A leg is a floor of the house, in a pass.
 * Worked backwards from the end, so a leg finishes near the next one.
 */
export function shortest(stops, graph, start) {
  const far = new Map(); const d = (a, b) => { if (a === b || !a || !b) return 0; const k = `${a}|${b}`; if (!far.has(k)) far.set(k, walk(graph, a, b).metres); return far.get(k); };
  const legs = []; for (const s of stops) { const last = legs.at(-1); if (last && last[0].level === s.level && last[0].wet === s.wet && last.length < 9) last.push(s); else legs.push([s]); }
  // after(room) is the least walking still to do on leaving `room`.
  let after = () => 0; const plan = [];
  for (const leg of [...legs].reverse()) {
    const n = leg.length; const all = (1 << n) - 1; const next = after; const memo = new Map();
    const best = (i, seen) => { if (seen === all) return { m: next(leg[i].room), to: -1 }; const k = i * 1024 + seen; if (memo.has(k)) return memo.get(k); let b = { m: Infinity, to: -1 }; for (let j = 0; j < n; j++) if (!(seen & (1 << j))) { const m = d(leg[i].room, leg[j].room) + best(j, seen | (1 << j)).m; if (m < b.m - 1e-9) b = { m, to: j }; } memo.set(k, b); return b; };
    const enter = (from) => leg.reduce((b, s, i) => { const m = d(from, s.room) + best(i, 1 << i).m; return m < b.m - 1e-9 ? { m, i } : b; }, { m: Infinity, i: 0 });
    plan.unshift((from) => { const out = []; let { i } = enter(from); let seen = 1 << i; while (i >= 0) { out.push(leg[i]); i = best(i, seen).to; if (i >= 0) seen |= 1 << i; } return out; }); after = (from) => enter(from).m;
  }
  const out = []; let at = start; for (const p of plan) { const leg = p(at); out.push(...leg); at = leg.at(-1).room ?? at; }
  // The last dry room and the first floor may be the same: one stop, floor last.
  return out.reduce((a, s) => { const was = a.at(-1); if (was && was.room === s.room) a[a.length - 1] = { ...was, jobs: [...was.jobs, ...s.jobs] }; else a.push(s); return a; }, []);
}

const near = ([x0, y0, x1, y1], p) => Math.hypot(Math.max(x0 - p.x, 0, p.x - x1), Math.max(y0 - p.y, 0, p.y - y1));
/** The walk as it would be drawn: square through each doorway, and round
 *  the corner of a room that is not a plain box, never through a wall. */
export function bend(path, building) {
  const door = new Map(building.openings.map((o) => [`door:${o.id}`, o])); const beside = (p) => (door.has(p.id) ? sides(building, door.get(p.id)).filter((x) => x.room) : []); const room = (id) => building.rooms.find((r) => r.id === id);
  const ends = new Map((building.stairs ?? []).flatMap((t) => [[`foot:${t.id}`, t.from], [`head:${t.id}`, t.to]])); const of = (p) => (p.room ? [p.room] : ends.has(p.id) ? [ends.get(p.id)] : beside(p).map((x) => x.room.id));
  const shared = (p, q) => of(p).find((x) => of(q).includes(x));
  const out = []; const put = (p) => { const l = out.at(-1); if (!l || l.level !== p.level || Math.hypot(l.x - p.x, l.y - p.y) > 0.01) out.push({ x: p.x, y: p.y, level: p.level, room: p.room ?? null }); };
  path.forEach((q, i) => {
    const p = path[i - 1]; const r = p && p.level === q.level ? room(shared(p, q)) : null; if (!r) { put(q); return; }
    const into = (d) => { const x = beside(d).find((y) => y.room.id === r.id); return x ? { x: x.x, y: x.y, level: q.level } : null; }; const from = into(p); const to = into(q); if (from) put(from); if (rects(r).length > 1) corner(from ?? p, to ?? q, r).forEach(put); if (to) put(to); put(q);
  });
  return out;
}
/** A step short of where two parts of a room join, and a step past it. */
function corner(p, q, r) {
  const at = (t) => rects(r).reduce((a, b) => (near(b, t) < near(a, t) - 1e-6 ? b : a)); const [a, b] = [at(p), at(q)]; if (a === b) return [];
  const P = [p.x, p.y]; const v = [q.x - p.x, q.y - p.y];
  for (const k of [0, 1]) { // k is the way that both parts share
    const [lo, hi] = [Math.max(a[k], b[k]), Math.min(a[k + 2], b[k + 2])]; if (lo >= hi) continue; const o = 1 - k; const line = (Math.max(a[o], b[o]) + Math.min(a[o + 2], b[o + 2])) / 2; const t = Math.abs(v[o]) > 0.01 ? (line - P[o]) / v[o] : 0.5; const half = (lo + hi) / 2;
    const along = Math.min(Math.max(P[k] + v[k] * t, Math.min(lo + 0.35, half)), Math.max(hi - 0.35, half));
    return [a, b].map((box) => { const mid = (box[o] + box[o + 2]) / 2; const across = line + Math.sign(mid - line) * Math.min(0.2, Math.abs(mid - line)); return { x: k ? across : along, y: k ? along : across, level: q.level }; });
  }
  return [];
}

/** Where the feet go: { metres, path } through every stop, in order. */
export function footsteps(stops, graph, start) {
  let metres = 0; const path = []; let from = start; for (const s of stops) { if (!s.room || s.room === from) continue; const w = walk(graph, from, s.room); if (!Number.isFinite(w.metres)) continue; metres += w.metres; path.push(...w.path.slice(path.length ? 1 : 0).map((id) => graph.nodes.get(id)).map((n) => ({ id: n.id, x: n.x, y: n.y, level: n.level, room: n.room }))); from = s.room; } return { metres, path };
}
