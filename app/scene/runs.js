// runs.js - how a cable or a pipe would get from here to there: along
// the walls' own directions, under the floor or over the ceiling, and up
// one riser. Pure. Points are [x, up, y, level index].
export function run(from, to, building) {
  const li = (d) => building.levels.findIndex((l) => l.id === d.level); const a = li(from); const b = li(to); const z = (i, high) => building.levels[i].elevation + (high ? building.levels[i].ceilingHeight - 0.02 : 0.03);
  const high = to.h - building.levels[b].elevation > 1.7; const zb = z(b, high); const out = [[from.x, from.h, from.y, a]];
  if (a !== b) { out.push([from.x, zb, from.y, b]); } else out.push([from.x, zb, from.y, a]);
  out.push([to.x, zb, from.y, b], [to.x, zb, to.y, b], [to.x, to.h, to.y, b]);
  return out.filter((p, i) => !i || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1], p[2] - out[i - 1][2]) > 0.01 || p[3] !== out[i - 1][3]);
}
export const lengthOf = (pts) => pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]) : 0), 0);
/** The point a given distance along. */
export function alongRun(pts, d) { let left = d; for (let i = 1; i < pts.length; i++) { const [p, q] = [pts[i - 1], pts[i]]; const L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (left <= L || i === pts.length - 1) { const k = L ? Math.min(1, left / L) : 1; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k, k < 0.5 ? p[3] : q[3]]; } left -= L; } return pts[0]; }
