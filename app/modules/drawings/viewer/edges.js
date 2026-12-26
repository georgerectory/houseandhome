// viewer/edges.js - the drawn line round everything solid. Flat faces in
// two close shades do not say where one wall ends and the next begins;
// an edge does. One set of lines to each group, so a floor put away takes
// its lines with it and a phone draws a handful of extra things, not
// hundreds.
import { THREE } from '../../../engine/model3d.js';
import { outline as joined } from '../../../scene/solid.js';

/** A plain upright box, as its two corners, or null for anything else. */
function boxOf(mesh, m) {
  const p = mesh.geometry.type === 'BoxGeometry' && mesh.geometry.parameters; if (!p) return null; const e = m.elements; const size = [p.width, p.height, p.depth]; const half = [0, 1, 2].map((r) => size.reduce((t, s, c) => t + Math.abs(e[c * 4 + r]) * s / 2, 0)); const turned = [0, 1, 2].some((c) => [0, 1, 2].filter((r) => Math.abs(e[c * 4 + r]) > 1e-4).length !== 1);
  return turned ? null : [0, 1, 2].map((r) => e[12 + r] - half[r]).concat([0, 1, 2].map((r) => e[12 + r] + half[r]));
}
/** The lines of one group. A wall is built in pieces round its openings:
 *  boxes of one colour are joined first, the way the drawn house does it,
 *  so a line falls only where the joined shape turns. */
function linesOf(group) {
  const into = group.matrixWorld.clone().invert(); const boxes = new Map(); const out = [];
  group.traverse((o) => {
    if (!o.isMesh || o.material?.map) return; Object.assign(o.material, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); if (o.material.transparent) return; const m = into.clone().multiply(o.matrixWorld); const b = boxOf(o, m);
    if (b) { const k = o.material.uuid; if (!boxes.has(k)) boxes.set(k, []); boxes.get(k).push(b); return; }
    const g = new THREE.EdgesGeometry(o.geometry, 20); const p = g.getAttribute('position'); for (let i = 0; i < p.count; i += 1) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m)); g.dispose();
  });
  for (const list of boxes.values()) for (const [a, b] of joined(list, { faces: false }).edges) out.push(new THREE.Vector3(...a), new THREE.Vector3(...b)); return out;
}
export function outline(groups, colour, strength) {
  for (const g of groups) { g.updateWorldMatrix(true, true); const pts = linesOf(g); if (!pts.length) continue; const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity: strength })); lines.raycast = () => {}; g.add(lines); }
}
