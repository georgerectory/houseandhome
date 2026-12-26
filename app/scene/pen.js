// pen.js - the strokes an object is drawn with. Pure.
//
// An object has its own space: `a` along it to the right, `u` up, `o` out
// towards whoever is looking at its front. Metres, from the point the
// thing is recorded at.
//
//   strong, fine   lines, in two weights
//   paper          blank faces, which hide what is behind them
//   lit            faces that fill with colour while it is on
//   beam           lines there only while it is on: water, air, sound
//   spin           lines that go round while it is on, and their middle

const TAU = Math.PI * 2;

export function pen() {
  const out = { strong: [], fine: [], paper: [], lit: [], beam: [], spin: null };
  const turn = (axis, c, r, t, s = r) => (axis === 'u' ? [c[0] + Math.cos(t) * r, c[1], c[2] + Math.sin(t) * s] : axis === 'o' ? [c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * s, c[2]] : [c[0], c[1] + Math.cos(t) * r, c[2] + Math.sin(t) * s]);
  const slid = (axis, c, by) => (axis === 'u' ? [c[0], c[1] + by, c[2]] : axis === 'o' ? [c[0], c[1], c[2] + by] : [c[0] + by, c[1], c[2]]);
  const P = {
    out,
    line(w, ...pts) { for (let i = 1; i < pts.length; i++) out[w].push([pts[i - 1], pts[i]]); return P; },
    face(q, lit = false) { out.paper.push(q); if (lit) out.lit.push(q); return P; },
    glow(q) { out.lit.push(q); return P; },
    box([a1, u1, o1], [a2, u2, o2], { w = 'strong', lit = false } = {}) {
      const c = (i, j, k) => [i ? a2 : a1, j ? u2 : u1, k ? o2 : o1]; for (const [p, q] of [[0, 1], [1, 3], [3, 2], [2, 0]]) { const f = (n, k) => c(n & 1, n >> 1, k); out[w].push([f(p, 0), f(q, 0)], [f(p, 1), f(q, 1)]); } for (let n = 0; n < 4; n++) out[w].push([c(n & 1, n >> 1, 0), c(n & 1, n >> 1, 1)]);
      const faces = [[c(0, 0, 1), c(1, 0, 1), c(1, 1, 1), c(0, 1, 1)], [c(0, 0, 0), c(0, 1, 0), c(1, 1, 0), c(1, 0, 0)], [c(0, 1, 0), c(0, 1, 1), c(1, 1, 1), c(1, 1, 0)], [c(0, 0, 0), c(1, 0, 0), c(1, 0, 1), c(0, 0, 1)], [c(0, 0, 0), c(0, 0, 1), c(0, 1, 1), c(0, 1, 0)], [c(1, 0, 0), c(1, 1, 0), c(1, 1, 1), c(1, 0, 1)]];
      out.paper.push(...faces); if (lit) out.lit.push(...(lit === 'front' ? faces.slice(0, 1) : faces)); return P;
    },
    /** A flat rectangle facing front, `o` out from the middle. */
    pane([a1, u1], [a2, u2], o, { w = 'fine', lit = false } = {}) { const q = [[a1, u1, o], [a2, u1, o], [a2, u2, o], [a1, u2, o]]; P.line(w, ...q, q[0]); if (lit) out.lit.push(q); return P; },
    /** A circle, an oval or part of one. */
    ring(axis, c, r, { w = 'fine', n = 16, from = 0, to = 1, s = r } = {}) { for (let i = 0; i < n; i++) out[w].push([turn(axis, c, r, (from + ((to - from) * i) / n) * TAU, s), turn(axis, c, r, (from + ((to - from) * (i + 1)) / n) * TAU, s)]); return P; },
    disc(axis, c, r, { n = 16, lit = true, paper = true, s = r } = {}) { for (let i = 0; i < n; i += 2) { const q = [c, turn(axis, c, r, (i / n) * TAU, s), turn(axis, c, r, ((i + 1) / n) * TAU, s), turn(axis, c, r, ((i + 2) / n) * TAU, s)]; if (paper) out.paper.push(q); if (lit) out.lit.push(q); } return P; },
    /** A tube, a cone or a drum: from `c`, `len` along its axis. */
    tube(axis, c, r1, r2, len, { w = 'strong', n = 14, ribs = 4, lit = false, ends = true, s1 = r1, s2 = r2 } = {}) {
      const d = slid(axis, c, len); if (r1 > 0.001) P.ring(axis, c, r1, { w, n, s: s1 }); if (r2 > 0.001) P.ring(axis, d, r2, { w, n, s: s2 }); for (let i = 0; i < ribs; i++) { const t = ((i + 0.5) / ribs) * TAU; out[w === 'strong' && ribs < 7 ? w : 'fine'].push([turn(axis, c, r1, t, s1), turn(axis, d, r2, t, s2)]); }
      for (let i = 0; i < n; i++) { const [t1, t2] = [(i / n) * TAU, ((i + 1) / n) * TAU]; const q = [turn(axis, c, r1, t1, s1), turn(axis, c, r1, t2, s1), turn(axis, d, r2, t2, s2), turn(axis, d, r2, t1, s2)]; out.paper.push(q); if (lit) out.lit.push(q); }
      if (ends) { if (r1 > 0.001) P.disc(axis, c, r1, { n, lit, s: s1 }); if (r2 > 0.001) P.disc(axis, d, r2, { n, lit, s: s2 }); } return P;
    },
    /** What goes round: drawn about its own middle. */
    spins(at, axis, segs) { out.spin = { at, axis, segs }; return P; },
    beam(...pts) { return P.line('beam', ...pts); },
    /** Arcs spreading out from a point: sound, Wi-Fi, a sensor. */
    waves(c, { reach = 0.34, n = 3, up = false } = {}) { for (let i = 1; i <= n; i++) P.ring(up ? 'o' : 'u', c, (reach * i) / n, { w: 'beam', n: 8, from: up ? 0.125 : 0.125, to: up ? 0.375 : 0.375 }); return P; },
  };
  return P;
}
