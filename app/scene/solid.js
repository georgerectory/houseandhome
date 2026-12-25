// solid.js - the outline of anything made of upright boxes.
//
// A drawn house is walls that meet, and boxes laid over each other leave
// a line at every join. This joins them first: the boxes are cut into
// cells along every edge they have, and a line is drawn only where the
// joined shape really has a corner. Exact, and pure.

const mm = (v) => Math.round(v * 1000);

/** boxes: [x1, y1, z1, x2, y2, z2]. Returns { edges, faces }: edges as
 *  [[x, y, z], [x, y, z]], faces as four corners each, facing out. */
export function outline(boxes, { faces: wantFaces = true } = {}) {
  const list = boxes.filter((b) => b[3] > b[0] && b[4] > b[1] && b[5] > b[2]).map((b) => b.map(mm)); if (!list.length) return { edges: [], faces: [] };
  const axis = (a) => [...new Set(list.flatMap((b) => [b[a], b[a + 3]]))].sort((p, q) => p - q); const X = [axis(0), axis(1), axis(2)]; const at = X.map((v) => new Map(v.map((c, i) => [c, i])));
  const n = X.map((v) => v.length - 1); const cell = new Uint8Array(n[0] * n[1] * n[2]); const id = (i, j, k) => (i * n[1] + j) * n[2] + k;
  for (const b of list) { const r = [0, 1, 2].map((a) => [at[a].get(b[a]), at[a].get(b[a + 3])]); for (let i = r[0][0]; i < r[0][1]; i++) for (let j = r[1][0]; j < r[1][1]; j++) cell.fill(1, id(i, j, r[2][0]), id(i, j, r[2][1])); }
  const solid = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < n[0] && j < n[1] && k < n[2] && cell[id(i, j, k)] === 1;
  const point = (p) => [X[0][p[0]] / 1000, X[1][p[1]] / 1000, X[2][p[2]] / 1000]; const edges = []; const faces = [];

  for (let a = 0; a < 3; a++) { // edges running along axis a
    const b = (a + 1) % 3; const c = (a + 2) % 3; const get = (i, j, k) => { const p = []; p[a] = i; p[b] = j; p[c] = k; return solid(...p); };
    for (let j = 0; j <= n[b]; j++) for (let k = 0; k <= n[c]; k++) {
      let from = -1;
      for (let i = 0; i <= n[a]; i++) {
        let sharp = false;
        if (i < n[a]) { const q = [get(i, j - 1, k - 1), get(i, j, k - 1), get(i, j - 1, k), get(i, j, k)]; const m = q[0] + q[1] + q[2] + q[3]; sharp = m === 1 || m === 3 || (m === 2 && q[0] === q[3]); }
        if (sharp && from < 0) from = i; else if (!sharp && from >= 0) { const p = []; p[b] = j; p[c] = k; p[a] = from; const s = point(p); p[a] = i; edges.push([s, point(p)]); from = -1; }
      }
    }
  }
  if (wantFaces) for (let a = 0; a < 3; a++) { // faces across axis a, joined into strips along b
    const b = (a + 1) % 3; const c = (a + 2) % 3; const get = (i, j, k) => { const p = []; p[a] = i; p[b] = j; p[c] = k; return solid(...p); };
    for (let i = 0; i <= n[a]; i++) for (let k = 0; k < n[c]; k++) {
      let from = -1; let side = 0;
      for (let j = 0; j <= n[b]; j++) {
        const s = j < n[b] ? get(i - 1, j, k) - get(i, j, k) : 0;
        if (s !== side) { if (side) { const P = (jj, kk) => { const p = []; p[a] = i; p[b] = jj; p[c] = kk; return point(p); }; const q = [P(from, k), P(j, k), P(j, k + 1), P(from, k + 1)]; faces.push(side > 0 ? q : q.reverse()); } from = j; side = s; }
      }
    }
  }
  return { edges, faces };
}
