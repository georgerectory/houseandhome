// scene.js - the drawn house on a canvas: it turns, opens, and answers a
// finger. It knows nothing of what a device does beyond where it stands
// and how it should look; whoever owns it says what a tap means.
//
// Four ways of looking, chosen with `look`:
//   floors    every storey lifted clear of the one below (or, where there
//             is more width than height, set beside it)
//   outside   the house shut, with its roof on
//   a level   one storey
//   a room    that room with its far walls standing and its near ones cut
// and in any of them one thing, `see`, can be picked out.
import * as THREE from '../vendor/three.js';
import { LineSegments2, LineSegmentsGeometry, LineMaterial } from '../vendor/three.js';
import { draw, openRoom } from './draw.js';
import { apart } from './apart.js';
import { createMarks } from './marks.js';
import { createCamera, fit, nearest, FOV } from './camera.js';
import { createHands } from './hands.js';
import { createNames } from './names.js';
import { createInks, createObjects, flat, tiles } from './objects.js';
import { furnish, standing } from './stand.js';
import { bestSide, spots } from './sight.js';
import { run, lengthOf, alongRun } from './runs.js';
import { centre } from '../kernel/places.js';

const REST = 22000; const TURN = (Math.PI * 2) / 95; const LIFT = 4.7; const CUT = 1.15; const CORNER = 0.62;
const TILTED = { floors: 0.62, outside: 0.36, level: 0.95, room: 0.78, thing: 0.52, above: 1.5 };
/** The parts of the house itself that can be left out of the drawing. */
export const PARTS = ['roof', 'walls', 'doors', 'stairs', 'names', 'sizes', 'people', 'lines'];
const ease = (from, to, dt, speed = 6) => from + (to - from) * (1 - Math.exp(-dt * speed));

export function createScene(canvas, { building, icons, colours, words, still = false, own = false, onTap = () => {}, onHold = () => {}, onHover = () => {}, onMoved = () => {} }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); renderer.setClearColor(0x000000, 0); const scene = new THREE.Scene(); const eye = new THREE.PerspectiveCamera(FOV, 1, 0.3, 160);
  const plan = draw(building, { cut: CUT }); const q = plan.bounds; const mid = [(q.x1 + q.x2) / 2, (q.y1 + q.y2) / 2]; const half = [(q.x2 - q.x1) / 2, (q.y2 - q.y1) / 2]; const world = new THREE.Group(); world.position.set(-mid[0], 0, -mid[1]); scene.add(world);
  let C = colours; const junk = []; const camera = createCamera(); const inks = createInks(); const names = createNames(words); const paper = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }); const cap = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); const floorPaper = paper.clone(); floorPaper.polygonOffsetFactor = 3; floorPaper.polygonOffsetUnits = 6; const objects = createObjects(inks, paper); const marks = createMarks(icons); world.add(marks.points);

  // --- What never changes: walls, floors, stairs, roof -----------------
  // Every line of the building belongs to a part, so that a part can be
  // left out, or picked out from the rest.
  const mats = []; const parts = {};
  const pencil = (part, weight, width, alpha) => { const key = `${part}|${weight}|${width}`; let m = mats.find((x) => x.userData.key === key); if (!m) { m = new LineMaterial({ linewidth: width, transparent: true, depthWrite: false, opacity: alpha }); m.userData = { key, part, weight, width, alpha }; mats.push(m); } return m; };
  const lines = (segs, part, weight, width, alpha, group) => { if (!segs.length) return; const g = new LineSegmentsGeometry(); g.setPositions(flat(segs)); junk.push(g); const o = new LineSegments2(g, pencil(part, weight, width, alpha)); o.renderOrder = 3; o.frustumCulled = false; group.add(o); };
  const sheet = (quads, mat, group, order = 0) => { if (!quads.length) return null; const g = tiles(quads); junk.push(g); const o = new THREE.Mesh(g, mat); o.frustumCulled = false; o.renderOrder = order; group.add(o); return o; };
  const part = (name, group) => { const g = new THREE.Group(); group.add(g); (parts[name] ??= []).push(g); return g; };
  const glass = new Map(); const glassOf = (room, door) => { const k = door ? 'door' : room ?? 'out'; let m = glass.get(k); if (!m) { m = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.05 }); glass.set(k, m); } return m; };
  /** Walls with what is set in them: the openings go with the doors. */
  const raise = (w, group, shut) => { const g = new THREE.Group(); group.add(g); const walls = part('walls', g); lines(w.strong, 'walls', 'strong', 1.1, 0.95, walls); sheet(w.paper, paper, walls); sheet(w.cap, cap, walls); const doors = part('doors', g); lines(w.joinery.strong, 'doors', 'strong', 1, 0.85, doors); lines(w.joinery.fine, 'doors', 'fine', 0.7, 0.6, doors); for (const p of w.joinery.panes) { if (p.door) sheet([p.face], paper, doors); else { if (shut) sheet([p.face], paper, doors); sheet([p.face], glassOf(p.room), doors, 2); } } return g; };

  const storeys = plan.levels.map((l, i) => {
    const group = new THREE.Group(); world.add(group); const floor = new THREE.Group(); group.add(floor); lines(l.slab.strong, 'floor', 'strong', 1.1, 0.95, floor); sheet(l.slab.paper, floorPaper, floor); const stairs = part('stairs', floor); lines(l.stairs.strong, 'stairs', 'strong', 0.8, 0.8, stairs); sheet(l.stairs.paper, paper, stairs);
    const rooms = l.rooms.map((r) => { const h = r.z + 0.006; const m = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); junk.push(m); const o = sheet(r.rects.map(([x1, y1, x2, y2]) => [[x1, h, y1], [x1, h, y2], [x2, h, y2], [x2, h, y1]]), m, group, 1); const big = r.rects.reduce((a, b) => ((b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a)); return { ...r, o, m, want: 0, big, area: (big[2] - big[0]) * (big[3] - big[1]), second: '' }; });
    return { ...l, i, group, floor, full: raise(l.full, group, true), low: raise(l.low, group), rooms, at: [0, 0, 0], shown: 1 };
  });
  const roof = part('roof', world); lines(plan.top.strong, 'roof', 'strong', 1.1, 0.95, roof); lines(plan.top.fine, 'roof', 'fine', 0.6, 0.55, roof); sheet(plan.top.paper, paper, roof); lines(plan.top.porch.strong, 'roof', 'strong', 1.1, 0.95, storeys[0].full); lines(plan.top.porch.fine, 'roof', 'fine', 0.6, 0.55, storeys[0].full); sheet(plan.top.porch.paper, paper, storeys[0].full);
  const ground = part('sizes', storeys[0].group); lines(plan.ground.fine, 'sizes', 'fine', 0.9, 0.8, ground); const furniture = furnish(building); const LI = new Map(storeys.map((s) => [s.id, s])); const at = (level) => LI.get(level) ?? storeys[0];

  // --- What changes ----------------------------------------------------
  let things = new Map(); let people = []; let runs = []; let route = null; let painted = []; let gone = new Set(); let off = new Set();
  let view = { outside: false, level: null, room: null, see: null, above: false }; let asked = view; let hover = null; let held = null; let spinning = false; let visible = true; let dead = false; let raf = 0; let last = 0; let time = 0; let size = [0, 0]; let near = false; let placed = false; let wasMoved = false; let pushed = new Map(); let easing = false; let inWay = new Set();
  /** How the storeys stand: lifted, side by side, or up the sheet. */
  const lay = { lift: 1, side: 0, sheet: 0 }; const layWant = () => { const all = !view.outside && !view.level; const wide = size[0] > size[1] * 1.45; return { lift: all && !view.above && !wide ? 1 : 0, side: all && wide ? 1 : 0, sheet: all && view.above && !wide ? 1 : 0 }; };
  const reach = (x, z) => Math.abs(x) * half[0] + Math.abs(z) * half[1];
  const standAt = (i, l, az) => { const k = i - (storeys.length - 1) / 2; const [r, a] = [[Math.cos(az), -Math.sin(az)], [-Math.sin(az), -Math.cos(az)]]; const [side, sheet] = [l.side * k * (reach(...r) * 2 + 1.1), l.sheet * k * (reach(...a) * 2 + 1.3)]; return [r[0] * side + a[0] * sheet, l.lift * i * LIFT - (l.side + l.sheet) * storeys[i].z, r[1] * side + a[1] * sheet]; };

  // --- Who is in the picture, and how they look -------------------------
  const roomOf = () => view.room ?? things.get(view.see)?.room ?? null; const seenLevel = (id) => (view.outside ? true : !view.level || view.level === id);
  function strength(t) { // 0 left out, 1 plainly there
    if (view.see === t.id) return 1; if (gone.has(t.id) || t.show === 'none' || !seenLevel(t.level) || inWay.has(t.id)) return 0; const out = !t.room;
    if (view.outside) return out ? (view.see ? 0.4 : 1) : 0; if (out) return t.mark && !roomOf() ? 0.9 : 0; const r = roomOf(); if (r && t.room !== r) return 0; if (!near && !r && t.own && !t.on && !t.mark && (t.reach < 0.3 || t.hung)) return 0;
    if (away && t.near && !t.mark) return 0; const base = t.show === 'faint' ? 0.35 : t.off ? 0.45 : 1; return view.see ? base * 0.35 : t.own ? base : base * (near || r ? 0.9 : 0.6);
  }
  function dress(o, t) { const picked = view.see === t.id; const close = near || picked || !!roomOf() || view.outside; const lively = t.on && !t.off; const ink = picked ? C.ink : t.off ? C.lineFaint : lively && !t.lit ? t.colour : !t.own ? C.lineFaint : close ? C.line : C.ink2; return { ink, fine: t.own && !t.off ? C.ink2 : C.lineFaint, width: picked ? 1.7 : hover === t.id ? 1.7 : close ? (t.own ? 1.1 : 0.9) : t.own ? 0.8 : 0.7, lit: t.colour ?? C.lamp, litA: lively ? (t.lit ? 0.35 + 0.6 * (t.level01 ?? 1) : 0.42) : 0, on: lively, close, picked }; }
  const dress1 = (o) => { const t = things.get(o.id); if (t) objects.wear(o, dress(o, t)); };
  function restyle() { // who is wanted, and what each wears
    for (const [id, o] of objects.all) { const t = things.get(id); o.want = t ? strength(t) : 0; if (still) o.alpha = o.want; dress1(o); }
    for (const m of mats) { const { part: p, weight, alpha } = m.userData; const chosen = view.see === `part:${p}`; const other = view.see && !chosen; m.color.set(chosen ? C.ink : weight === 'strong' ? C.line : C.lineFaint); m.opacity = chosen ? 1 : other ? alpha * (view.see.startsWith('part:') ? 0.28 : 0.55) : alpha; }
    { const other = !!view.see; cap.color.set(C.line); const g = new THREE.Color(C.ground); cap.color.lerp(g, other ? 0.72 : C.dark ? 0.28 : 0.22); }
    for (const p of PARTS) for (const g of parts[p] ?? []) g.visible = !off.has(p) || view.see === `part:${p}`; for (const s of storeys) for (const r of s.rooms) { const lit = r.lit && C.dark ? 0.55 : r.lit ? 0.6 : 0; const m = glassOf(r.id); m.color.set(r.lit ?? C.water); m.opacity = r.lit ? lit : 0.07; } glassOf(null).color.set(C.water); wake();
  }
  function recolour() { paper.color.set(C.ground); floorPaper.color.set(C.ground); { const o = {}; new THREE.Color(C.lamp).getRGB(o, THREE.SRGBColorSpace); marks.material.uniforms.lamp.value.setRGB(o.r, o.g, o.b, THREE.LinearSRGBColorSpace); } marks.forget(); glowM.blending = C.dark ? THREE.AdditiveBlending : THREE.NormalBlending; glowM.opacity = C.dark ? 0.8 : 0.55; glowM.needsUpdate = true; for (const o of objects.all.values()) o.wear = null; restyle(); }

  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.7)'); r.addColorStop(0.35, 'rgba(255,255,255,.2)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const GLOWS = 60; const glowG = new THREE.BufferGeometry(); for (const n of ['position', 'color']) glowG.setAttribute(n, new THREE.BufferAttribute(new Float32Array(GLOWS * 3), 3)); const glowM = new THREE.PointsMaterial({ size: 2.8, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: true }); const glows = new THREE.Points(glowG, glowM); glows.frustumCulled = false; glows.renderOrder = 10; world.add(glows); junk.push(glowTex, glowG, glowM); const col = new THREE.Color();

  // --- One room opened up ----------------------------------------------
  const opened = new Map(); let away = null;
  function openUp() {
    const r = view.outside ? null : roomOf(); const side = (v) => (Math.abs(v) < 0.05 ? 0 : Math.sign(v)); const [sx, sy] = [side(Math.sin(camera.to.az)), side(Math.cos(camera.to.az))]; const key = r && !view.above ? `${r}|${sx}|${sy}` : null; if ((away?.key ?? null) === key) return; if (away) away.g.visible = false; away = null; for (const t of things.values()) { const o = objects.all.get(t.id); t.near = !!key && t.hung && o.stand.front && Math.sin(o.stand.turn) * sx + Math.cos(o.stand.turn) * sy < -0.3; } if (!key) { restyle(); return; }
    let g = opened.get(key); if (!g) { const level = building.rooms.find((x) => x.id === r)?.level; if (!level) return; g = raise(openRoom(building, r, [sx, sy], { cut: CUT }), at(level).group); opened.set(key, g); } g.visible = true; away = { key, g, level: building.rooms.find((x) => x.id === r).level }; restyle();
  }

  // --- Where to stand ----------------------------------------------------
  const corners = ([x1, u1, y1], [x2, u2, y2]) => [x1, x2].flatMap((x) => [u1, u2].flatMap((u) => [y1, y2].map((y) => [x - mid[0], u, y - mid[1]])));
  /** A place on a thing, from its own space into the house's. */
  const put = ({ stand: t }, [a, u, d]) => { const [S, K, s, c] = [Math.sin(t.pitch ?? 0), Math.cos(t.pitch ?? 0), Math.sin(t.turn), Math.cos(t.turn)]; const [up, out] = [u * K - d * S, u * S + d * K]; return [t.x + a * c + out * s, t.h + up, t.y - a * s + out * c]; };
  const about = (o) => { const [lo, hi] = o.shape.box; const pts = [lo[0], hi[0]].flatMap((a) => [lo[1], hi[1]].flatMap((u) => [lo[2], hi[2]].map((d) => put(o, [a, u, d])))); const m = [0, 1, 2].map((i) => (Math.min(...pts.map((p) => p[i])) + Math.max(...pts.map((p) => p[i]))) / 2); return { pts, m, r: Math.max(...pts.map((p) => Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]))) }; };
  /** The view that shows what was asked for, all of it, from a good side. */
  function framing() {
    const now = camera.now.az; let az = placed ? camera.to.az : CORNER; let el = TILTED.floors; let pts = []; const wide = size[0] > size[1] * 1.15; const pad = own ? [view.see ? 118 : view.level || view.outside ? 60 : wide ? 20 : 44, wide ? 64 : 20, 62, wide ? 30 : 12] : [14, 16, 14, 16]; const l = layWant(); const seen = objects.all.get(view.see); let floor = 0;
    if (seen && view.see) {
      const o = about(seen); const s = at(things.get(view.see).level); const r0 = building.rooms.find((x) => x.id === things.get(view.see).room); const [cx, cy] = r0 ? centre(r0) : [0, 0]; const front = seen.stand.front ? seen.stand.turn : r0 && Math.hypot(cx - o.m[0], cy - o.m[2]) > 0.6 ? Math.atan2(cx - o.m[0], cy - o.m[2]) : null; if (front !== null) { const [p, r] = [nearest(front + 0.5, now), nearest(front - 0.5, now)]; az = Math.abs(p - now) < Math.abs(r - now) ? p : r; } el = view.above ? TILTED.above : o.m[1] - s.z > 1.9 && !view.outside ? 0.3 : view.outside ? 0.28 : TILTED.thing; if (!view.above && !view.outside) ({ az, el } = bestSide(building, s.id, spots(seen.shape.box).map((p) => put(seen, p)), { front, now: az, el, cut: CUT }));
      const k = Math.max(0.5, Math.min(1.5, o.r * 1.5)); pts = corners([o.m[0] - k, o.m[1] - k * 0.9, o.m[2] - k], [o.m[0] + k, o.m[1] + k * 0.9, o.m[2] + k]); pts.push(...o.pts.map((p) => [p[0] - mid[0], p[1], p[2] - mid[1]])); floor = o.m[1];
    } else if (view.outside) { el = view.above ? TILTED.above : TILTED.outside; const o = 0.35; pts = corners([q.x1 - o, 0, q.y1 - o], [q.x2 + o, building.defaults?.eavesHeight ?? 5, q.y2 + o]); pts.push(...plan.top.strong.flat().map((p) => [p[0] - mid[0], p[1], p[2] - mid[1]])); if (sized()) pts.push(...measured()); floor = 2.4; } else if (view.level) {
      const s = at(view.level); const r = s.rooms.find((x) => x.id === view.room); el = view.above ? TILTED.above : r ? TILTED.room : TILTED.level; const rs = r ? r.rects : [[q.x1, q.y1, q.x2, q.y2]]; const x = [Math.min(...rs.map((a) => a[0])), Math.max(...rs.map((a) => a[2]))]; const y = [Math.min(...rs.map((a) => a[1])), Math.max(...rs.map((a) => a[3]))]; const g = r ? 0.16 : 0; pts = corners([x[0] - g, s.z, y[0] - g], [x[1] + g, s.z + (r && !view.above ? 1.9 : 1.1), y[1] + g]); floor = s.z + 0.4;
    } else {
      el = view.above ? TILTED.above : TILTED.floors; if (view.above) az = nearest(0, now); const R = Math.hypot(...half) * (spinning ? 1 : 0.97); storeys.forEach((s, i) => { const o = standAt(i, l, az); for (const u of [s.z - 0.18, s.z + CUT]) for (let k = 0; k < 12; k++) { const t = (k / 12) * Math.PI * 2; pts.push(view.above ? [(k & 1 ? 1 : -1) * half[0] + o[0], u + o[1], (k & 2 ? 1 : -1) * half[1] + o[2]] : [Math.sin(t) * R + o[0], u + o[1], Math.cos(t) * R + o[2]]); } }); if (sized()) pts.push(...measured().map((p) => p.map((v, k) => v + standAt(0, l, az)[k]))); floor = l.lift ? LIFT / 2 : 0;
    }
    if (view.above && view.level && !view.see) az = nearest(0, now); camera.within({ floor, box: [[-half[0] - 9, -3, -half[1] - 9], [half[0] + 9, q.top + 6, half[1] + 9]] }); return fit(pts, { az, el, w: size[0], h: size[1], pad });
  }
  /** The measurements are read off a plan or a front, not a view of rooms. */
  const sized = () => view.see === 'part:sizes' || (!off.has('sizes') && !view.see && (view.outside || (view.above && !view.room && (!view.level || view.level === storeys[0].id))));
  const measured = () => plan.ground.fine.flat().filter((p) => p[0] >= q.x1 && p[2] >= q.y1).map((p) => [p[0] - mid[0], p[1], p[2] - mid[1]]);
  /** Whatever hangs between the eye and the one thing chosen steps aside. */
  function clearTheWay(v) {
    inWay = new Set(); const o = objects.all.get(view.see); if (!o) return; const m = about(o); const c = [Math.sin(v.az) * Math.cos(v.el), Math.sin(v.el), Math.cos(v.az) * Math.cos(v.el)];
    for (const [id, x] of objects.all) { const t = things.get(id); if (x === o || !t || t.level !== things.get(view.see).level) continue; const a = about(x); const d = a.m.map((k, i) => k - m.m[i]); const along = d[0] * c[0] + d[1] * c[1] + d[2] * c[2]; if (along > m.r * 0.6 && along < v.dist && Math.hypot(...d.map((k, i) => k - along * c[i])) < a.r * 0.8 + m.r * 0.7) inWay.add(id); }
  }
  function aim(jump = false) { if (!size[0]) return; const v = framing(); clearTheWay(v); restyle(); camera.within({ near: Math.min(2, v.dist * 0.6), far: Math.max(60, v.dist * 1.7) }); camera.go(v, jump || still || !placed); if (!placed || still) Object.assign(lay, layWant()); placed = true; wake(); }

  // --- One picture ------------------------------------------------------
  function step(now) {
    raf = 0; if (dead || !visible || !size[0]) return; const lazy = !hands.busy && !busyCam; if (lazy && now - last < 1000 / 30 - 4) { queue(); return; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now; time += dt; const turning = spinning && !view.outside && !view.level && !view.see && !hands.busy && !camera.moved; if (turning && (now - hands.touched > REST || hands.touched < 0)) camera.drift(TURN * dt);
    busyCam = camera.step(dt, still); let busy = busyCam || turning; const L = layWant(); for (const k of ['lift', 'side', 'sheet']) { const v = still ? L[k] : ease(lay[k], L[k], dt, 6); if (Math.abs(v - L[k]) > 0.002) { lay[k] = v; busy = true; } else lay[k] = L[k]; }
    openUp(); const far = view.level ? at(view.level).i : -1; for (const s of storeys) { const show = !view.level || s.i === far; const a = show ? 1 : 0; s.shown = still ? a : ease(s.shown, a, dt, 9); if (Math.abs(s.shown - a) > 0.02) busy = true; else s.shown = a; s.group.visible = s.shown > 0.5; const o = standAt(s.i, lay, camera.now.az); s.at = o; s.group.position.set(...o); s.full.visible = view.outside; s.floor.visible = !view.outside || s.z <= 0.01; s.low.visible = !view.outside && !(away && away.level === s.id); for (const r of s.rooms) { const w = r.want; if (Math.abs(r.m.opacity - w) > 0.004) { r.m.opacity = still ? w : ease(r.m.opacity, w, dt, 5); busy = true; } r.o.visible = r.m.opacity > 0.01 && !view.outside; } } roof.visible = view.outside && (!off.has('roof') || view.see === 'part:roof'); ground.visible = sized();
    const close = camera.scale() > 66; if (close !== near) { near = close; restyle(); } let turns = false; for (const o of objects.all.values()) { if (o.alpha !== o.want) { o.alpha = still ? o.want : ease(o.alpha, o.want, dt, 9); if (Math.abs(o.alpha - o.want) < 0.02) o.alpha = o.want; else busy = true; dress1(o); } const t = things.get(o.id); if (o.turns && t?.on && o.group.visible && (near || t.mark)) { turns = true; o.turns.rotation[o.shape.spin.axis === 'o' ? 'z' : 'y'] = time * (t.spin || 4); } }
    const p = camera.eye(); eye.position.set(...p); eye.lookAt(camera.now.x, camera.now.y, camera.now.z); eye.near = Math.max(0.2, camera.now.dist * 0.08); eye.far = camera.now.dist + 60; eye.updateProjectionMatrix(); place(dt); letter(); renderer.render(scene, eye);
    if (camera.moved !== wasMoved) { wasMoved = camera.moved; onMoved(wasMoved); } if (busy || easing || turns || held || hands.busy || (spinning && !view.see && !view.level) || (!off.has('lines') && (route || runs.some((r) => r.on)))) queue();
  }
  let lead = 190; let busyCam = false; let busyAt = []; const queue = () => { if (!raf && !dead && visible) raf = requestAnimationFrame(step); }; const wake = () => { if (!raf) { if (performance.now() - last > 60) last = performance.now() - 16; queue(); } };
  const spot = (x, h, y, s) => [x - mid[0] + s.at[0], h + s.at[1], y - mid[1] + s.at[2]]; const seenAt = (p, s) => camera.project(spot(p[0], p[1], p[2], s));
  /** Whether a floor above stands between the eye and a place. */
  function covered(p, s) { const from = camera.eye(); const to = spot(...p, s); for (const o of storeys) { if (o === s || !o.group.visible) continue; const h = o.z + o.at[1] - 0.1; const k = (h - to[1]) / (from[1] - to[1]); if (k <= 0.001 || k >= 1) continue; const x = to[0] + (from[0] - to[0]) * k - o.at[0]; const z = to[2] + (from[2] - to[2]) * k - o.at[2]; if (Math.abs(x) < half[0] && Math.abs(z) < half[1]) return true; } return false; }

  /** Whether the shut house stands between the eye and a place. */
  function behind(p) { const a = camera.eye(); const b = spot(...p, storeys[0]); let [t0, t1] = [0, 0.98]; const [lo, hi] = [[-half[0], 0, -half[1]], [half[0], building.defaults?.eavesHeight ?? 5, half[1]]]; for (let i = 0; i < 3; i++) { const d = b[i] - a[i]; if (Math.abs(d) < 1e-6) { if (a[i] < lo[i] || a[i] > hi[i]) return false; continue; } const [m, n] = [(lo[i] - a[i]) / d, (hi[i] - a[i]) / d]; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); } return t0 < t1; }

  function place(dt) {
    marks.begin(); easing = false; const crowd = []; let g = 0; const gp = glowG.attributes.position.array; const gc = glowG.attributes.color.array; const dot = (p, d, colour) => { const s = storeys[p[3]]; if (s.group.visible) marks.add({ x: p[0] + s.at[0], y: p[1] + s.at[1], z: p[2] + s.at[2], pic: '=', size: d, fill: colour, ink: colour }); };
    if (!off.has('lines')) { if (route) { const L = route.length; for (let i = 0; i < 26; i++) dot(alongRun(route.pts, (i / 26) * L), 3.5, C.clean); dot(alongRun(route.pts, Math.min(L, (time * 1.7) % (L + 2))), 11, C.lamp); } for (const r of runs) if (r.on) { const n = Math.min(9, Math.max(1, Math.round(r.length / 1.5))); for (let i = 0; i < n; i++) dot(alongRun(r.pts, (((i / n) * r.length + time * r.speed) % r.length + r.length) % r.length), 4.2, r.colour); } }
    const px = camera.scale(); for (const t of things.values()) {
      const o = objects.all.get(t.id); if (!o || o.alpha < 0.05) continue; const s = at(t.level); if (!s.group.visible) continue; const h = held?.id === t.id ? held.p : 0;
      if (t.glow > 0 && g < GLOWS && !gone.has(t.id) && !(view.outside && behind([o.stand.x, o.stand.h, o.stand.y]))) { gp.set([o.stand.x + s.at[0], o.stand.h + s.at[1], o.stand.y + s.at[2]], g * 3); col.set(t.glowColour ?? C.light); const k = t.glow * Math.min(1, o.alpha); gc.set([col.r * k, col.g * k, col.b * k], g * 3); g += 1; }
      // A thing too small to be known by its shape wears its picture.
      if (!(h > 0 || (t.mark && !gone.has(t.id) && t.reach * 2 * px < 44 && view.see !== t.id))) continue; const big = t.on || h > 0; crowd.push({ key: t.id, r: big ? 12.5 : 11, p: [o.stand.x, t.middle, o.stand.y], s, mark: { pic: t.icon, size: big ? 25 : 22, fill: t.on ? t.colour : C.ground, fillA: t.on ? 1 : 0.88, ink: t.on ? (C.dark ? '#0c2026' : t.lit ? '#2b1d00' : '#ffffff') : t.off ? C.lineFaint : C.ink, inkA: t.off ? 0.55 : 1, held: h } });
    }
    if (!off.has('people') && !view.outside) for (const p of people) if (seenLevel(p.level) && at(p.level).group.visible) crowd.push({ key: `who:${p.initials}`, r: 11.5, p: [p.x, p.h, p.y], s: at(p.level), mark: { pic: `=${p.initials}`, size: 23, fill: C.ink, ink: C.ground } });
    busyAt = []; const to = apart(crowd.map((c) => { const [x, y] = seenAt(c.p, c.s); return { x, y, r: c.r }; })); const had = pushed; pushed = new Map(); const k = still ? 1 : 1 - Math.exp(-9 * dt);
    crowd.forEach((c, i) => { const was = had.get(c.key); const p = was ? was.map((v, n) => v + (to[i][n] - v) * k) : to[i]; if (Math.hypot(p[0] - to[i][0], p[1] - to[i][1]) > 0.4) easing = true; pushed.set(c.key, p); const [bx, by] = seenAt(c.p, c.s); busyAt.push([bx + p[0] - c.r, by + p[1] - c.r, bx + p[0] + c.r, by + p[1] + c.r]); marks.add({ ...c.mark, x: c.p[0] + c.s.at[0], y: c.p[1] + c.s.at[1], z: c.p[2] + c.s.at[2], dx: p[0], dy: p[1] }); });
    marks.end(); glowG.setDrawRange(0, g); glowG.attributes.position.needsUpdate = true; glowG.attributes.color.needsUpdate = true;
  }
  function letter() {
    const [W, H] = size; const wide = W > H * 1.15; names.begin(own ? [...busyAt, [0, 4, 48 + lead, 62], [W - 60, 0, W, 208], [W - 60, H - 160, W, H], [0, H - 58, wide ? 300 : W, H]] : busyAt); const px = camera.scale(); for (const id of new Set([view.see, hover])) { const o = id && objects.all.get(id); const t = o && things.get(id); if (!t || o.alpha < 0.05) continue; const s = at(t.level); const [x, y] = seenAt(put(o, [0, o.shape.box[1][1], 0]), s); names.put(id === view.see ? 'see' : 'hover', { text: t.name, sub: t.says ?? '', x, y, kind: 'call', edge: [...size, own ? 58 : 6], free: true }); }
    if (!view.outside) { const list = []; for (const s of storeys) if (s.group.visible) for (const r of s.rooms) { if (r.second ? false : roomOf() || off.has('names')) continue; if (roomOf() && r.id !== roomOf()) continue; const c = [(r.big[0] + r.big[2]) / 2, s.z + 0.05, (r.big[1] + r.big[3]) / 2]; if (covered(c, s)) continue; const [x, y] = seenAt(c, s); if (x < 4 || y < 4 || x > size[0] - 4 || y > size[1] - 4) continue; list.push({ r, x, y, room: Math.max(r.big[2] - r.big[0], r.big[3] - r.big[1]) * px * 1.02 }); } list.sort((a, b) => b.r.area - a.r.area); for (const { r, x, y, room } of view.see ? [] : list) names.put(r.id, { text: off.has('names') ? '' : r.name, sub: r.second, x, y, room, inside: size }); }
    if (ground.visible && !view.see) plan.ground.text.forEach((t, i) => { if (view.outside && behind(t.at)) return; const [x, y] = seenAt(t.at, storeys[0]); names.put(`size${i}`, { text: t.text, x, y, kind: 'size', free: true }); }); names.end();
  }

  // --- Which thing, or which room, is under a finger -------------------
  function thingAt(x, y) {
    let best = null; let bd = Infinity; const px = camera.scale(); const alone = !!roomOf() || view.outside; for (const t of things.values()) { if (!t.own) continue; const o = objects.all.get(t.id); if (!o || o.want < 0.1 || gone.has(t.id)) continue; const s = at(t.level); if (!s.group.visible) continue; const p = seenAt([o.stand.x, t.middle, o.stand.y], s); const by = pushed.get(t.id) ?? [0, 0]; const size0 = Math.min(70, t.reach * 0.8 * px); const d = Math.hypot(p[0] + by[0] - x, p[1] + by[1] - y); const r = Math.max(t.mark || alone ? 22 : 15, size0); if (d > r) continue; const rank = d / r + size0 / 200 + (t.on ? 0 : 0.05); if (rank < bd) { bd = rank; best = t.id; } } return best;
  }
  const ray = new THREE.Raycaster(); const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); const hit = new THREE.Vector3();
  function roomAt(x, y) { ray.setFromCamera(new THREE.Vector2((x / size[0]) * 2 - 1, 1 - (y / size[1]) * 2), eye); for (const s of [...storeys].reverse()) { if (!s.group.visible) continue; plane.constant = -(s.z + s.at[1]); if (!ray.ray.intersectPlane(plane, hit)) continue; const [a, b] = [hit.x + mid[0] - s.at[0], hit.z + mid[1] - s.at[2]]; const r = s.rooms.find((k) => k.rects.some(([x1, y1, x2, y2]) => a >= x1 - 0.1 && a <= x2 + 0.1 && b >= y1 - 0.1 && b <= y2 + 0.1)); if (r) return { room: r.id, level: s.id }; } return null; }
  // Looking at the whole house a tap goes into a room; once inside, or
  // when a thing wears its picture, it is the thing that is meant.
  const tapped = (x, y, thing) => { const t = things.get(thing); if (t && (t.mark || roomOf() || view.outside)) onTap({ device: t.id, room: t.room, level: t.level }); else onTap(view.outside ? null : roomAt(x, y)); };
  const hovered = (id) => { const t = things.get(id); const h = t && (t.mark || roomOf() || view.outside) ? id : null; if (h === hover) return; hover = h; canvas.style.cursor = h ? 'pointer' : ''; onHover(h); restyle(); };
  const hands = createHands(canvas, camera, { own, wake: () => wake(), thingAt, onTap: tapped, onHold, onHover: hovered, onHeld: (h) => { if (!h && !held) return; held = h; wake(); } });

  const resize = () => { const w = canvas.clientWidth; const h = canvas.clientHeight; if (!w || !h) return; const dpr = Math.min(2, devicePixelRatio || 1); const first = !size[0]; const kept = camera.moved; size = [w, h]; camera.resize(w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); eye.aspect = w / h; marks.material.uniforms.dpr.value = dpr; marks.material.uniforms.view.value.set(w, h); inks.resize(w, h, dpr); for (const m of mats) { m.resolution.set(w * dpr, h * dpr); m.linewidth = m.userData.width * dpr; } names.again(); if (first || !kept) aim(first); wake(); };
  const lost = (e) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; }; const back = () => { recolour(); }; canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back);
  const watch = new ResizeObserver(resize); watch.observe(canvas); const seen = new IntersectionObserver(([x]) => { visible = x.isIntersecting && !document.hidden; if (visible) wake(); }); seen.observe(canvas); const nap = () => { visible = !document.hidden; if (visible) wake(); }; document.addEventListener('visibilitychange', nap);

  /** What to look at: { outside, level, room, see, above }. A thing says
   *  itself which floor it is on, or that it is out of doors, so a thing
   *  that is not known yet is asked about again when it arrives. */
  function look(v) {
    asked = v; const next = { outside: false, level: null, room: null, see: null, above: false, ...v }; const t = things.get(next.see);
    if (t) { next.level ??= t.level; next.outside = !t.room; if (next.outside) next.level = null; } if (/^part:(roof|sizes)$/.test(next.see ?? '')) next.outside = true;
    if (Object.keys(next).every((k) => next[k] === view[k])) return false;
    view = next; hover = null; restyle(); aim(); return true;
  }
  /** Things as they are now. Furniture is the building's own; a device
   *  that is a piece of it (a fridge, a washer) takes its place. */
  function setThings(list) {
    const next = new Map(); const taken = new Set(); for (const d of list) { const stand = standing(d, building, furniture); if (stand.taken) taken.add(stand.taken); const size1 = { ...stand.size, ...(d.drop === undefined ? {} : { drop: Math.round(d.drop * 10) / 10 }), ...(d.fill === undefined ? {} : { fill: d.fill }) }; const o = objects.put(d.id, { kind: d.kind, stand, size: size1, group: at(d.level).group }); const a = about(o); next.set(d.id, { ...d, own: true, reach: a.r, middle: a.m[1], hung: stand.h - at(d.level).z > CUT }); }
    for (const f of furniture) { if (taken.has(f.id)) continue; const o = objects.put(f.id, { kind: f.kind, stand: { ...f, stand: 0 }, size: f.size, flip: f.flip, group: at(f.level).group }); const a = about(o); next.set(f.id, { id: f.id, name: f.name, room: f.room, level: f.level, show: 'full', own: false, reach: a.r, middle: a.m[1] }); }
    for (const id of [...objects.all.keys()]) if (!next.has(id)) objects.drop(id); const had = things.has(view.see); things = next; restyle(); if (view.see && !had && things.has(view.see) && !look(asked)) aim();
  }
  setThings([]); recolour(); resize();

  return {
    plan, furniture,
    setColours(c) { C = c; recolour(); }, setThings, setPeople(list) { people = list; wake(); },
    /** A wash of colour on each floor, a figure under its name, and light
     *  in its windows. */
    setRooms(map) { for (const s of storeys) for (const r of s.rooms) { const x = map[r.id]; r.want = x?.a ?? 0; if (x?.colour) r.m.color.set(x.colour); r.second = x?.text ?? ''; r.lit = x?.lit ?? null; } restyle(); },
    setRuns(list) { runs = list.map((x) => { const pts = run(x.from, x.to, building); return { ...x, pts, length: Math.max(0.1, lengthOf(pts)), speed: x.speed ?? 1.4 }; }); wake(); },
    setRoute(pts) { route = pts?.length > 1 ? { pts: pts.map((p) => [p.x, at(p.level).z + 0.05, p.y, at(p.level).i]) } : null; if (route) route.length = lengthOf(route.pts); wake(); },
    /** Paint a value over every floor: cells of [x1, y1, x2, y2, level, colour, alpha]. */
    setField(cells) { for (const [g, o] of painted) { g.remove(o); o.geometry.dispose(); o.material.dispose(); } painted = []; for (const s of storeys) { const mine = (cells ?? []).filter((c) => c[4] === s.id); if (!mine.length) continue; const h = s.z + 0.009; const g = tiles(mine.map(([x1, y1, x2, y2]) => [[x1, h, y1], [x1, h, y2], [x2, h, y2], [x2, h, y1]])); const k = new Float32Array(mine.length * 24); mine.forEach(([, , , , , c, a], j) => { col.set(c); for (let v = 0; v < 6; v++) k.set([col.r, col.g, col.b, a], (j * 6 + v) * 4); }); g.setAttribute('color', new THREE.BufferAttribute(k, 4)); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })); o.renderOrder = 1; s.group.add(o); painted.push([s.group, o]); } wake(); },
    look,
    /** Leave these out: ids of things, and the names of PARTS. */
    setHidden(things1, parts1) { gone = things1; off = parts1; restyle(); if (!camera.moved) aim(); },
    setSpin(on) { if (spinning === on) return; spinning = on; if (!camera.moved) aim(); wake(); }, setHover(id) { if (hover !== id) { hover = id; restyle(); } },
    zoomBy(k) { camera.nudge({ zoom: k }); wake(); }, turnBy(a) { camera.nudge({ az: a }); wake(); }, rest() { camera.rest(); wake(); }, camera, wake,
    where: (id) => { const t = things.get(id); const o = objects.all.get(id); return t && o ? seenAt([o.stand.x, t.middle, o.stand.y], at(t.level)) : null; },
    dispose() { dead = true; cancelAnimationFrame(raf); hands.dispose(); watch.disconnect(); seen.disconnect(); document.removeEventListener('visibilitychange', nap); names.dispose(); objects.dispose(); inks.dispose(); for (const j of [...junk, ...mats, ...glass.values(), paper, floorPaper, cap]) j.dispose(); marks.dispose(); renderer.dispose(); },
  };
}
