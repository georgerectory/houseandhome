// camera.js - where the drawing is looked at from. Pure: no three.js, no
// DOM, so how it moves can be checked by numbers.
//
// The eye circles a point. `az` is the way round, `el` the tilt, `dist`
// how far back, `x y z` the point. A finger moves the drawing directly
// and at once; anything else (a button, a row pressed) is eased.

export const FOV = 24; const HALF = Math.tan((FOV * Math.PI) / 360);
export const TILT = [0.1, 1.5]; const KEYS = ['az', 'el', 'dist', 'x', 'y', 'z'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)); const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];

/** Right, up and forward, as the eye sees them. */
export function basis(az, el) { const [s, c, S, C] = [Math.sin(az), Math.cos(az), Math.sin(el), Math.cos(el)]; return { r: [c, 0, -s], u: [-s * S, C, -c * S], f: [-s * C, -S, -c * C] }; }
/** The same way round, written as the number nearest to `near`. */
export const nearest = (az, near) => az + Math.round((near - az) / (Math.PI * 2)) * Math.PI * 2;

/** The closest view that has every point in it. `pad` is the clear edge
 *  to leave in pixels: top, right, bottom, left. */
export function fit(points, { az, el, w, h, pad = [0, 0, 0, 0] }) {
  const { r, u, f } = basis(az, el); const P = points.map((p) => [dot(p, r), dot(p, u), dot(p, f)]); const v = HALF; const side = (v * w) / h;
  const edge = (t, full) => Math.max(0.15, 1 - (2 * t) / full); const [T, R, B, L] = [v * edge(pad[0], h), side * edge(pad[1], w), v * edge(pad[2], h), side * edge(pad[3], w)];
  const most = (fn) => P.reduce((a, p) => Math.max(a, fn(p)), -Infinity); const a1 = most((p) => p[0] - R * p[2]); const a2 = most((p) => -p[0] - L * p[2]); const b1 = most((p) => p[1] - T * p[2]); const b2 = most((p) => -p[1] - B * p[2]);
  const back = Math.min(-(a1 + a2) / (R + L), -(b1 + b2) / (T + B)); const cx = (a1 + R * back - a2 - L * back) / 2; const cy = (b1 + T * back - b2 - B * back) / 2;
  const deep = P.reduce((a, p) => a + p[2], 0) / P.length; const at = (i) => r[i] * cx + u[i] * cy + f[i] * deep; return { az, el, dist: deep - back, x: at(0), y: at(1), z: at(2) };
}

export function createCamera() {
  const now = { az: 0.62, el: 0.66, dist: 40, x: 0, y: 2.5, z: 0 }; const to = { ...now }; let size = [1, 1]; let near = 1.2; let far = 90; let room = null; let floor = 0; let fling = null; let home = { ...now }; let moved = false; let quick = false;
  const both = (fn) => { fn(now); fn(to); }; const perPx = (s) => (2 * HALF * s.dist) / size[1];
  const keep = (s) => { s.el = clamp(s.el, ...TILT); if (room) for (const [k, i] of [['x', 0], ['y', 1], ['z', 2]]) s[k] = clamp(s[k], room[0][i], room[1][i]); };
  const push = (s, dx, dy) => { const { r, u } = basis(s.az, s.el); const k = perPx(s); s.x += (-dx * r[0] + dy * u[0]) * k; s.y += (-dx * r[1] + dy * u[1]) * k; s.z += (-dx * r[2] + dy * u[2]) * k; };
  // Turning is about a point on the floor looked at, not one hanging in
  // the air: the point is moved along the line of sight, so nothing on
  // the screen moves with it.
  const seat = (s) => { const { f } = basis(s.az, s.el); if (f[1] > -0.2) return; const t = (floor - s.y) / f[1]; if (s.dist + t < near || s.dist + t > far) return; s.x += f[0] * t; s.y = floor; s.z += f[2] * t; s.dist += t; };
  const closer = (s, k, px, py) => { const d = clamp(s.dist / k, near, far); const g = 1 - d / s.dist; const { r, u } = basis(s.az, s.el); const a = (px - size[0] / 2) * perPx(s) * g; const b = (size[1] / 2 - py) * perPx(s) * g; s.x += r[0] * a + u[0] * b; s.y += r[1] * a + u[1] * b; s.z += r[2] * a + u[2] * b; s.dist = d; };
  return {
    now, to, get moved() { return moved; }, get size() { return size; },
    resize(w, h) { size = [w, h]; },
    /** How far it may go: the box the point stays in, how near and far
     *  the eye may stand, and the height it turns about. */
    within(o) { if (o.box) room = o.box; if (o.near) near = o.near; if (o.far) far = o.far; if (o.floor !== undefined) floor = o.floor; },
    /** Look from here. This becomes the view that `rest` goes back to. */
    go(view, jump = false) { fling = null; quick = false; Object.assign(to, home, view); to.az = nearest(to.az, now.az); home = { ...to }; moved = false; if (jump) Object.assign(now, to); },
    rest() { this.go(home); },
    /** A finger is on it: stop where it is. */
    hold() { fling = null; quick = false; Object.assign(to, now); },
    turn(dx, dy = 0) { moved = true; const k = Math.PI / Math.max(280, Math.min(size[0], 720)); both((s) => { s.az -= dx * k; s.el += dy * k * 0.8; keep(s); }); },
    slide(dx, dy) { moved = true; both((s) => { push(s, dx, dy); seat(s); keep(s); }); },
    twist(a) { moved = true; both((s) => { s.az += a; }); },
    /** Closer about a place on the screen, which stays where it is. */
    zoom(k, px = size[0] / 2, py = size[1] / 2) { moved = true; both((s) => { closer(s, k, px, py); keep(s); }); },
    /** The same by a button, a key or a wheel's notch: eased. */
    nudge({ zoom, at, az = 0, el = 0, x = 0, y = 0, tilt }) { moved = true; fling = null; quick = true; if (zoom) closer(to, zoom, ...(at ?? [size[0] / 2, size[1] / 2])); to.az += az; to.el += el; if (tilt !== undefined) to.el = tilt; if (x || y) { push(to, x, y); seat(to); } keep(to); },
    /** Turn by itself: not counted as somebody moving it. */
    drift(a) { both((s) => { s.az += a; }); },
    /** Let go while still moving, in pixels a second: it runs on and slows. */
    release(vx, vy, how) { const v = Math.hypot(vx, vy); if (v < 60) return; const k = Math.min(1, 2600 / v); fling = { vx: vx * k, vy: vy * k, how }; },
    /** Move on by `dt` seconds. True while there is more to come. */
    step(dt, still = false) {
      if (fling && still) fling = null; if (fling) { const k = Math.exp(-4.2 * dt); const [dx, dy] = [fling.vx * dt, fling.vy * dt]; if (fling.how === 'slide') this.slide(dx, dy); else this.turn(dx, fling.how === 'level' ? 0 : dy); fling.vx *= k; fling.vy *= k; if (Math.hypot(fling.vx, fling.vy) < 14) fling = null; return true; }
      const k = still ? 1 : 1 - Math.exp(-dt * (quick ? 13 : 6.5)); let busy = false; for (const n of KEYS) { const gap = to[n] - now[n]; const small = n === 'az' || n === 'el' ? 4e-4 : 2e-3; if (Math.abs(gap) > small) { now[n] += gap * k; busy = true; } else now[n] = to[n]; } return busy;
    },
    /** Where the eye is, for the drawing to be made from. */
    eye(s = now) { const { f } = basis(s.az, s.el); return [s.x - f[0] * s.dist, s.y - f[1] * s.dist, s.z - f[2] * s.dist]; },
    /** Pixels to a metre at the point looked at. */
    scale: () => 1 / perPx(now),
    /** A place in the house, on the screen. The third is how far away. */
    project(p, s = now) { const { r, u, f } = basis(s.az, s.el); const q = [p[0] - s.x, p[1] - s.y, p[2] - s.z]; const deep = dot(q, f) + s.dist; const k = size[1] / (2 * HALF * Math.max(0.05, deep)); return [size[0] / 2 + dot(q, r) * k, size[1] / 2 - dot(q, u) * k, deep]; },
  };
}
