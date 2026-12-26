// objects.js - the things in the house as meshes: one shape for a kind
// and a size, shared by everything that has them, and the colours each
// is wearing now.
import * as THREE from '../vendor/three.js';
import { LineSegments2, LineSegmentsGeometry, LineMaterial } from '../vendor/three.js';
import { shapeOf } from './shapes.js';

const flat = (segs) => { const a = new Float32Array(segs.length * 6); segs.forEach(([p, q], i) => a.set([...p, ...q], i * 6)); return a; };
const tiles = (quads) => { const a = new Float32Array(quads.length * 18); quads.forEach(([p, q, r, s], i) => a.set([...p, ...q, ...r, ...p, ...r, ...s], i * 18)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); return g; };

/** Every ink and wash in the drawing, made once for each use of it. */
export function createInks() {
  const lines = new Map(); const washes = new Map(); let size = [1, 1]; let dpr = 1;
  return {
    line(colour, alpha, width, behind = false) {
      const a = Math.round(alpha * 20) / 20; const key = `${colour}|${a}|${width}|${behind}`; let m = lines.get(key); if (m) return m;
      m = new LineMaterial({ linewidth: width * dpr, transparent: true, depthWrite: false, opacity: a }); m.color.set(colour); m.depthFunc = behind ? THREE.GreaterDepth : THREE.LessEqualDepth; m.userData = { width }; m.resolution.set(size[0] * dpr, size[1] * dpr); lines.set(key, m); return m;
    },
    wash(colour, alpha) { const a = Math.round(alpha * 20) / 20; const key = `${colour}|${a}`; let m = washes.get(key); if (!m) { m = new THREE.MeshBasicMaterial({ transparent: true, opacity: a, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); m.color.set(colour); washes.set(key, m); } return m; },
    resize(w, h, d) { size = [w, h]; dpr = d; for (const m of lines.values()) { m.resolution.set(w * d, h * d); m.linewidth = m.userData.width * d; } },
    dispose() { for (const m of [...lines.values(), ...washes.values()]) m.dispose(); lines.clear(); washes.clear(); },
  };
}

export function createObjects(inks, paper) {
  const shapes = new Map(); const all = new Map();
  const shape = (kind, size, flip) => {
    const key = `${kind}|${Object.entries(size).map(([k, v]) => `${k}${typeof v === 'number' ? v.toFixed(2) : v}`).join()}|${flip}`; let s = shapes.get(key); if (s) return s; const g = shapeOf(kind, size, flip); const L = (segs) => { if (!segs.length) return null; const b = new LineSegmentsGeometry(); b.setPositions(flat(segs)); return b; };
    s = { key, box: g.box, strong: L(g.strong), fine: L(g.fine), beam: L(g.beam), paper: g.paper.length ? tiles(g.paper) : null, lit: g.lit.length ? tiles(g.lit) : null, spin: g.spin && { at: g.spin.at, axis: g.spin.axis, geo: L(g.spin.segs.map((e) => e.map(([p, q]) => (g.spin.axis === 'o' ? [p, q, 0] : [p, 0, q])))) } }; shapes.set(key, s); return s;
  };
  /** Take a thing in, or take in that it has changed. */
  function put(id, { kind, stand, size, flip = false, group }) {
    let o = all.get(id); if (!o) { o = { id, kind, alpha: 0, want: 0, wear: null, group: new THREE.Group() }; o.group.rotation.order = 'YXZ'; o.group.visible = false; all.set(id, o); }
    if (o.group.parent !== group) group.add(o.group); o.group.position.set(stand.x, stand.h, stand.y); o.group.rotation.set(stand.pitch ?? 0, stand.turn, 0, 'YXZ'); o.stand = stand; const s = shape(kind, size, flip); if (o.shape === s) return o;
    o.group.clear(); o.shape = s; o.wear = null; o.parts = {}; const ink = inks.line('#ffffff', 1, 1); const add = (name, geo, mat, order, Kind = LineSegments2, to = o.group) => { if (!geo) return; const x = new Kind(geo, mat); x.renderOrder = order; x.frustumCulled = false; to.add(x); o.parts[name] = x; };
    add('paper', s.paper, paper, 0, THREE.Mesh); add('lit', s.lit, paper, 4, THREE.Mesh); add('strong', s.strong, ink, 5); add('fine', s.fine, ink, 5); add('beam', s.beam, ink, 6); if (s.spin) { o.turns = new THREE.Group(); o.turns.position.set(...s.spin.at); o.group.add(o.turns); add('spin', s.spin.geo, ink, 6, LineSegments2, o.turns); } else o.turns = null; return o;
  }
  /** Dress it: ink, how strongly, and what is lit. */
  function wear(o, w) {
    const a = Math.round(o.alpha * 20) / 20; const key = `${w.ink}|${w.fine}|${w.width}|${w.lit}|${w.litA}|${w.on}|${w.close}|${w.picked}|${a}`; if (o.wear === key) return; o.wear = key; o.group.visible = a > 0.04; if (!o.group.visible) return; const p = o.parts;
    if (p.strong) p.strong.material = inks.line(w.ink, a, w.width); if (p.fine) { p.fine.visible = w.close; p.fine.material = inks.line(w.fine, a * 0.8, w.width * 0.68); } if (p.spin) { p.spin.visible = w.close || w.on; p.spin.material = inks.line(w.on ? w.lit : w.fine, a, w.width * 0.8); }
    if (p.lit) { p.lit.visible = w.litA > 0.02; if (p.lit.visible) p.lit.material = inks.wash(w.lit, w.litA * a); } if (p.beam) { p.beam.visible = w.on && w.close; p.beam.material = inks.line(w.lit, a * 0.8, 1); }
    // What has been chosen is seen through whatever stands in front.
    if (w.picked && !p.through && o.shape.strong) { const x = new LineSegments2(o.shape.strong, inks.line(w.ink, 0.35, 1, true)); x.renderOrder = 7; x.frustumCulled = false; o.group.add(x); p.through = x; } if (p.through) { p.through.visible = w.picked; p.through.material = inks.line(w.ink, 0.35, 1, true); }
  }
  return {
    all, put, wear, drop(id) { const o = all.get(id); if (o) { o.group.removeFromParent(); all.delete(id); } },
    dispose() { for (const s of shapes.values()) for (const g of [s.strong, s.fine, s.beam, s.paper, s.lit, s.spin?.geo]) g?.dispose(); shapes.clear(); all.clear(); },
  };
}
/** Straight lines and paper that never change: walls, floors, the roof. */
export { flat, tiles };
