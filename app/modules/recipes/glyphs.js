// glyphs.js - one of each thing to eat, seen from above, in line and
// wash. Each takes a place on the plate and returns shapes; none of them
// knows about any other, or about a browser.
//
// A shape is { d, wash, a, ink }: a path, the wash it is tinted with and
// how strongly (null leaves bare paper, undefined leaves it unfilled),
// and its line: 'strong', 'fine', 'tint' or none.
const n = (v) => Math.round(v * 10) / 10; const TAU = Math.PI * 2;
/** From a glyph's own unit square to the plate. */
const place = (x, y, r, turn = 0) => { const c = Math.cos(turn) * r; const s = Math.sin(turn) * r; return (u, v) => [x + u * c - v * s, y + u * s + v * c]; };
const at = ([x, y]) => `${n(x)} ${n(y)}`;
/** A smooth line through points, closed or open. */
export function curve(pts, closed = false, k = 0.18) {
  const p = (i) => (closed ? pts[(i + pts.length) % pts.length] : pts[Math.min(pts.length - 1, Math.max(0, i))]); let d = `M${at(pts[0])}`;
  for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) { const [a, b, c, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)]; d += `C${at([b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k])} ${at([c[0] - (e[0] - b[0]) * k, c[1] - (e[1] - b[1]) * k])} ${at(c)}`; }
  return closed ? `${d}Z` : d;
}
export const ring = (x, y, r) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0Z`;
const line = (T, pts) => curve(pts.map(([u, v]) => T(u, v)));
const shut = (T, pts, k) => curve(pts.map(([u, v]) => T(u, v)), true, k);
const straight = (T, pts, closed) => `M${pts.map(([u, v]) => at(T(u, v))).join('L')}${closed ? 'Z' : ''}`;
const round = (count, r, rand, wobble = 0.12, squash = 1) => Array.from({ length: count }, (_, i) => { const t = (i / count) * TAU; const q = r * (1 - wobble + 2 * wobble * rand()); return [Math.cos(t) * q, Math.sin(t) * q * squash]; });
const strong = (d, wash = null, a = 0) => ({ d, wash, a, ink: 'strong' }); const fine = (d) => ({ d, ink: 'fine' });
/** A band of even width along a bent spine: strips, sausages, prawns. */
const band = (T, spine, w) => { const side = (s) => spine.map(([u, v], i) => { const [a, b] = [spine[Math.max(0, i - 1)], spine[Math.min(spine.length - 1, i + 1)]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const k = (typeof w === 'function' ? w(i / (spine.length - 1)) : w) * s; return [u - ((b[1] - a[1]) / l) * k, v + ((b[0] - a[0]) / l) * k]; }); return shut(T, [...side(1), ...side(-1).reverse()]); };
const arcs = (r, from, to, count) => Array.from({ length: count }, (_, i) => { const t = from + ((to - from) * i) / (count - 1); return [Math.cos(t) * r, Math.sin(t) * r]; });

export const GLYPH = {
  fillet(T) { return [strong(shut(T, [[-1, 0.04], [-0.78, -0.36], [-0.1, -0.48], [0.6, -0.4], [1, -0.1], [0.94, 0.2], [0.4, 0.42], [-0.35, 0.46], [-0.86, 0.32]]), 'heat', 0.5), ...[-0.66, -0.36, -0.06, 0.24, 0.52].map((u) => fine(line(T, [[u, -0.36], [u + 0.17, 0], [u, 0.36]])))]; },
  prawn(T) { const spine = arcs(0.62, 0.5, 5.1, 9); return [strong(shut(T, [[0.5, 0.42], [0.86, 0.62], [0.92, 0.3], [1.08, 0.12], [0.62, 0.22]]), 'heat', 0.35), strong(band(T, spine, (t) => 0.13 + 0.2 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62)), 'heat', 0.5), ...[1.3, 2.2, 3.1, 4].map((t) => fine(line(T, [[Math.cos(t) * 0.4, Math.sin(t) * 0.4], [Math.cos(t) * 0.88, Math.sin(t) * 0.88]])))]; },
  thigh(T, rand) { return [strong(shut(T, round(9, 0.96, rand, 0.13, 0.78)), 'power', 0.46), fine(line(T, [[-0.5, -0.2], [-0.1, -0.36], [0.35, -0.22]])), fine(line(T, [[-0.3, 0.14], [0.15, 0.02], [0.58, 0.16]])), fine(line(T, [[-0.12, 0.42], [0.18, 0.36], [0.36, 0.42]]))]; },
  chunk(T, rand) { return [strong(shut(T, round(6, 0.92, rand, 0.16, 0.74), 0.12), 'power', 0.42), fine(line(T, [[-0.4, -0.1], [0.05, -0.26], [0.42, -0.08]]))]; },
  bird(T) { const both = (pts) => [pts, pts.map(([u, v]) => [-u, v])]; const leg = [[0.3, -0.02], [0.72, 0.02], [0.84, 0.34], [0.56, 0.62], [0.26, 0.86], [0.12, 0.8], [0.26, 0.54], [0.2, 0.24]]; return [...both([[0.62, -0.56], [0.96, -0.3], [0.9, 0.06], [0.68, 0.02], [0.72, -0.24], [0.52, -0.36]]).map((w) => strong(shut(T, w), 'power', 0.36)), strong(shut(T, [[0, -0.94], [0.42, -0.84], [0.72, -0.44], [0.76, 0.06], [0.56, 0.52], [0, 0.7], [-0.56, 0.52], [-0.76, 0.06], [-0.72, -0.44], [-0.42, -0.84]]), 'power', 0.42), ...both(leg).map((l) => strong(shut(T, l), 'power', 0.52)), ...both([[0.12, 0.8], [0.06, 0.98], [0.2, 1.02], [0.26, 0.86]]).map((k) => strong(shut(T, k), 'light', 0.1)), fine(line(T, [[0, -0.76], [0.02, -0.3], [0, 0.3]])), ...both([[0.3, -0.6], [0.42, -0.34], [0.4, -0.12]]).map((l) => fine(line(T, l))), ...both([[0.48, 0.16], [0.6, 0.28], [0.5, 0.46]]).map((l) => fine(line(T, l)))]; },
  crumb(T, rand) { return [0, 1, 2, 3].map((i) => { const a = i * 1.7 + rand(); const q = place(...T(Math.cos(a) * 0.55, Math.sin(a) * 0.5), 1); const r = 0.32 + rand() * 0.16; const [x0, y0] = T(0, 0); const [x1, y1] = T(1, 0); const s = Math.hypot(x1 - x0, y1 - y0) * r; return strong(shut((u, v) => q(u * s, v * s), round(6, 1, rand, 0.2)), 'power', 0.5); }); },
  sausage(T) { const spine = [[-0.95, 0.12], [-0.5, -0.04], [0, -0.1], [0.5, -0.04], [0.95, 0.12]]; return [strong(band(T, spine, (t) => 0.27 - 0.1 * Math.abs(t - 0.5) ** 3 * 8), 'power', 0.52), ...[-0.5, -0.1, 0.3].map((u) => fine(line(T, [[u, 0.1], [u + 0.2, -0.26]])))]; },
  steak(T) { return [-0.66, -0.34, 0, 0.34, 0.66].flatMap((u, i) => { const h = 0.62 - Math.abs(u) * 0.24; return [strong(shut(T, [[u - 0.2, -h], [u + 0.14, -h + 0.06], [u + 0.22, 0], [u + 0.1, h], [u - 0.18, h - 0.05], [u - 0.12, 0]]), 'heat', 0.5), fine(line(T, [[u - 0.04, -h + 0.18], [u + 0.08, 0], [u - 0.03, h - 0.18]]))].slice(0, i % 2 ? 1 : 2); }); },
  bacon(T) { const w = Array.from({ length: 9 }, (_, i) => [-1 + i * 0.25, Math.sin(i * 1.55) * 0.13]); return [strong(band(T, w, 0.24), 'heat', 0.46), fine(line(T, w.map(([u, v]) => [u, v - 0.06]))), fine(line(T, w.map(([u, v]) => [u, v + 0.09])))]; },
  potato(T, rand) { const p = round(6, 0.94, rand, 0.12, 0.84); return [strong(shut(T, p, 0.08), 'light', 0.34), fine(line(T, [p[1].map((q) => q * 0.9), [0.04, -0.02], p[4].map((q) => q * 0.9)]))]; },
  floret(T, rand) { const bumps = Array.from({ length: 6 }, (_, i) => { const t = Math.PI + (i / 5) * Math.PI; return [Math.cos(t) * 0.62, Math.sin(t) * 0.5 - 0.06]; }); return [strong(shut(T, [[-0.2, 0.1], [-0.16, 0.6], [-0.24, 0.92], [0.24, 0.92], [0.16, 0.6], [0.2, 0.1]]), 'clean', 0.24), ...bumps.map(([u, v]) => ({ d: ring(...T(u, v), 0.36 * size(T)), wash: 'clean', a: 0.5, ink: 'strong' })), { d: ring(...T(0, -0.14), 0.46 * size(T)), wash: 'clean', a: 0.5, ink: 'none' }, fine([0, 1, 2, 3, 4].map(() => { const u = rand() * 1.1 - 0.55; const v = -rand() * 0.6; return line(T, [[u - 0.1, v], [u, v - 0.09], [u + 0.1, v]]); }).join(''))]; },
  leaf(T, rand) { const b = 0.1 + rand() * 0.16; return [strong(shut(T, [[-1, b], [-0.5, -0.32], [0.1, -0.42], [0.66, -0.22], [1, 0], [0.62, 0.26], [0.05, 0.42], [-0.52, 0.34]]), 'clean', 0.46), fine(`${line(T, [[-1.25, b * 1.6], [-0.4, 0.02], [0.8, 0]])}${line(T, [[-0.3, 0], [0, -0.24]])}${line(T, [[0.12, 0], [0.4, 0.2]])}${line(T, [[0.12, 0], [0.42, -0.18]])}`)]; },
  pea(T) { return [strong(ring(...T(0, 0), size(T) * 0.9), 'clean', 0.55)]; },
  pepper(T, rand) { return [strong(band(T, arcs(0.8, -1, 1.1, 6).map(([u, v]) => [u - 0.5, v]), (t) => 0.12 + 0.1 * Math.sin(t * Math.PI)), rand() < 0.6 ? 'heat' : 'light', 0.55)]; },
  tomato(T) { const s = size(T); return [strong(ring(...T(0, 0), s * 0.95), 'heat', 0.52), fine(ring(...T(0, 0), s * 0.76)), fine([0, 1, 2, 3, 4].map((i) => { const t = (i / 5) * TAU; return line(T, [[Math.cos(t) * 0.16, Math.sin(t) * 0.16], [Math.cos(t) * 0.76, Math.sin(t) * 0.76]]); }).join(''))]; },
  onion(T, rand) { const o = rand() * 0.6; return [{ d: line(T, arcs(0.92, o, o + 4.4, 9)), ink: 'strong' }, fine(line(T, arcs(0.66, o + 0.3, o + 4.1, 8))), fine(line(T, arcs(0.4, o + 0.6, o + 3.8, 7)))]; },
  garlic(T) { return [strong(shut(T, [[0, -1], [0.34, -0.3], [0.62, 0.3], [0.3, 0.76], [-0.32, 0.76], [-0.62, 0.3], [-0.3, -0.3]]), 'light', 0.12), fine(line(T, [[0.05, -0.6], [0.22, 0.1], [0.16, 0.6]]))]; },
  lemon(T) { const s = size(T); return [strong(ring(...T(0, 0), s * 0.95), 'yolk', 0.6), fine(ring(...T(0, 0), s * 0.78)), fine(Array.from({ length: 9 }, (_, i) => { const t = (i / 9) * TAU; return straight(T, [[Math.cos(t) * 0.08, Math.sin(t) * 0.08], [Math.cos(t) * 0.76, Math.sin(t) * 0.76]]); }).join(''))]; },
  egg(T, rand) { const s = size(T); const [u, v] = [rand() * 0.2 - 0.1, rand() * 0.2 - 0.1]; return [strong(shut(T, round(9, 0.96, rand, 0.1)), 'light', 0.08), strong(ring(...T(u, v), s * 0.42), 'yolk', 0.85), fine(line(T, arcs(0.28, 3.4, 4.8, 5).map(([a, b]) => [a + u, b + v])))]; },
  yolk(T) { const s = size(T); return [strong(ring(...T(0, 0), s), 'yolk', 0.85), fine(line(T, arcs(0.66, 3.5, 4.7, 5)))]; },
  curd(T, rand) { return [strong(shut(T, round(7, 0.95, rand, 0.2, 0.8)), 'yolk', 0.55)]; },
  omelette(T) { return [strong(shut(T, [[-1, 0.1], [-0.82, -0.42], [-0.3, -0.72], [0.3, -0.72], [0.82, -0.42], [1, 0.1], [0.6, 0.24], [0, 0.3], [-0.6, 0.24]]), 'yolk', 0.5), { d: line(T, [[-0.92, 0.18], [-0.5, 0.42], [0, 0.48], [0.5, 0.42], [0.92, 0.18]]), ink: 'strong' }, fine(`${line(T, [[-0.62, -0.3], [-0.2, -0.46], [0.16, -0.44]])}${line(T, [[0.1, -0.12], [0.44, -0.2], [0.66, -0.12]])}${line(T, [[-0.5, 0], [-0.2, -0.06], [0.02, 0]])}`)]; },
  nest(T, rand) { const loops = Array.from({ length: 11 }, () => { const r = 0.4 + rand() * 0.56; const o = rand() * TAU; const q = 0.5 + rand() * 0.45; const t = rand() * TAU; return line(T, arcs(r, o, o + 2.8 + rand() * 2.4, 8).map(([u, v]) => [(u * Math.cos(t) - v * q * Math.sin(t)) * 0.98, (u * Math.sin(t) + v * q * Math.cos(t)) * 0.98])); }); return [strong(shut(T, round(12, 0.98, rand, 0.035)), 'light', 0.28), { d: loops.slice(0, 7).join(''), ink: 'strong' }, fine(loops.slice(7).join(''))]; },
  halloumi(T) { return [strong(straight(T, [[-0.96, -0.5], [0.96, -0.56], [0.92, 0.52], [-0.92, 0.56]], true), 'light', 0.42), { d: [-0.55, -0.05, 0.45].map((u) => straight(T, [[u - 0.14, 0.44], [u + 0.2, -0.44]])).join(''), wash: undefined, ink: 'strong' }]; },
  wrap(T, rand) { return [strong(band(T, [[-0.98, 0.06], [-0.4, 0], [0.3, 0], [0.86, 0.04]], 0.27), 'power', 0.24), { d: line(T, [[-0.9, 0.2], [-0.2, 0.05], [0.4, -0.12], [0.86, -0.2]]), ink: 'strong' }, ...GLYPH.leaf(sub(T, 0.98, -0.08, 0.17, -0.5), rand), ...GLYPH.pepper(sub(T, 1.02, 0.1, 0.18, 0.3), rand), strong(shut(T, [[0.8, -0.22], [0.9, -0.1], [0.9, 0.16], [0.8, 0.3], [0.74, 0.16], [0.74, -0.08]]), 'power', 0.24), fine(Array.from({ length: 7 }, () => { const u = rand() * 1.3 - 0.8; const v = rand() * 0.34 - 0.15; return line(T, [[u, v], [u + 0.06, v + 0.01]]); }).join(''))]; },
  taco(T, rand) { const lip = arcs(0.92, Math.PI, TAU, 9); return [...lip.slice(1, -1).flatMap(([u, v], i) => (i % 2 ? GLYPH.leaf(sub(T, u * 0.95, v * 0.74, 0.2, rand() * 6), rand) : GLYPH.prawn(sub(T, u * 0.93, v * 0.72, 0.19, rand() * 6), rand))), strong(shut(T, [...arcs(0.86, Math.PI, TAU, 9).map(([u, v]) => [u * 1.1, v * 0.74 + 0.2]), [0.5, 0.3], [0, 0.34], [-0.5, 0.3]]), 'power', 0.28), fine(Array.from({ length: 8 }, () => { const u = rand() * 1.2 - 0.6; const v = -rand() * 0.34 + 0.1; return line(T, [[u, v], [u + 0.05, v + 0.03]]); }).join(''))]; },
  chickpea(T) { const s = size(T); return [strong(ring(...T(0, 0), s * 0.9), 'light', 0.42), fine(line(T, [[-0.1, -0.7], [0.1, -0.34], [0, 0]]))]; },
  bean(T, rand, wash = 'heat') { return [strong(shut(T, [[-0.96, 0.02], [-0.66, -0.5], [0, -0.66], [0.66, -0.5], [0.96, 0.02], [0.56, 0.42], [0, 0.16], [-0.56, 0.42]]), wash, wash === 'heat' ? 0.55 : 0.14)]; },
  bread(T) { return [strong(shut(T, [[-0.78, 0.82], [-0.8, 0], [-0.98, -0.32], [-0.72, -0.76], [0, -0.86], [0.72, -0.76], [0.98, -0.32], [0.8, 0], [0.78, 0.82], [0, 0.86]], 0.13), 'power', 0.32), fine(shut(T, [[-0.62, 0.68], [-0.64, 0], [-0.78, -0.3], [-0.58, -0.6], [0, -0.7], [0.58, -0.6], [0.78, -0.3], [0.64, 0], [0.62, 0.68], [0, 0.72]], 0.13))]; },
  banana(T) { const s = size(T); return [strong(ring(...T(0, 0), s * 0.95), 'yolk', 0.3), fine(ring(...T(0, 0), s * 0.5)), fine([0, 1, 2].map((i) => { const t = (i / 3) * TAU + 0.4; return line(T, [[Math.cos(t) * 0.12, Math.sin(t) * 0.12], [Math.cos(t) * 0.3, Math.sin(t) * 0.3]]); }).join(''))]; },
};
const size = (T) => { const [x, y] = T(0, 0); const [u, v] = T(1, 0); return Math.hypot(u - x, v - y); };
/** A smaller place inside a place, for what pokes out of a wrap. */
const sub = (T, u, v, r, turn) => { const c = Math.cos(turn) * r; const s = Math.sin(turn) * r; return (a, b) => T(u + a * c - b * s, v + a * s + b * c); };
export const glyph = (kind, x, y, r, turn, rand, extra) => GLYPH[kind](place(x, y, r, turn), rand, extra);

/** Many small strokes as one line: rice, grated cheese, oats, pepper. */
export function flecks(count, inside, rand, length, ink = 'fine', wash = null) { let d = ''; for (let i = 0; i < count; i++) { const [x, y] = inside(rand); const t = rand() * Math.PI; d += `M${n(x)} ${n(y)}l${n(Math.cos(t) * length)} ${n(Math.sin(t) * length)}`; } return { d, ink, tint: wash }; }
