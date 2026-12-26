// sight.js - from which side a thing is best looked at. Pure: a building
// and some points in, an angle out.
//
// Walls are drawn cut down to `cut`, but even that much hides something
// low that stands behind one. So a few angles are tried, and the one
// that hides least wins, unless it is much worse to look from.
import { nearest } from './camera.js';
import { setOut } from './draw.js';

/** How much of these points a cut wall hides, seen from `az` and `el`:
 *  0 is none of them, 1 is all. Points are [x, height, y]. */
export function hiddenBy(building, level, points, { az, el, cut = 1.15 }) {
  const { size, thick } = setOut(building); const z = building.levels.find((l) => l.id === level).elevation; const [dx, dy] = [Math.sin(az), Math.cos(az)]; const rise = Math.tan(el); const walls = building.walls.filter((w) => w.level === level);
  const stopped = ([x, h, y]) => walls.some((w) => {
    const [ex, ey] = [w.b[0] - w.a[0], w.b[1] - w.a[1]]; const det = dx * ey - dy * ex; if (Math.abs(det) < 1e-6) return false; const [px, py] = [w.a[0] - x, w.a[1] - y];
    const len = Math.hypot(ex, ey); const mid = (px * ey - py * ex) / det; const k = (px * dy - py * dx) / det; if (mid < 0.02 || k < 0 || k > 1) return false;
    const away = Math.max(0, mid - (thick(w) / 2) * Math.min(3, len / Math.abs(det))); const s = k * len; const o = building.openings.find((q) => q.wall === w.id && Math.abs(q.at - s) < q.width / 2); return h - z + away * rise < (o ? Math.min(size(o).sill, cut) : cut);
  });
  return points.filter(stopped).length / Math.max(1, points.length);
}

/** A box's corners, and the middles between them: what is looked for. */
export const spots = ([lo, hi]) => { const v = (i) => [lo[i], (lo[i] + hi[i]) / 2, hi[i]]; return v(0).flatMap((a) => v(1).flatMap((u) => v(2).map((d) => [a, u, d]))); };
/** The best side: a little off its front if it has one, and otherwise as
 *  little turned from `now` as shows it. */
export function bestSide(building, level, points, { front = null, now, el, cut }) {
  const sides = front === null ? [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI].map((d) => [now + d, Math.abs(d) * 0.12]) : [0.5, -0.5, 0.2, -0.2, 0.9, -0.9].map((d) => { const a = nearest(front + d, now); return [a, Math.abs(Math.abs(d) - 0.5) * 0.5 + Math.abs(a - now) * 0.04]; });
  const all = sides.flatMap(([az, cost]) => [0, 0.2, 0.42, 0.62].map((up) => ({ az, el: el + up, cost: cost + up * 0.7 + hiddenBy(building, level, points, { az, el: el + up, cut }) * 2 }))); return all.reduce((a, b) => (b.cost < a.cost - 1e-9 ? b : a));
}
