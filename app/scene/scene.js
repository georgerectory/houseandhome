// scene.js - the drawn house on a canvas: it turns, opens, and answers
// a finger. It knows nothing of devices beyond where they stand and how
// they should look; whoever owns it says what a tap means.
import * as THREE from '../vendor/three.js';
import { LineSegments2, LineSegmentsGeometry, LineMaterial } from '../vendor/three.js';
import { draw } from './draw.js';
import { apart } from './apart.js';
import { createMarks } from './marks.js';
import { run, lengthOf, alongRun } from './runs.js';

const FPS = 30; const TURN = (Math.PI * 2) / 95; const STOREY = 2.5; const REST = 22000;
const ease = (from, to, dt, speed = 5) => from + (to - from) * (1 - Math.exp(-dt * speed));

export function createScene(canvas, { building, icons, colours, still = false, own = false, onTap = () => {}, onHold = () => {}, onTurn = () => {} }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); const scene = new THREE.Scene(); const camera = new THREE.PerspectiveCamera(24, 1, 1, 120); const plan = draw(building); const q = plan.bounds; const mid = [(q.x1 + q.x2) / 2, (q.y1 + q.y2) / 2];
  const world = new THREE.Group(); world.position.set(-mid[0], 0, -mid[1]); scene.add(world); let C = colours; const lineMats = []; const papers = []; const junk = [];
  const flat = (segs) => { const a = new Float32Array(segs.length * 6); segs.forEach(([p, r], i) => a.set([p[0], p[1], p[2], r[0], r[1], r[2]], i * 6)); return a; };
  const lines = (segs, width, weight, group) => {
    if (!segs.length) return []; const g = new LineSegmentsGeometry(); g.setPositions(flat(segs)); junk.push(g);
    // Drawn twice: what is in front, and faintly what is behind it.
    return [false, true].map((ghost) => { const m = new LineMaterial({ linewidth: ghost ? width * 0.8 : width, transparent: true, depthWrite: false }); m.depthFunc = ghost ? THREE.GreaterDepth : THREE.LessEqualDepth; m.userData = { weight, ghost }; lineMats.push(m); junk.push(m); const o = new LineSegments2(g, m); o.renderOrder = ghost ? 1 : 3; o.frustumCulled = false; group.add(o); return o; });
  };
  const paper = (quads, group) => { if (!quads.length) return null; const a = new Float32Array(quads.length * 18); quads.forEach(([p, r, s, t], i) => a.set([...p, ...r, ...s, ...p, ...s, ...t], i * 18)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }); papers.push(m); junk.push(g, m); const o = new THREE.Mesh(g, m); o.frustumCulled = false; group.add(o); return o; };

  // Each storey twice: whole walls for the closed house, and walls cut at
  // the waist for looking in.
  const storeys = plan.levels.map((l, i) => {
    const group = new THREE.Group(); world.add(group); const part = (name) => { const g = new THREE.Group(); group.add(g); lines(l[name].strong, 1.05, 'strong', g); lines(l[name].fine, 0.75, 'fine', g); paper(l[name].paper, g); return g; };
    const full = part('full'); const low = part('low'); const inside = new THREE.Group(); group.add(inside); lines(l.inside.fine, 0.75, 'fine', inside); paper(l.inside.paper, inside);
    const rooms = l.rooms.map((r) => { const g = new THREE.BufferGeometry(); const a = []; for (const [x1, y1, x2, y2] of r.rects) { const h = r.z + 0.006; a.push(x1, h, y1, x1, h, y2, x2, h, y2, x1, h, y1, x2, h, y2, x2, h, y1); } g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); const m = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); junk.push(g, m); const o = new THREE.Mesh(g, m); o.renderOrder = 2; group.add(o); return { ...r, m, want: 0, name: label(r.name, '', r, group, i) }; });
    return { ...l, group, full, low, inside, rooms, y: 0, shown: 1 };
  });
  const roofFrom = lineMats.length; const roof = new THREE.Group(); world.add(roof); lines(plan.top.strong, 1.05, 'strong', roof); lines(plan.top.fine, 0.6, 'fine', roof); const tiles = paper(plan.top.paper, roof); const porchFrom = lineMats.length; const porch = new THREE.Group(); storeys[0].full.add(porch); lines(plan.top.porch.strong, 1.05, 'strong', porch); lines(plan.top.porch.fine, 0.7, 'fine', porch); paper(plan.top.porch.paper, porch);
  const roofMats = lineMats.slice(roofFrom, porchFrom); let roofShade = -1; const ground = new THREE.Group(); world.add(ground); lines(plan.ground.fine, 0.9, 'fine', ground); const notes = plan.ground.text.map((t) => label(t.text, '', { rects: [[t.at[0] - 0.8, t.at[2] - 0.3, t.at[0] + 0.8, t.at[2] + 0.3]], z: t.at[1] }, ground, 0, t.turn));

  /** Words lying on the floor, the way a plan is lettered. They turn in
   *  quarters so they are never read upside down. */
  function label(text, second, r, group, li, fixed = null) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 160; const t = new THREE.CanvasTexture(c); t.anisotropy = 4; const [x1, y1, x2, y2] = r.rects.reduce((a, b) => ((b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a)); const w = Math.min(2.7, fixed === null ? Math.max(x2 - x1, y2 - y1) * 0.92 : 2.2); const g = new THREE.PlaneGeometry(w, (w * 160) / 512); g.rotateX(-Math.PI / 2); const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); junk.push(g, m, t); const o = new THREE.Mesh(g, m); o.position.set((x1 + x2) / 2, r.z + 0.014, (y1 + y2) / 2); o.renderOrder = 4; group.add(o);
    const l = { o, c, t, text, second, wide: x2 - x1 >= y2 - y1, narrow: Math.min(x2 - x1, y2 - y1), fixed, li, paint() { const k = c.getContext('2d'); k.clearRect(0, 0, 512, 160); k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = l.tint ?? C.ink2; let px = fixed !== null ? 128 : l.second ? 46 : 54; k.font = `600 ${px}px Archivo, system-ui, sans-serif`; while (k.measureText(l.text).width > 490 && px > 24) { px -= 3; k.font = `600 ${px}px Archivo, system-ui, sans-serif`; } k.fillText(l.text, 256, l.second ? 34 : 80); if (l.second) { k.font = '680 100px Archivo, system-ui, sans-serif'; k.fillStyle = C.ink; k.fillText(l.second, 256, 108); } t.needsUpdate = true; } }; return l;
  }

  const marks = createMarks(icons); world.add(marks.points); const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(0.35, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const glowG = new THREE.BufferGeometry(); const GLOWS = 60; glowG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(GLOWS * 3), 3)); glowG.setAttribute('color', new THREE.BufferAttribute(new Float32Array(GLOWS * 3), 3)); const glowM = new THREE.PointsMaterial({ size: 3.4, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: true }); const glows = new THREE.Points(glowG, glowM); glows.frustumCulled = false; glows.renderOrder = 10; world.add(glows); junk.push(glowTex, glowG, glowM);
  let runs = []; let route = null; let painted = [];

  let things = []; let people = []; let focus = null; let open = 0; let wantOpen = 0; let spinning = !still; let touched = -Infinity; let time = 0; let visible = true; let raf = 0; let last = 0; let dirty = true; let held = null; let gone = false; let size = [1, 1];
  const LOOK = 0.66; const cam = { az: 0.62, el: LOOK, dist: 40, tx: 0, ty: 2.5, tz: 0 }; const want = { ...cam }; let zoom = 1;
  const li = (id) => Math.max(0, storeys.findIndex((s) => s.id === id)); const liftOf = (i) => storeys[i]?.y ?? 0; const tmp = new THREE.Vector3(); const col = new THREE.Color();

  function restyle() {
    renderer.setClearColor(0x000000, 0); for (const m of papers) m.color.set(C.ground); for (const m of lineMats) m.color.set(m.userData.weight === 'strong' ? C.line : C.lineFaint); for (const s of storeys) for (const r of s.rooms) r.name.paint(); for (const n of notes) n.paint(); { const o = {}; new THREE.Color(C.lamp).getRGB(o, THREE.SRGBColorSpace); marks.material.uniforms.lamp.value.setRGB(o.r, o.g, o.b, THREE.LinearSRGBColorSpace); } marks.forget(); glowM.blending = C.dark ? THREE.AdditiveBlending : THREE.NormalBlending; glowM.opacity = C.dark ? 0.85 : 0.6; glowM.needsUpdate = true; dirty = true;
  }
  /** How far back to stand so all of it, or the room, is in the frame. */
  function frame() {
    const aspect = size[0] / size[1]; const v = Math.tan((camera.fov * Math.PI) / 360); const h = v * aspect; let r; let half; let cx = 0; let cz = 0; let cy;
    if (focus) { const s = storeys[li(focus.level)]; const rs = focus.room ? s.rooms.find((x) => x.id === focus.room)?.rects ?? [] : [[q.x1, q.y1, q.x2, q.y2]]; const x1 = Math.min(...rs.map((a) => a[0])); const y1 = Math.min(...rs.map((a) => a[1])); const x2 = Math.max(...rs.map((a) => a[2])); const y2 = Math.max(...rs.map((a) => a[3])); r = Math.hypot(x2 - x1, y2 - y1) / 2 + (focus.room ? 0.75 : 0.2); half = 0.6; cx = (x1 + x2) / 2 - mid[0]; cz = (y1 + y2) / 2 - mid[1]; cy = s.z + 0.5; } else { r = Math.hypot(q.x2 - q.x1, q.y2 - q.y1) / 2 + 0.35; const top = q.top + storeys.length * STOREY * 0.92 * wantOpen; half = top / 2; cy = half - 0.2; }
    const el = want.el; let tall = half * Math.cos(el) + r * Math.sin(el); const back = r * Math.cos(el);
    // The whole house: from the near corner, with its measurement, to the
    // far eaves or the chimney, whichever stands higher on the sheet.
    if (!focus) { const low = -(r + 0.8) * Math.sin(el); const high = Math.max(cy * 2 * Math.cos(el), (cy * 2 - 2.2) * Math.cos(el) + r * Math.sin(el)); tall = (high - low) / 2 + 0.3; cy = (high + low) / 2 / Math.cos(el); }
    want.dist = Math.max(tall / v + back * 0.75, r / h + back * 0.35) * 1.03 / zoom; want.tx = cx; want.ty = cy; want.tz = cz;
  }
  const spot = (x, up, y, i) => tmp.set(x - mid[0], up + liftOf(i), y - mid[1]);

  function step(now) {
    raf = 0; if (gone || !visible) return; const dt = Math.min(0.1, (now - last) / 1000); if (now - last < 1000 / FPS - 4) { queue(); return; } last = now; time += dt;
    const resting = spinning && !focus && !held && now - touched > REST; if (resting || (spinning && !focus && touched < 0)) want.az += TURN * dt; else if (spinning && !focus && now - touched > 2500 && !held) want.az += TURN * dt * Math.min(1, (now - touched - 2500) / 4000);
    let moving = spinning && !focus; const drift = (k, sp) => { const v = still ? want[k] : ease(cam[k], want[k], dt, sp); if (Math.abs(v - cam[k]) > 1e-4) moving = true; cam[k] = v; }; for (const k of ['el', 'dist', 'tx', 'ty', 'tz']) drift(k, 4.5); drift('az', held ? 30 : 9);
    const o = still ? wantOpen : ease(open, wantOpen, dt, 4); if (Math.abs(o - open) > 1e-4) moving = true; open = o; const f = focus ? li(focus.level) : -1;
    const legible = (size[1] / (2 * Math.tan((camera.fov * Math.PI) / 360) * cam.dist)) * 0.27 > (open > 0.5 && !focus ? 7.5 : 6.5); storeys.forEach((s, i) => { const hide = focus && i !== f; const y = (focus ? 0 : i * STOREY * open) + (hide && i > f ? 5 : 0); s.y = still ? y : ease(s.y, y, dt, 5); const a = hide ? 0 : 1; s.shown = still ? a : ease(s.shown, a, dt, 7); if (Math.abs(s.y - y) > 0.002 || Math.abs(s.shown - a) > 0.004) moving = true; s.group.position.y = s.y; s.group.visible = s.shown > 0.05; const look = open > 0.35 || !!focus; s.full.visible = !look; s.low.visible = look; for (const r of s.rooms) { const seen = look && (legible || r.name.second) ? 1 : 0; r.name.o.material.depthTest = !focus; const show = (focus ? (focus.level === s.id && (!focus.room || focus.room === r.id) ? 1 : 0.25) : 1) * seen; r.name.o.material.opacity = ease(r.name.o.material.opacity, show, dt, 6); r.name.o.visible = r.name.o.material.opacity > 0.03; const wash = r.want * (look ? 1 : 0.8); if (Math.abs(r.m.opacity - wash) > 0.004) moving = true; r.m.opacity = still ? wash : ease(r.m.opacity, wash, dt, 4); } });
    roof.position.y = focus ? 8 : storeys.length * STOREY * 0.92 * open; roof.visible = !focus; tiles.visible = open < 0.35; if (Math.abs(roofShade - open) > 0.01) { roofShade = open; for (const m of roofMats) m.opacity = m.userData.full * (1 - 0.62 * open); } porch.visible = true;
    ground.position.y = ease(ground.position.y, focus ? storeys[f].z : 0, still ? 9 : dt, 5); const raw = -cam.az / (Math.PI / 2); const turn = Math.round(raw); for (const l of [...storeys.flatMap((s) => s.rooms.map((r) => r.name)), ...notes]) { let k = turn; if (l.fixed !== null) k = l.fixed + 2 * Math.round((raw - l.fixed) / 2); else if (l.narrow < 1.5) { const across = l.wide ? 0 : 1; k = across + 2 * Math.round((raw - across) / 2); } l.o.rotation.y = -k * (Math.PI / 2); }
    camera.position.set(cam.tx + Math.sin(cam.az) * Math.cos(cam.el) * cam.dist, cam.ty + Math.sin(cam.el) * cam.dist, cam.tz + Math.cos(cam.az) * Math.cos(cam.el) * cam.dist); camera.lookAt(cam.tx, cam.ty, cam.tz); camera.near = Math.max(0.5, cam.dist - 30); camera.far = cam.dist + 40; camera.updateProjectionMatrix();
    place(now, dt); renderer.render(scene, camera); dirty = false; if (moving || easing || runs.some((r) => r.on) || route || things.some((x) => x.spin && x.on) || held || people.some((p) => p.walking)) queue();
  }
  const queue = () => { if (!raf && !gone && visible) raf = requestAnimationFrame(step); };
  const wake = () => { dirty = true; if (!raf) last = performance.now() - 40; queue(); };

  const seenAt = (level) => { const i = li(level); return focus ? (i > li(focus.level) ? 0 : i === li(focus.level) ? 1 : 0) : 1; };
  let pushed = new Map(); let easing = false;
  function place(now, dt) {
    marks.begin(); const crowd = []; easing = false; let g = 0; const gp = glowG.attributes.position.array; const gc = glowG.attributes.color.array; const close = !!focus;
    if (route) { const L = route.length; const at = (time * 1.7) % (L + 2); for (let i = 0; i < 26; i++) { const p = alongRun(route.pts, (i / 26) * L); if (seenAt(storeys[p[3]].id)) marks.add({ x: p[0], y: p[1] + liftOf(p[3]), z: p[2], pic: '=', size: 3.5, fill: C.clean, ink: C.clean }); } const p = alongRun(route.pts, Math.min(L, at)); if (seenAt(storeys[p[3]].id)) marks.add({ x: p[0], y: p[1] + liftOf(p[3]), z: p[2], pic: '=', size: 11, fill: C.lamp, ink: C.lamp }); }
    for (const r of runs) if (r.on) { const n = Math.min(9, Math.max(1, Math.round(r.length / 1.5))); for (let i = 0; i < n; i++) { const p = alongRun(r.pts, ((i / n) * r.length + time * r.speed * (r.back ? -1 : 1) % r.length + r.length) % r.length); if (!seenAt(storeys[p[3]].id)) continue; marks.add({ x: p[0], y: p[1] + liftOf(p[3]), z: p[2], pic: '=', size: 4.2, fill: r.colour, ink: r.colour }); } }
    for (const d of things) {
      if (!seenAt(d.level) || d.show === 'none') continue; const y = d.h + liftOf(li(d.level)); const dim = focus?.room && d.room !== focus.room ? 0.3 : 1;
      if (d.glow > 0 && g < GLOWS) { gp[g * 3] = d.x; gp[g * 3 + 1] = y; gp[g * 3 + 2] = d.y; col.set(d.glowColour ?? C.light); const k = d.glow * dim; gc[g * 3] = col.r * k; gc[g * 3 + 1] = col.g * k; gc[g * 3 + 2] = col.b * k; g += 1; }
      const h = held?.id === d.id ? held.p : 0; const big = d.show === 'full' || (close && d.show !== 'dot') || h > 0; const spin = d.spin && d.on ? time * d.spin : 0;
      if (!big) { marks.add({ x: d.x, y, z: d.y, pic: '=', size: d.on ? 8 : 5, fill: d.on ? d.colour : C.lineFaint, fillA: dim * (d.off ? 0.35 : d.on ? 1 : 0.8), ink: C.ground }); continue; }
      crowd.push({ key: d.id, r: d.on ? 12.5 : 11, up: d.h, spot: d, mark: { x: d.x, y, z: d.y, pic: d.icon, size: d.on ? 25 : 22, fill: d.on ? d.colour : C.ground, fillA: d.on ? dim : 0.86 * dim, ink: d.on ? (C.dark ? '#0c2026' : d.lit ? '#2b1d00' : '#ffffff') : d.off ? C.lineFaint : C.ink, inkA: dim * (d.off ? 0.55 : 1), spin, held: h } });
    }
    for (const p of people) if (seenAt(p.level)) crowd.push({ key: `who:${p.initials}`, r: 11.5, up: p.h, spot: p, mark: { x: p.x, y: p.h + liftOf(li(p.level)), z: p.y, pic: `=${p.initials}`, size: 23, fill: C.ink, ink: C.ground } });
    // Those with a picture ease apart, so each can be read and pressed.
    const to = apart(crowd.map((c) => { const [x, y] = project(c.spot.x, c.up, c.spot.y, c.spot.level); return { x, y, r: c.r }; })); const had = pushed; pushed = new Map(); const k = still ? 1 : 1 - Math.exp(-9 * dt);
    crowd.forEach((c, i) => { const was = had.get(c.key); const p = was ? [was[0] + (to[i][0] - was[0]) * k, was[1] + (to[i][1] - was[1]) * k] : to[i]; if (Math.hypot(p[0] - to[i][0], p[1] - to[i][1]) > 0.4) easing = true; pushed.set(c.key, p); marks.add({ ...c.mark, dx: p[0], dy: p[1] }); });
    marks.end(); glowG.setDrawRange(0, g); glowG.attributes.position.needsUpdate = true; glowG.attributes.color.needsUpdate = true;
  }

  // --- A finger or a mouse -------------------------------------------
  const pointers = new Map(); let start = null; let pinch = 0; let holdT = 0; let holdRaf = 0;
  const project = (x, up, y, level) => { const v = spot(x, up, y, li(level)).project(camera); return [((v.x + 1) / 2) * size[0], ((1 - v.y) / 2) * size[1]]; };
  function thingAt(px, py, reach = 24) { let best = null; let bd = reach; for (const d of things) { if (d.show === 'none' || !seenAt(d.level) || (focus?.room && d.room && d.room !== focus.room)) continue; const p = project(d.x, d.h, d.y, d.level); const by = pushed.get(d.id) ?? [0, 0]; const x = p[0] + by[0]; const y = p[1] + by[1]; const big = focus || d.show === 'full'; const dist = Math.hypot(x - px, y - py) + (big ? 0 : 9) + (d.on ? 0 : 1.5); if (dist < bd) { bd = dist; best = d; } } return best; }
  const ray = new THREE.Raycaster(); const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); const hit = new THREE.Vector3();
  function roomAt(px, py) { ray.setFromCamera(new THREE.Vector2((px / size[0]) * 2 - 1, 1 - (py / size[1]) * 2), camera); for (let i = storeys.length - 1; i >= 0; i--) { const s = storeys[i]; if (focus && i !== li(focus.level)) continue; plane.constant = -(s.z + s.y); if (!ray.ray.intersectPlane(plane, hit)) continue; const x = hit.x + mid[0]; const y = hit.z + mid[1]; const r = s.rooms.find((k) => k.rects.some(([x1, y1, x2, y2]) => x >= x1 - 0.1 && x <= x2 + 0.1 && y >= y1 - 0.1 && y <= y2 + 0.1)); if (r) return { room: r.id, level: s.id }; } return null; }
  const at = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const letGo = () => { clearTimeout(holdT); cancelAnimationFrame(holdRaf); if (held) { held = null; wake(); } };
  function down(e) {
    if (e.pointerType === 'mouse' && e.button) return; pointers.set(e.pointerId, at(e)); canvas.setPointerCapture?.(e.pointerId); touched = performance.now(); if (pointers.size === 2) { letGo(); start = null; const [a, b] = [...pointers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); return; }
    const [x, y] = at(e); start = { x, y, az: want.az, el: want.el, moved: false, thing: thingAt(x, y), done: false };
    if (start.thing) holdT = setTimeout(() => { const t0 = performance.now(); const d = start?.thing; if (!d) return; held = { id: d.id, p: 0 }; wake(); const go = () => { if (!held) return; held.p = Math.min(1, (performance.now() - t0) / 380); if (held.p >= 1) { start.done = true; const id = d.id; letGo(); navigator.vibrate?.(14); onHold(id); } else holdRaf = requestAnimationFrame(go); }; go(); }, 140);
    wake();
  }
  function move(e) {
    if (!pointers.has(e.pointerId)) return; pointers.set(e.pointerId, at(e)); touched = performance.now();
    if (pointers.size === 2 && own) { const [a, b] = [...pointers.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { zoom = Math.min(4, Math.max(0.7, (zoom * d) / pinch)); frame(); } pinch = d; wake(); return; }
    if (!start) return; const [x, y] = at(e); if (!start.moved && Math.hypot(x - start.x, y - start.y) > 7) { start.moved = true; letGo(); } if (start.moved && !start.done) { want.az = start.az - (x - start.x) * 0.0075; if (own || e.pointerType === 'mouse') { want.el = Math.min(1.45, Math.max(0.12, start.el + (y - start.y) * 0.006)); frame(); } wake(); }
  }
  function lift(e) { const was = start; pointers.delete(e.pointerId); pinch = 0; letGo(); if (!pointers.size) start = null; touched = performance.now(); wake(); if (!was || was.moved || was.done || e.type !== 'pointerup') return; const [x, y] = at(e); const room = roomAt(x, y); if (was.thing && (was.thing.show === 'full' || focus?.room || !room)) onTap({ device: was.thing.id }); else onTap(room); }
  const wheel = (e) => { if (!own && !e.ctrlKey) return; e.preventDefault(); zoom = Math.min(4, Math.max(0.7, zoom * Math.exp(-e.deltaY * 0.0012))); touched = performance.now(); frame(); wake(); };
  const nomenu = (e) => e.preventDefault(); canvas.style.touchAction = own ? 'none' : 'pan-y'; canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, lift); canvas.addEventListener('wheel', wheel, { passive: false }); canvas.addEventListener('contextmenu', nomenu);
  const lost = (e) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; }; const back = () => { restyle(); wake(); }; canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back);

  const fit = () => { const w = canvas.clientWidth; const h = canvas.clientHeight; if (!w || !h) return; const dpr = Math.min(2, devicePixelRatio || 1); size = [w, h]; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; marks.material.uniforms.dpr.value = dpr; marks.material.uniforms.view.value.set(w, h); for (const m of lineMats) m.resolution.set(w * dpr, h * dpr); frame(); if (last === 0) Object.assign(cam, want); wake(); };
  for (const m of lineMats) { m.userData.w = m.linewidth; m.opacity = m.userData.ghost ? (m.userData.weight === 'strong' ? 0.13 : 0.045) : m.userData.weight === 'strong' ? 0.95 : 0.72; const dpr = Math.min(2, devicePixelRatio || 1); m.linewidth = m.userData.w * dpr; m.userData.full = m.opacity; }
  const watch = new ResizeObserver(fit); watch.observe(canvas); const eye = new IntersectionObserver(([x]) => { visible = x.isIntersecting && !document.hidden; if (visible) wake(); }); eye.observe(canvas); const nap = () => { visible = !document.hidden; if (visible) wake(); }; document.addEventListener('visibilitychange', nap);
  restyle(); fit();

  return {
    plan, get spinning() { return spinning; },
    setColours(c) { C = c; restyle(); wake(); }, setThings(list) { things = list; wake(); }, setPeople(list) { people = list; wake(); },
    /** A wash of colour on each floor, and a second line on its name. */
    setRooms(map) { for (const s of storeys) for (const r of s.rooms) { const x = map[r.id]; r.want = x?.a ?? 0; if (x?.colour) r.m.color.set(x.colour); const second = x?.text ?? ''; if (second !== r.name.second) { r.name.second = second; r.name.paint(); } } wake(); },
    setRuns(list) { runs = list.map((x) => { const pts = run(x.from, x.to, building); return { ...x, pts, length: Math.max(0.1, lengthOf(pts)), speed: x.speed ?? 1.4 }; }); wake(); },
    setRoute(pts) { route = pts?.length > 1 ? { pts: pts.map((p) => [p.x, building.levels[li(p.level)].elevation + 0.05, p.y, li(p.level)]) } : null; if (route) route.length = lengthOf(route.pts); wake(); },
    /** Paint a value over every floor: cells of [x1, y1, x2, y2, level, colour, alpha]. */
    setField(cells) { for (const [g, o] of painted) { g.remove(o); o.geometry.dispose(); o.material.dispose(); } painted = []; if (!cells?.length) { wake(); return; } storeys.forEach((s) => { const mine = cells.filter((c) => c[4] === s.id); if (!mine.length) return; const p = new Float32Array(mine.length * 18); const k = new Float32Array(mine.length * 24); mine.forEach(([x1, y1, x2, y2, , c, a], j) => { const h = s.z + 0.009; p.set([x1, h, y1, x1, h, y2, x2, h, y2, x1, h, y1, x2, h, y2, x2, h, y1], j * 18); col.set(c); for (let v = 0; v < 6; v++) k.set([col.r, col.g, col.b, a], (j * 6 + v) * 4); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(k, 4)); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); o.renderOrder = 2; s.group.add(o); painted.push([s.group, o]); }); wake(); },
    focus(f) { focus = f; zoom = 1; if (f && want.el < 0.85) want.el = 1; if (!f) want.el = LOOK; frame(); wake(); }, setOpen(v) { wantOpen = v ? 1 : 0; frame(); wake(); }, setSpin(on) { spinning = on; if (on) touched = -Infinity; onTurn(on); wake(); }, nudge(by) { want.az += by; touched = performance.now(); wake(); }, zoomBy(k) { zoom = Math.min(4, Math.max(0.7, zoom * k)); frame(); wake(); }, tilt(el) { want.el = el; frame(); wake(); },
    where: (id) => { const d = things.find((x) => x.id === id); return d ? project(d.x, d.h, d.y, d.level) : null; }, wake,
    dispose() { gone = true; cancelAnimationFrame(raf); letGo(); watch.disconnect(); eye.disconnect(); document.removeEventListener('visibilitychange', nap); for (const j of junk) j.dispose(); marks.dispose(); renderer.dispose(); },
  };
}
