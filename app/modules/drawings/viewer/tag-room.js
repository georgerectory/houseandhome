// viewer/tag-room.js - finding room for names on a crowded picture.
// Pure: pixels in, pixels out.
const DOT = 7; const GAP = 3;
/** Straight above first, then round it, then the same further out. */
const TRIES = [16, 34, 56, 82].flatMap((far) => [[0, -1], [1, -0.6], [-1, -0.6], [1, 0], [-1, 0], [0, 1], [1, 0.6], [-1, 0.6]].map(([dx, dy]) => [dx * far, dy * far, dx, dy]));
const hit = (a, b) => a.x < b.x + b.w + GAP && b.x < a.x + a.w + GAP && a.y < b.y + b.h + GAP && b.y < a.y + a.h + GAP;

/**
 * `points` are { id, x, y, w, h }: the spot, and the size of its name.
 * Gives id -> { x, y, slot } for each on the picture, the corner of the
 * name and which place it took; slot is null where none was free. `was`
 * is the places taken last time, tried first so that names do not jump.
 */
export function laid(points, { W, H, keep = [] }, was = new Map()) {
  const seen = points.filter((p) => p.x >= 0 && p.y >= 0 && p.x <= W && p.y <= H); const dots = seen.map((p) => ({ id: p.id, x: p.x - DOT, y: p.y - DOT, w: DOT * 2, h: DOT * 2 })); const taken = [...keep]; const out = new Map();
  for (const p of seen) {
    const at = (slot) => { const [ox, oy, dx, dy] = TRIES[slot]; return { x: p.x + ox - p.w / 2 + (dx * p.w) / 2, y: p.y + oy - p.h / 2 + (dy * p.h) / 2, w: p.w, h: p.h }; };
    const free = (b) => b.x >= 2 && b.y >= 2 && b.x + b.w <= W - 2 && b.y + b.h <= H - 2 && !taken.some((t) => hit(b, t)) && !dots.some((d) => hit(b, d)); const first = was.get(p.id); const slot = [...(first == null ? [] : [first]), ...TRIES.keys()].find((k) => free(at(k)));
    if (slot === undefined) { out.set(p.id, { slot: null }); continue; } const b = at(slot); taken.push(b); out.set(p.id, { x: b.x, y: b.y, slot });
  }
  return out;
}
