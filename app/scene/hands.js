// hands.js - fingers, a mouse, a trackpad and a keyboard, moving the eye.
//
//   one finger    turn and tilt          left button     turn and tilt
//   two fingers   slide, pinch, twist    right or Shift  slide
//   hold a thing  switch it              wheel, pinch    closer, at the pointer
//   tap           choose                 sideways swipe  turn
//
// `own` is a drawing that fills its place. One that sits in a page to be
// read turns sideways only, so that a thumb can still scroll past it.

const CLICK = 7; const WAIT = 140; const FILL = 380;

export function createHands(el, camera, { own, wake, thingAt, onTap, onHold, onHover, onHeld }) {
  const on = new Map(); let one = null; let two = null; let armed = 0; let ring = 0; let touched = -Infinity;
  const at = (e) => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const letGo = () => { clearTimeout(armed); cancelAnimationFrame(ring); onHeld(null); };
  const begin = (x, y, e, moved = false) => { one = { x, y, x0: x, y0: y, t: performance.now(), vx: 0, vy: 0, moved, done: false, slide: own && (e.button === 2 || e.button === 1 || e.shiftKey), flat: !own && e.pointerType !== 'mouse', thing: null }; };
  const pair = () => { const [a, b] = [...on.values()]; return { gap: Math.max(12, Math.hypot(a[0] - b[0], a[1] - b[1])), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, turn: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };

  function down(e) {
    if (e.pointerType === 'mouse' && e.button && !own) return; const [x, y] = at(e); on.set(e.pointerId, [x, y]); el.setPointerCapture?.(e.pointerId); touched = performance.now(); camera.hold(); wake();
    if (on.size === 2) { letGo(); one = null; two = { ...pair(), twisted: 0 }; return; } if (on.size > 2) return;
    begin(x, y, e); if (one.slide) return; const thing = thingAt(x, y); one.thing = thing; if (!thing) return;
    // Held long enough, a thing is switched. The ring says so as it fills.
    armed = setTimeout(() => { const t0 = performance.now(); const fill = () => { if (!one || one.moved) return; const p = Math.min(1, (performance.now() - t0) / FILL); onHeld({ id: thing, p }); wake(); if (p < 1) { ring = requestAnimationFrame(fill); return; } one.done = true; letGo(); navigator.vibrate?.(14); onHold(thing); }; fill(); }, WAIT);
  }
  function move(e) {
    if (!on.has(e.pointerId)) { if (e.pointerType === 'mouse') onHover(thingAt(...at(e))); return; }
    const [x, y] = at(e); on.set(e.pointerId, [x, y]); touched = performance.now();
    if (two && on.size >= 2) {
      const p = pair(); camera.slide(p.x - two.x, p.y - two.y); camera.zoom(p.gap / two.gap, p.x, p.y);
      // A pinch is never quite straight, so a twist counts only once it
      // is plainly meant.
      let turn = p.turn - two.turn; if (turn > Math.PI) turn -= 2 * Math.PI; if (turn < -Math.PI) turn += 2 * Math.PI; const twisted = two.twisted + turn; if (Math.abs(twisted) > 0.16) camera.twist(turn); two = { ...p, twisted }; wake(); return;
    }
    if (!one || one.done) return; if (!one.moved) { if (Math.hypot(x - one.x0, y - one.y0) < CLICK) return; one.moved = true; one.x = x; one.y = y; one.t = performance.now(); letGo(); return; }
    const t = performance.now(); const dt = Math.max(1, t - one.t) / 1000; const [dx, dy] = [x - one.x, y - one.y]; const k = Math.min(1, dt * 22); one.vx += (dx / dt - one.vx) * k; one.vy += (dy / dt - one.vy) * k; one.x = x; one.y = y; one.t = t;
    if (one.slide) camera.slide(dx, dy); else camera.turn(dx, one.flat ? 0 : dy); wake();
  }
  function up(e) {
    if (!on.delete(e.pointerId)) return; touched = performance.now(); letGo(); wake();
    // Lifting one of two leaves the other holding on, from where it is.
    if (two) { two = null; if (on.size === 1) { const [x, y] = [...on.values()][0]; begin(x, y, e, true); } return; }
    const was = one; if (!on.size) one = null; if (!was || was.done || e.type !== 'pointerup') return;
    if (was.moved) { if (performance.now() - was.t < 70) camera.release(was.vx, was.vy, was.slide ? 'slide' : was.flat ? 'level' : 'turn'); return; }
    if (!was.slide) onTap(...at(e), was.thing);
  }
  function wheel(e) {
    const pinch = e.ctrlKey || e.metaKey; if (!own && !pinch) return; e.preventDefault(); touched = performance.now(); const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1; const [dx, dy] = [e.deltaX * unit, e.deltaY * unit];
    if (Math.abs(dx) > Math.abs(dy) && !pinch) camera.turn(-dx * 0.6); else if (pinch) camera.zoom(Math.exp(-dy * 0.01), ...at(e)); else camera.nudge({ zoom: Math.exp(-Math.max(-240, Math.min(240, dy)) * 0.0022), at: at(e) }); wake();
  }
  // Safari on a Mac tells of a trackpad's pinch in its own way.
  let scale = 1; const pinchOn = (e) => { e.preventDefault(); if (on.size) return; if (e.type === 'gesturestart') { scale = 1; camera.hold(); } else { camera.zoom(e.scale / scale, ...at(e)); scale = e.scale; } touched = performance.now(); wake(); };
  function key(e) {
    if (e.altKey || e.metaKey || e.ctrlKey) return; const far = 0.26; const step = 60;
    const go = { ArrowLeft: e.shiftKey ? { x: step } : { az: -far }, ArrowRight: e.shiftKey ? { x: -step } : { az: far }, ArrowUp: e.shiftKey ? { y: step } : { el: far / 2 }, ArrowDown: e.shiftKey ? { y: -step } : { el: -far / 2 }, '+': { zoom: 1.3 }, '=': { zoom: 1.3 }, '-': { zoom: 1 / 1.3 }, _: { zoom: 1 / 1.3 } }[e.key];
    if (go) camera.nudge(go); else if (e.key === '0' || e.key === 'Home') camera.rest(); else return; e.preventDefault(); touched = performance.now(); wake();
  }
  const stop = (e) => e.preventDefault(); const away = () => onHover(null); const all = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['pointerleave', away], ['contextmenu', stop], ['wheel', wheel, { passive: false }], ['gesturestart', pinchOn, { passive: false }], ['gesturechange', pinchOn, { passive: false }], ['keydown', key]];
  el.style.touchAction = own ? 'none' : 'pan-y'; for (const [n, f, o] of all) el.addEventListener(n, f, o);
  return { get busy() { return on.size > 0; }, get touched() { return touched; }, dispose() { letGo(); for (const [n, f, o] of all) el.removeEventListener(n, f, o); } };
}
