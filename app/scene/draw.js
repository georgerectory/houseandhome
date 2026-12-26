// draw.js - a building turned into lines and paper. Pure: no three.js,
// no DOM, so what is drawn can be counted and checked.
//
// Two weights of line, the way a drafter would: STRONG for what the
// house is, FINE for what is in it. PAPER is the blank surface that
// hides the lines behind it. Space is [x, up, y]: plan metres, up.
import { outline } from './solid.js';
import { partsOf } from '../engine/model3d/furniture-parts.js';
import { rects } from '../kernel/places.js';

const T = { external: 0.23, internal: 0.13, party: 0.3 };
const thickIn = (d) => (w) => w.thickness ?? { external: d.wallExternal, internal: d.wallInternal, party: d.wallParty }[w.kind] ?? T[w.kind] ?? 0.13;
const up = ([x, y, z]) => [x, z, y];
const box = (r, z0, z1) => [r[0], r[1], z0, r[2], r[3], z1];

/** Every storey, the roof over them, and the ground they stand on. */
export function draw(building, { cut = 1.15 } = {}) {
  const d = building.defaults ?? {}; const thick = thickIn(d);
  const along = (w, s, e, grow) => { const t = thick(w) / 2; const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); const u = [(w.b[0] - w.a[0]) / len, (w.b[1] - w.a[1]) / len]; const a = [w.a[0] + u[0] * (s - (grow?.[0] ? t : 0)), w.a[1] + u[1] * (s - (grow?.[0] ? t : 0))]; const b = [w.a[0] + u[0] * (e + (grow?.[1] ? t : 0)), w.a[1] + u[1] * (e + (grow?.[1] ? t : 0))]; const n = [Math.abs(u[1]) * t, Math.abs(u[0]) * t]; return [Math.min(a[0], b[0]) - n[0], Math.min(a[1], b[1]) - n[1], Math.max(a[0], b[0]) + n[0], Math.max(a[1], b[1]) + n[1]]; };
  const size = (o) => ({ head: o.head ?? (o.type === 'garage' ? d.garageDoorHeight ?? 2.13 : o.type === 'door' ? d.doorHeight ?? 1.98 : d.windowHead ?? 2.05), sill: o.sill ?? (o.type === 'window' ? d.windowSill ?? 0.9 : 0) });

  const levels = building.levels.map((level) => {
    const z = level.elevation; const walls = building.walls.filter((w) => w.level === level.id); const openings = building.openings.filter((o) => walls.some((w) => w.id === o.wall));
    const built = (top) => { // the walls, with their holes, up to a height
      const boxes = [];
      for (const w of walls) {
        const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (!len) continue; const h = Math.min(top, w.height ?? level.ceilingHeight); let at = 0;
        for (const o of openings.filter((q) => q.wall === w.id).sort((p, q) => p.at - q.at)) { const s = Math.max(0, o.at - o.width / 2); const e = Math.min(len, o.at + o.width / 2); const { sill, head } = size(o); if (s > at || at === 0) boxes.push(box(along(w, at, s, [at === 0, false]), z, z + h)); if (sill > 0) boxes.push(box(along(w, s, e), z, z + Math.min(sill, h))); if (h > head) boxes.push(box(along(w, s, e), z + head, z + h)); at = e; }
        boxes.push(box(along(w, at, len, [at === 0, true]), z, z + h));
      }
      for (const f of building.features) if (f.level === level.id && f.kind === 'chimney_breast') boxes.push(box(f.rect, z, z + Math.min(top, f.height ?? level.ceilingHeight)));
      return outline(boxes);
    };
    const joinery = (top) => { // frames, bars, leaves, and the arc each door sweeps
      const strong = []; const fine = [];
      for (const o of openings) {
        const w = walls.find((q) => q.id === o.wall); const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); const u = [(w.b[0] - w.a[0]) / len, (w.b[1] - w.a[1]) / len]; const { sill, head } = size(o); const hi = Math.min(head, top); if (hi <= sill) continue;
        const P = (s, h, off = 0) => [w.a[0] + u[0] * s - u[1] * off, z + h, w.a[1] + u[1] * s + u[0] * off]; const s0 = o.at - o.width / 2; const s1 = o.at + o.width / 2;
        if (o.type === 'window') {
          const bars = Math.max(1, Math.round(o.width / 0.55)); const f = 0.05; for (let i = 0; i <= bars; i++) { const s = s0 + f + ((o.width - 2 * f) * i) / bars; fine.push([P(s, sill + f), P(s, hi === head ? hi - f : hi)]); }
          fine.push([P(s0, sill + f), P(s1, sill + f)]); if (hi === head) { fine.push([P(s0, hi - f), P(s1, hi - f)]); fine.push([P(s0, hi - 0.38), P(s1, hi - 0.38)]); }
          if (w.kind === 'external') { const t = thick(w) / 2 + 0.05; for (const side of [t, -t]) { const [x, , y] = P(o.at, 0, side); if (!building.rooms.some((r) => r.level === level.id && rects(r).some((q) => x > q[0] && x < q[2] && y > q[1] && y < q[3]))) strong.push([P(s0 - 0.05, sill, side), P(s1 + 0.05, sill, side)]); } }
          continue;
        }
        if (o.leaf === 'cased' || o.type === 'garage') { if (o.type === 'garage') for (let h = 0.4; h < hi; h += 0.42) fine.push([P(s0, h), P(s1, h)]); continue; }
        for (const g of o.leaf === 'double' ? [{ hinge: 'a', width: o.width / 2, end: s0 }, { hinge: 'b', width: o.width / 2, end: s1 }] : [{ hinge: o.swing?.hinge ?? 'a', width: o.width, end: (o.swing?.hinge ?? 'a') === 'a' ? s0 : s1 }]) {
          const toward = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] }[o.swing?.toward]; const side = toward ? Math.sign(-u[1] * toward[0] + u[0] * toward[1]) || 1 : 1; const dir = g.hinge === 'a' ? 1 : -1; const L = g.width - 0.02;
          const swing = (deg, h) => { const r = (deg * Math.PI) / 180; return P(g.end + dir * Math.cos(r) * L, h, side * Math.sin(r) * L); }; const foot = P(g.end, 0); const tip = swing(66, 0); const rise = (p, h) => [p[0], z + h, p[2]];
          strong.push([foot, tip], [foot, rise(foot, hi)], [tip, rise(tip, hi)]); if (hi === head) strong.push([rise(foot, hi), rise(tip, hi)]);
          const mid = (k, h) => [foot[0] + (tip[0] - foot[0]) * k, z + h, foot[2] + (tip[2] - foot[2]) * k]; for (const [a, b] of [[0.15, 0.85], [0.95, 1.8]]) if (b < hi) fine.push([mid(0.18, a), mid(0.82, a)], [mid(0.82, a), mid(0.82, b)], [mid(0.82, b), mid(0.18, b)], [mid(0.18, b), mid(0.18, a)]);
          for (let i = 0; i < 9; i++) fine.push([swing(i * 10, 0.012), swing((i + 1) * 10, 0.012)]);
        }
      }
      return { strong, fine };
    };
    const stuff = { edges: [], faces: [] }; const take = (o) => { stuff.edges.push(...o.edges); stuff.faces.push(...o.faces); };
    for (const f of building.furniture) if (f.level === level.id) take(outline(partsOf(f).map((p) => box(p.rect, z + p.z0, z + p.z1))));
    for (const f of building.features) if (f.level === level.id && /fitted/.test(f.kind)) take(outline(partsOf({ ...f, kind: /shelv/.test(f.kind) ? 'shelf' : 'wardrobe', facing: f.facing ?? nearestSide(f, building) }).map((p) => box(p.rect, z + p.z0, z + p.z1))));
    for (const s of building.stairs) if (s.level === level.id) {
      const [x1, y1, x2, y2] = s.footprint; const vertical = (s.direction ?? '-y').includes('y'); const back = (s.direction ?? '-y').startsWith('-'); const n = Math.max(1, s.risers ?? 13); const run = (vertical ? y2 - y1 : x2 - x1) / n;
      take(outline(Array.from({ length: n }, (_, i) => { const a = back ? (vertical ? y2 : x2) - (i + 1) * run : (vertical ? y1 : x1) + i * run; const top = (i + 1) * (s.rise ?? 0.2); return box(vertical ? [x1, a, x2, a + run] : [a, y1, a + run, y2], z + Math.max(0, top - 0.55), z + top); })));
    }
    const over = building.stairs.filter((s) => s.to && building.rooms.find((r) => r.id === s.to)?.level === level.id).map((s) => s.upperVoid ?? s.footprint);
    const rooms = building.rooms.filter((r) => r.level === level.id).map((r) => ({ id: r.id, name: r.name, level: level.id, z, rects: rects(r) }));
    const [full, low] = [built(Infinity), built(cut)]; const [jf, jl] = [joinery(Infinity), joinery(cut)];
    const slab = outline(slabs(walls, along, z, d.floorThickness ?? 0.3, over));
    const pack = (w, j) => ({ strong: [...w.edges.map((e) => e.map(up)), ...slab.edges.map((e) => e.map(up)), ...j.strong], fine: j.fine, paper: w.faces.map((q) => q.map(up)) });
    return { id: level.id, name: level.name, z, ceiling: level.ceilingHeight, rooms, full: pack(full, jf), low: pack(low, jl), inside: { fine: stuff.edges.map((e) => e.map(up)), paper: [...stuff.faces, ...slab.faces].map((q) => q.map(up)) } };
  });
  return { levels, top: topOf(building), ground: groundOf(building), bounds: boundsOf(building) };
}

/** Which way a fitted cupboard faces: away from the wall it backs onto. */
function nearestSide(f, b) { const r = b.rooms.find((q) => q.id === f.room); if (!r) return 's'; const [x1, y1, x2, y2] = r.rect; const g = { s: Math.abs(f.rect[1] - y1), n: Math.abs(f.rect[3] - y2), e: Math.abs(f.rect[0] - x1), w: Math.abs(f.rect[2] - x2) }; const wide = f.rect[2] - f.rect[0] > f.rect[3] - f.rect[1]; return Object.entries(g).filter(([k]) => (wide ? 'ns' : 'ew').includes(k)).sort((a, c) => a[1] - c[1])[0][0]; }
/** The floor each storey stands on, with the stair's hole left open. */
function slabs(walls, along, z, t, holes) {
  const ext = walls.filter((w) => w.kind !== 'internal').map((w) => along(w, 0, Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), [true, true])); if (!ext.length) return [];
  let cut = [[Math.min(...ext.map((r) => r[0])), Math.min(...ext.map((r) => r[1])), Math.max(...ext.map((r) => r[2])), Math.max(...ext.map((r) => r[3]))]];
  for (const h of holes) cut = cut.flatMap(([x1, y1, x2, y2]) => (h[0] >= x2 || h[2] <= x1 || h[1] >= y2 || h[3] <= y1 ? [[x1, y1, x2, y2]] : [[x1, y1, x2, Math.max(y1, h[1])], [x1, Math.min(y2, h[3]), x2, y2], [x1, Math.max(y1, h[1]), Math.max(x1, h[0]), Math.min(y2, h[3])], [Math.min(x2, h[2]), Math.max(y1, h[1]), x2, Math.min(y2, h[3])]]));
  return cut.map((r) => box(r, z - Math.min(t, 0.18), z));
}

const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/** Roofs with their courses, chimneys with their pots, the porch. */
function topOf(b) {
  const strong = []; const fine = []; const paper = []; const loop = (pts) => pts.forEach((p, i) => strong.push([p, pts[(i + 1) % pts.length]]));
  for (const r of b.roofs) {
    const o = r.overhang ?? 0.3; const [x1, y1, x2, y2] = [r.over[0] - o, r.over[1] - o, r.over[2] + o, r.over[3] + o]; const ax = r.ridgeAxis === 'x'; const span = ax ? y2 - y1 : x2 - x1; const tan = Math.tan(((r.pitchDeg ?? 35) * Math.PI) / 180); const e = r.eavesHeight;
    const P = (s, t, h) => (ax ? [s, h, t] : [t, h, s]); const [s1, s2, t1, t2] = ax ? [x1, x2, y1, y2] : [y1, y2, x1, x2]; const slope = (A, B, C, D) => { paper.push([A, B, C, D]); const n = Math.max(2, Math.round(span / 2 / 0.42)); for (let i = 1; i < n; i++) fine.push([lerp3(A, D, i / n), lerp3(B, C, i / n)]); };
    if (r.kind === 'mono') { const hi = e + span * tan; const q = [P(s1, t2, e), P(s2, t2, e), P(s2, t1, hi), P(s1, t1, hi)]; loop(q); slope(...q); continue; }
    const h = e + (span / 2) * tan; const mid = (t1 + t2) / 2; const hip = (end) => r.kind === 'hipped' && (!r.hipEnds || r.hipEnds.includes(end)); const a = P(s1 + (hip('start') ? span / 2 : 0), mid, h); const c = P(s2 - (hip('end') ? span / 2 : 0), mid, h);
    const [nw, ne, se, sw] = [P(s1, t1, e), P(s2, t1, e), P(s2, t2, e), P(s1, t2, e)]; loop([nw, ne, se, sw]); strong.push([a, c], [nw, a], [sw, a], [ne, c], [se, c]); slope(nw, ne, c, a); slope(se, sw, a, c); if (hip('start')) slope(sw, nw, a, a); if (hip('end')) slope(ne, se, c, c);
  }
  const ring = (x, y, h, rad) => { const n = 10; for (let i = 0; i < n; i++) { const [p, q] = [i, i + 1].map((k) => [x + Math.cos((k / n) * 6.2832) * rad, h, y + Math.sin((k / n) * 6.2832) * rad]); fine.push([p, q]); } };
  for (const c of b.chimneys) { const [x1, y1, x2, y2] = c.footprint; const s = outline([[x1, y1, (b.defaults?.eavesHeight ?? 5) - 0.3, x2, y2, c.topHeight], [x1 - 0.05, y1 - 0.05, c.topHeight, x2 + 0.05, y2 + 0.05, c.topHeight + 0.09]]); strong.push(...s.edges.map((e) => e.map(up))); paper.push(...s.faces.map((q) => q.map(up))); const long = x2 - x1 > y2 - y1; for (let i = 0; i < (c.pots ?? 0); i++) { const k = (i + 0.5) / c.pots; const x = long ? x1 + (x2 - x1) * k : (x1 + x2) / 2; const y = long ? (y1 + y2) / 2 : y1 + (y2 - y1) * k; ring(x, y, c.topHeight + 0.09, 0.14); ring(x, y, c.topHeight + 0.5, 0.12); for (const g of [0, 2.1, 4.2]) fine.push([[x + Math.cos(g) * 0.14, c.topHeight + 0.09, y + Math.sin(g) * 0.14], [x + Math.cos(g) * 0.12, c.topHeight + 0.5, y + Math.sin(g) * 0.12]]); } }
  return { strong, fine, paper, porch: porchOf(b) };
}
function porchOf(b) {
  const strong = []; const fine = []; const paper = [];
  for (const f of b.features) if (f.kind === 'porch') { const [x1, y1, x2, y2] = f.rect; const c = f.cheekM ?? 0.2; const e = f.eavesM ?? 2.05; const h = f.height ?? 2.7; const s = outline([[x1, y1, 0, x1 + c, y2, e], [x2 - c, y1, 0, x2, y2, e], [x1, y1, -0.1, x2, y2, 0]]); strong.push(...s.edges.map((q) => q.map(up))); paper.push(...s.faces.map((q) => q.map(up))); const m = (x1 + x2) / 2; const o = f.overhang ?? 0.08; for (const [l, r] of [[x1 - o, m], [x2 + o, m]]) { const q = [[l, e, y1], [l, e, y2 + o], [r, h, y2 + o], [r, h, y1]]; q.forEach((p, i) => strong.push([p, q[(i + 1) % 4]])); paper.push(q); for (let i = 1; i < 4; i++) fine.push([lerp3(q[0], q[3], i / 4), lerp3(q[1], q[2], i / 4)]); } }
  return { strong, fine, paper };
}
/** The house from outside face to outside face. A wall's line runs down
 *  its middle, so each one adds half its own thickness, across it only. */
const boundsOf = (b) => { const thick = thickIn(b.defaults ?? {}); const r = b.walls.map((w) => { const h = thick(w) / 2; const x = w.a[0] === w.b[0] ? h : 0; const y = w.a[1] === w.b[1] ? h : 0; return [Math.min(w.a[0], w.b[0]) - x, Math.min(w.a[1], w.b[1]) - y, Math.max(w.a[0], w.b[0]) + x, Math.max(w.a[1], w.b[1]) + y]; }); return { x1: Math.min(...r.map((q) => q[0])), y1: Math.min(...r.map((q) => q[1])), x2: Math.max(...r.map((q) => q[2])), y2: Math.max(...r.map((q) => q[3])), top: Math.max(...b.roofs.map((q) => q.ridgeHeight ?? 7), ...b.chimneys.map((c) => c.topHeight + 0.5), 3) }; };

/** The ground: the size of the house, measured, and which way is north. */
function groundOf(b) {
  const q = boundsOf(b); const fine = []; const text = []; const g = -0.12; const line = (a, c) => fine.push([[a[0], g, a[1]], [c[0], g, c[1]]]); const off = 1.15; const tick = 0.13;
  const measure = (a, c, label, turn) => { line(a, c); for (const p of [a, c]) line([p[0] - tick, p[1] + tick], [p[0] + tick, p[1] - tick]); text.push({ at: [(a[0] + c[0]) / 2 + (turn ? 0.42 : 0), g, (a[1] + c[1]) / 2 + (turn ? 0 : 0.42)], text: label, turn }); };
  measure([q.x1, q.y2 + off], [q.x2, q.y2 + off], (q.x2 - q.x1).toFixed(2), 0); measure([q.x2 + off, q.y1], [q.x2 + off, q.y2], (q.y2 - q.y1).toFixed(2), 1);
  for (const x of [q.x1, q.x2]) line([x, q.y2 + 0.3], [x, q.y2 + off + 0.2]); for (const y of [q.y1, q.y2]) line([q.x2 + 0.3, y], [q.x2 + off + 0.2, y]);
  const n = [q.x1 - 1.3, q.y1 - 0.2]; const s = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] }[b.orientation?.planUpIs === 'north' || !b.orientation?.planUpIs ? 'north' : 'south'];
  line([n[0], n[1] - s[1] * 0.8], [n[0], n[1] + s[1] * 0.8]); line([n[0], n[1] + s[1] * 0.8], [n[0] - 0.22, n[1] + s[1] * 0.35]); line([n[0], n[1] + s[1] * 0.8], [n[0] + 0.22, n[1] + s[1] * 0.35]); text.push({ at: [n[0], g, n[1] + s[1] * 1.15], text: 'N', turn: 0 });
  return { fine, text };
}
