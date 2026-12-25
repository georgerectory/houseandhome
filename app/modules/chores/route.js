// route.js - the shortest way round. The house decides what comes before
// what (upstairs first, floors last); inside each of those legs the rooms
// are put in the order that wastes fewest steps, every order considered.
import { walk, rects } from '../../kernel/places.js';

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
/** Turn the corner of a room that is not a plain box, so the line drawn
 *  goes round the wall and not through it. */
export function bend(path, building) {
  const crooked = building.rooms.filter((r) => rects(r).length > 1); const out = []; const mid = (v, lo, hi) => Math.min(Math.max(v, Math.min(lo + 0.35, (lo + hi) / 2)), Math.max(hi - 0.35, (lo + hi) / 2));
  for (const [i, q] of path.entries()) {
    const p = path[i - 1]; const r = p && p.level === q.level && crooked.find((x) => x.level === q.level && [p, q].every((t) => (t.room ? t.room === x.id : rects(x).some((b) => near(b, t) < 0.25))));
    if (r) {
      const at = (t) => rects(r).reduce((a, b) => (near(b, t) < near(a, t) - 1e-6 ? b : a)); const [a, b] = [at(p), at(q)];
      if (a !== b) {
        const [lx, hx] = [Math.max(a[0], b[0]), Math.min(a[2], b[2])]; const [ly, hy] = [Math.max(a[1], b[1]), Math.min(a[3], b[3])];
        if (lx < hx) { const y = (ly + hy) / 2; const t = Math.abs(q.y - p.y) > 0.01 ? (y - p.y) / (q.y - p.y) : 0.5; out.push({ x: mid(p.x + (q.x - p.x) * t, lx, hx), y, level: q.level, room: r.id }); } else if (ly < hy) { const x = (lx + hx) / 2; const t = Math.abs(q.x - p.x) > 0.01 ? (x - p.x) / (q.x - p.x) : 0.5; out.push({ x, y: mid(p.y + (q.y - p.y) * t, ly, hy), level: q.level, room: r.id }); }
      }
    }
    out.push(q);
  }
  return out;
}

/** Where the feet go: { metres, path } through every stop, in order. */
export function footsteps(stops, graph, start) {
  let metres = 0; const path = []; let from = start; for (const s of stops) { if (!s.room || s.room === from) continue; const w = walk(graph, from, s.room); if (!Number.isFinite(w.metres)) continue; metres += w.metres; path.push(...w.path.slice(path.length ? 1 : 0).map((id) => graph.nodes.get(id)).map((n) => ({ x: n.x, y: n.y, level: n.level, room: n.room }))); from = s.room; } return { metres, path };
}
