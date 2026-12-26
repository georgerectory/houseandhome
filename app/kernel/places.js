// places.js - reading a drawn building: where a room's middle is, which
// wall a window sits in, which side of a door is outside, and how one
// room leads to another.
//
// Plan space throughout: metres, x to the east, y to the SOUTH, h up.
// Nothing here is stored; it is worked out from the drawing every time,
// so a corrected wall moves everything that depended on it.

const area = ([x1, y1, x2, y2]) => (x2 - x1) * (y2 - y1);
export const rects = (room) => room.rects ?? [room.rect];
export const mainRect = (room) => rects(room).reduce((a, b) => (area(b) > area(a) ? b : a));
export const centre = (room) => { const [x1, y1, x2, y2] = mainRect(room); return [(x1 + x2) / 2, (y1 + y2) / 2]; };
export const inRect = ([x1, y1, x2, y2], x, y, pad = 0) => x >= x1 - pad && x <= x2 + pad && y >= y1 - pad && y <= y2 + pad;
export const roomArea = (room) => room.areaM2 ?? rects(room).reduce((a, r) => a + area(r), 0);

/** What a room can be for, in words. A job or a duty names one of these
 *  and not one house's room, so it moves house with the household. */
export const PURPOSES = { kitchen: 'Kitchen', living: 'Living room', dining: 'Dining room', hall: 'Hall', bathroom: 'Bathroom', ensuite: 'En-suite', wc: 'Downstairs loo', bedroom: 'Bedrooms', office: 'Study', utility: 'Utility', store: 'Store' };

/** What a room is for, from its type, or its id and name when the
 *  drawing did not say. */
export function purpose(room) {
  const t = `${room.roomType ?? ''} ${room.id} ${room.name}`.toLowerCase();
  const table = [
    ['ensuite', /en.?suite/], ['bathroom', /bath|shower/], ['wc', /\bwc\b|cloak/], ['kitchen', /kitchen/],
    ['utility', /boot|utility|laundry/], ['hall', /hall|landing|stair/], ['office', /office|study|snug|library/],
    ['living', /living|lounge|sitting|family|drawing/], ['dining', /dining/], ['bedroom', /bed|master|nursery/], ['store', /store|lean|larder|garage/],
  ];
  return table.find(([, re]) => re.test(t))?.[0] ?? 'living';
}

const wallOf = (b, o) => b.walls.find((w) => w.id === o.wall);
/** An opening's middle on the plan, and the wall's direction. */
export function openingAt(building, o) {
  const w = wallOf(building, o); const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
  const d = [(w.b[0] - w.a[0]) / len, (w.b[1] - w.a[1]) / len];
  return { x: w.a[0] + d[0] * o.at, y: w.a[1] + d[1] * o.at, dir: d, normal: [-d[1], d[0]], level: w.level, external: w.kind === 'external', thickness: w.thickness };
}

/** The rooms on each side of an opening: null for the outside. */
export function sides(building, o) {
  const p = openingAt(building, o);
  return [1, -1].map((s) => {
    for (const reach of [0.35, 0.6, 0.95]) {
      const x = p.x + p.normal[0] * s * reach; const y = p.y + p.normal[1] * s * reach;
      const hit = building.rooms.find((r) => r.level === p.level && rects(r).some((q) => inRect(q, x, y)));
      if (hit) return { room: hit, x, y };
    }
    return { room: null, x: p.x + p.normal[0] * s * 0.5, y: p.y + p.normal[1] * s * 0.5 };
  });
}

/** Windows and external doors belonging to a room. */
export function openingsOf(building, room, type) {
  return building.openings.filter((o) => o.type === type && wallOf(building, o)?.level === room.level)
    .filter((o) => sides(building, o).some((s) => s.room?.id === room.id))
    .map((o) => ({ ...o, ...openingAt(building, o), outside: sides(building, o).find((s) => !s.room) ?? null }));
}

/** The way in: the outside door that opens into a hall, else any. */
export function frontDoor(building) {
  const doors = building.openings.filter((o) => o.type === 'door').map((o) => ({ o, s: sides(building, o) })).filter((d) => d.s.some((x) => !x.room));
  return (doors.find((d) => d.s.some((x) => x.room && purpose(x.room) === 'hall')) ?? doors[0])?.o ?? null;
}

/**
 * The house as a walkable graph: rooms, doorways and stairs.
 * A doorway is a node of its own, so a route drawn along it goes through
 * the door and not through the wall.
 */
export function walkGraph(building) {
  const nodes = new Map(); const edges = new Map();
  const add = (id, x, y, level, room = null) => { nodes.set(id, { id, x, y, level, room }); edges.set(id, []); };
  const join = (a, b, extra = 0) => {
    const p = nodes.get(a); const q = nodes.get(b); if (!p || !q) return;
    const d = Math.hypot(p.x - q.x, p.y - q.y) + extra; edges.get(a).push([b, d]); edges.get(b).push([a, d]);
  };
  for (const r of building.rooms) { const [x, y] = centre(r); add(r.id, x, y, r.level, r.id); }
  const through = new Map(building.rooms.map((r) => [r.id, []]));
  for (const o of building.openings) {
    if (o.type !== 'door') continue;
    const s = sides(building, o); const p = openingAt(building, o);
    if (!s.some((x) => x.room)) continue;
    const id = `door:${o.id}`; add(id, p.x, p.y, p.level);
    for (const x of s) if (x.room) { join(id, x.room.id); through.get(x.room.id).push(id); }
  }
  // Two doors of one room are joined directly: nobody walks to the
  // middle of the hall to cross it.
  for (const list of through.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) join(list[i], list[j]);
  for (const st of building.stairs ?? []) {
    const [x0, y0, x1, y1] = st.footprint; const up = st.direction ?? '-y';
    const x = (x0 + x1) / 2; const y = (y0 + y1) / 2;
    const foot = up.includes('y') ? [x, up.startsWith('-') ? y1 : y0] : [up.startsWith('-') ? x1 : x0, y];
    const head = up.includes('y') ? [x, up.startsWith('-') ? y0 : y1] : [up.startsWith('-') ? x0 : x1, y];
    const lower = building.rooms.find((r) => r.id === st.from); const upper = building.rooms.find((r) => r.id === st.to);
    if (!lower || !upper) continue;
    add(`foot:${st.id}`, ...foot, lower.level); add(`head:${st.id}`, ...head, upper.level);
    join(`foot:${st.id}`, `head:${st.id}`, 4);
    for (const [end, room] of [[`foot:${st.id}`, lower], [`head:${st.id}`, upper]]) { join(end, room.id); for (const d of through.get(room.id)) join(end, d); }
  }
  return { nodes, edges };
}

/** Shortest walk between two places: { metres, path: [node ids] }. */
export function walk(graph, from, to) {
  const dist = new Map([[from, 0]]); const prev = new Map(); const open = new Set([from]);
  while (open.size) {
    let u = null; for (const x of open) if (u === null || dist.get(x) < dist.get(u)) u = x;
    open.delete(u);
    if (u === to) break;
    for (const [v, w] of graph.edges.get(u) ?? []) {
      const d = dist.get(u) + w;
      if (d < (dist.get(v) ?? Infinity)) { dist.set(v, d); prev.set(v, u); open.add(v); }
    }
  }
  if (!dist.has(to)) return { metres: Infinity, path: [] };
  const path = [to]; while (path[0] !== from) path.unshift(prev.get(path[0]));
  return { metres: dist.get(to), path };
}
