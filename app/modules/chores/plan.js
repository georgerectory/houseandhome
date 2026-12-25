// plan.js - the round on the floor plans: walls, doors, the way through
// them, and a number in each room in the order they are walked. The sums
// come first and know no browser.
import { html, useMemo } from '../../vendor/ui.js';
import { rects } from '../../kernel/places.js';

const n = (v) => Math.round(v * 1000) / 1000;
/** Every floor as shapes, in metres: what the drawing says, and no more. */
export function floors(building) {
  const xs = building.walls.flatMap((w) => [w.a[0], w.b[0]]); const ys = building.walls.flatMap((w) => [w.a[1], w.b[1]]); const pad = 0.2; const box = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) - Math.min(...xs) + pad * 2, Math.max(...ys) - Math.min(...ys) + pad * 2];
  return building.levels.map((l) => {
    const walls = []; const panes = [];
    for (const w of building.walls) {
      if (w.level !== l.id) continue; const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (!len) continue; const d = [(w.b[0] - w.a[0]) / len, (w.b[1] - w.a[1]) / len]; const p = (t, off = 0) => `${n(w.a[0] + d[0] * t - d[1] * off)} ${n(w.a[1] + d[1] * t + d[0] * off)}`; const cap = w.thickness / 2; let at = -cap;
      for (const o of building.openings.filter((x) => x.wall === w.id).sort((a, b) => a.at - b.at)) { const [from, to] = [o.at - o.width / 2, o.at + o.width / 2]; if (from > at) walls.push({ d: `M${p(at)}L${p(from)}`, t: w.thickness }); at = to; if (o.type === 'window') panes.push(`M${p(from, cap)}L${p(to, cap)}M${p(from, -cap)}L${p(to, -cap)}M${p(from)}L${p(to)}`); }
      if (at < len + cap) walls.push({ d: `M${p(at)}L${p(len + cap)}`, t: w.thickness });
    }
    const steps = (building.stairs ?? []).filter((s) => [s.from, s.to].some((id) => building.rooms.find((r) => r.id === id)?.level === l.id)).map((s) => { const [x0, y0, x1, y1] = s.footprint; const k = s.risers ?? 13; const down = (s.direction ?? '-y').includes('y'); return Array.from({ length: k }, (_, i) => (down ? `M${n(x0)} ${n(y0 + ((y1 - y0) * i) / (k - 1))}H${n(x1)}` : `M${n(x0 + ((x1 - x0) * i) / (k - 1))} ${n(y0)}V${n(y1)}`)).join(''); }).join('');
    return { id: l.id, name: l.name, box, walls, panes: panes.join(''), steps, rooms: building.rooms.filter((r) => r.level === l.id).map((r) => ({ id: r.id, name: r.name, rects: rects(r) })), things: (building.furniture ?? []).filter((f) => f.level === l.id && f.rect).map((f) => f.rect) };
  });
}
/** The walk, cut into one line a floor each time the stairs are climbed. */
export function trailOn(path, level) { const out = []; let run = []; for (const p of path ?? []) { if (p.level === level) run.push(p); else if (run.length) { out.push(run); run = []; } } if (run.length) out.push(run); return out.filter((r) => r.length > 1).map((r) => `M${r.map((p) => `${n(p.x)} ${n(p.y)}`).join('L')}`).join(''); }

/** `stops` is [{ no, room, level, x, y, over, next }]; two in one room
 *  stand side by side. */
export function Plan({ building, need, path, stops, onRoom }) {
  const all = useMemo(() => floors(building), [building]);
  return html`<div class="chores-plan">${all.map((f) => { const [bx, by, bw, bh] = f.box; return html`<figure key=${f.id}><div class="chores-plan__sheet"><svg viewBox=${f.box.join(' ')} aria-hidden="true">
    ${f.rooms.map((r) => r.rects.map(([x0, y0, x1, y1], i) => html`<rect key=${r.id + i} class="chores-plan__room" style=${{ '--a': need[r.id] ?? 0 }} x=${x0} y=${y0} width=${x1 - x0} height=${y1 - y0} onClick=${() => onRoom({ room: r.id })} />`))}
    ${f.things.map(([x0, y0, x1, y1], i) => html`<rect key=${i} class="chores-plan__thing" x=${x0} y=${y0} width=${x1 - x0} height=${y1 - y0} />`)}<path class="chores-plan__fine" d=${f.steps} /><path class="chores-plan__fine" d=${f.panes} />${f.walls.map((w, i) => html`<path key=${i} class="chores-plan__wall" d=${w.d} stroke-width=${w.t} />`)}
    <path class="chores-plan__halo" d=${trailOn(path, f.id)} /><path class="chores-plan__way" d=${trailOn(path, f.id)} /></svg>
    ${stops.filter((s) => s.level === f.id).map((s) => { const twin = stops.filter((x) => x.room === s.room); const i = twin.indexOf(s); return html`<span key=${s.no} class="chores-no" data-over=${s.over ? '' : null} data-next=${s.next ? '' : null} style=${{ '--x': (s.x - bx) / bw, '--y': (s.y - by) / bh, '--i': i - (twin.length - 1) / 2 }}>${s.no}</span>`; })}</div><figcaption>${f.name}</figcaption></figure>`; })}</div>`;
}
