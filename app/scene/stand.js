// stand.js - where each thing stands and which way it faces, worked out
// from the drawing. Pure.
//
// A device is recorded as a point. That a radiator hangs on the wall
// behind it, or that a washing machine is the one already drawn in the
// utility room, is read from the plan, so nobody has to type it.
import { rects, inRect, centre, openingsOf } from '../kernel/places.js';

const HUNG = new Set(['radiator', 'towel_rail', 'boiler', 'aircon', 'heater', 'blind', 'tv', 'speaker', 'elec_meter', 'gas_meter', 'stopcock', 'shower', 'charger', 'home_battery', 'doorbell', 'camera', 'lock', 'contact', 'alarm', 'outdoor_light', 'strip_light', 'router', 'hub', 'nas', 'vacuum', 'fan', 'purifier', 'fridge', 'oven', 'hob', 'dishwasher', 'washer', 'garage', 'gate']);
/** A device that is a piece of furniture already drawn. */
const IS = { fridge: ['fridge'], oven: ['oven'], hob: ['hob'], dishwasher: ['dishwasher'], washer: ['washer'] };
/** One that stands on, or belongs to, a piece of furniture. */
const ON = { tap: ['sink', 'basin'], computer: ['desk', 'table'], kettle: ['worktop', 'sink', 'island'], coffee: ['worktop', 'sink', 'island'], strip_light: ['worktop', 'sink'], tv: ['shelf'], router: ['shelf', 'desk'], hub: ['shelf', 'desk'], nas: ['shelf', 'desk'] };
const TALL = { worktop: 0.92, sink: 0.92, island: 0.92, basin: 0.87, desk: 0.74, table: 0.74 };
const WAY = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
export const turnTo = ([x, y]) => Math.atan2(x, y);

/** The nearest wall of the room, and the way into the room from it. */
function wallIn(room, x, y) { let best = null; for (const [x1, y1, x2, y2] of rects(room)) for (const [by, n] of [[x - x1, [1, 0]], [x2 - x, [-1, 0]], [y - y1, [0, 1]], [y2 - y, [0, -1]]]) if (inRect([x1, y1, x2, y2], x, y, 0.3) && (!best || Math.abs(by) < best.by)) best = { by: Math.abs(by), n }; return best; }
/** The nearest outside wall, and the way out from it. */
function wallOut(b, x, y, level) {
  let best = null; for (const w of b.walls) { if (w.kind === 'internal' || (level && w.level !== level)) continue; const [dx, dy] = [w.b[0] - w.a[0], w.b[1] - w.a[1]]; const L = Math.hypot(dx, dy); if (!L) continue; const t = Math.min(1, Math.max(0, ((x - w.a[0]) * dx + (y - w.a[1]) * dy) / (L * L))); const [px, py] = [w.a[0] + dx * t, w.a[1] + dy * t]; const by = Math.hypot(x - px, y - py); if (best && by >= best.by) continue; const s = Math.sign((x - px) * -dy + (y - py) * dx) || 1; best = { by, n: [(-dy / L) * s, (dx / L) * s] }; }
  if (best && best.by < 0.02) { const [px, py] = [x + best.n[0] * 0.5, y + best.n[1] * 0.5]; if (b.rooms.some((r) => (!level || r.level === level) && rects(r).some((q) => inRect(q, px, py)))) best.n = best.n.map((v) => -v); } return best;
}
const middle = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];

/** Furniture and what is built in, as things that stand somewhere. */
export function furnish(building) {
  const fitted = building.features.filter((f) => /fitted/.test(f.kind)).map((f) => ({ ...f, kind: /shelv/.test(f.kind) ? 'shelf' : 'wardrobe', name: f.name ?? (/shelv/.test(f.kind) ? 'Fitted shelves' : 'Fitted wardrobe'), facing: f.facing ?? away(f, building) }));
  return [...building.furniture, ...fitted].map((f) => {
    const [x, y] = middle(f.rect); const facing = f.facing ?? 's'; const n = WAY[facing]; const long = facing === 'e' || facing === 'w'; const [w, d] = [f.rect[2] - f.rect[0], f.rect[3] - f.rect[1]]; const z = building.levels.find((l) => l.id === f.level)?.elevation ?? 0;
    return { id: `f:${f.id}`, of: f, kind: f.kind, name: f.name ?? f.kind, room: f.room ?? null, level: f.level, x, y, h: z, turn: turnTo(n), front: !!f.facing, flip: facing === 'n' || facing === 'e', size: { floor: 0, w: long ? d : w, d: long ? w : d, ht: f.height } };
  });
}
/** Which way a fitted cupboard faces: away from the wall it backs onto. */
function away(f, b) { const r = b.rooms.find((q) => q.id === f.room); if (!r) return 's'; const [x1, y1, x2, y2] = r.rect ?? r.rects[0]; const g = { s: Math.abs(f.rect[1] - y1), n: Math.abs(f.rect[3] - y2), e: Math.abs(f.rect[0] - x1), w: Math.abs(f.rect[2] - x2) }; const wide = f.rect[2] - f.rect[0] > f.rect[3] - f.rect[1]; return Object.entries(g).filter(([k]) => (wide ? 'ns' : 'ew').includes(k)).sort((p, q) => p[1] - q[1])[0][0]; }

/** The furniture no device stands in for. */
export function spare(building, devices, furniture = furnish(building)) { const taken = new Set(devices.map((d) => IS[d.kind] && standing(d, building, furniture).taken).filter(Boolean)); return furniture.filter((f) => !taken.has(f.id)); }

/** Panels on the slope they are nearest to, clear of its edges: as many
 *  in each row as the hips leave space for. */
const PANEL = [1, 1.6]; const CLEAR = 0.4;
function onRoof(building, d, size) {
  const r = building.roofs?.[0]; if (!r) return { pitch: -0.6, size: { ...size, rows: [4, 4] } };
  const o = r.overhang ?? 0.3; const ax = r.ridgeAxis === 'x'; const [mx, my] = middle(r.over); const long = (ax ? r.over[2] - r.over[0] : r.over[3] - r.over[1]) + 2 * o; const deep = ((ax ? r.over[3] - r.over[1] : r.over[2] - r.over[0]) / 2) + o; const side = Math.sign(ax ? d.y - my : d.x - mx) || 1; const pitch = ((r.pitchDeg ?? 35) * Math.PI) / 180; const ends = r.kind === 'hipped' ? r.hipEnds?.length ?? 2 : 0;
  const rows = []; for (let top = CLEAR + PANEL[1]; top * Math.cos(pitch) < deep - CLEAR / 2 && rows.length < 2; top += PANEL[1]) { const n = Math.min(4, Math.floor((long - top * Math.cos(pitch) * ends - 2 * CLEAR) / PANEL[0])); if (n > 0) rows.push(n); }
  const up = CLEAR + (Math.max(1, rows.length) * PANEL[1]) / 2; const out = deep - up * Math.cos(pitch); return { x: ax ? mx : mx + side * out, y: ax ? my + side * out : my, h: r.eavesHeight + up * Math.sin(pitch), turn: turnTo(ax ? [0, side] : [side, 0]), front: true, pitch: pitch - Math.PI / 2, size: { ...size, rows: rows.length ? rows : [1] } };
}

/** One device: where to draw it, which way round, and what is known of
 *  its surroundings. `taken` is the furniture it stands in for. */
export function standing(d, building, furniture) {
  const level = building.levels.find((l) => l.id === d.level) ?? building.levels[0]; const room = building.rooms.find((r) => r.id === d.room) ?? null; const base = { x: d.x, y: d.y, h: d.h, turn: 0, front: false, taken: null, pitch: 0 };
  const near = (kinds, reach) => furniture.filter((f) => f.level === level.id && kinds.includes(f.kind) && inRect(f.of.rect, d.x, d.y, reach)).sort((p, q) => Math.hypot(p.x - d.x, p.y - d.y) - Math.hypot(q.x - d.x, q.y - d.y))[0];
  const self = IS[d.kind] && near(IS[d.kind], 0.1); if (self) return { ...base, x: self.x, y: self.y, h: self.h, turn: self.turn, front: self.front, taken: self.id, size: { ...self.size } };
  const size = { floor: level.elevation - d.h, top: level.elevation + (level.ceilingHeight ?? 2.4) - d.h };
  if (d.kind === 'solar') return { ...base, ...onRoof(building, d, size) };
  if (d.kind === 'motion' && room) { const [cx, cy] = centre(room); return { ...base, turn: turnTo([cx - d.x, cy - d.y]), front: true, size }; }
  const wall = room ? wallIn(room, d.x, d.y) : wallOut(building, d.x, d.y, d.kind === 'solar' ? null : level.id); size.wall = wall?.by ?? 0.3; let n = d.facing ?? null;
  const on = ON[d.kind] && near(ON[d.kind], 0.12); if (on) { size.d = on.size.d; const top = level.elevation + (on.of.height && !['sink', 'worktop', 'basin', 'desk', 'table', 'island'].includes(on.kind) ? on.of.height : TALL[on.kind] ?? on.of.height ?? 0.9); if (Math.abs(top - d.h) < 0.5) size.base = top - d.h; if (on.front) n ??= [Math.sin(on.turn), Math.cos(on.turn)]; if (d.kind === 'strip_light' || d.kind === 'tv') size.w = on.size.w; }
  if (d.kind === 'radiator' && !d.width && room) { const w = openingsOf(building, room, 'window').find((o) => Math.hypot(o.x - d.x, o.y - d.y) < 0.8); if (w) size.w = Math.min(1.4, Math.max(0.5, w.width * 0.85)); } if (d.width) size.w = d.width; if (HUNG.has(d.kind)) n ??= wall?.n ?? null;
  return { ...base, turn: n ? turnTo(n) : 0, front: !!n, size };
}
