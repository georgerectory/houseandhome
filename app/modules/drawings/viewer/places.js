// viewer/places.js - everywhere the walkthrough can put you.
//
// Pure: a building in, a list of places out, and a named place resolved
// to a standing position. The viewer applies it; none of the arithmetic
// here needs a camera, so all of it can be checked in a test.
//
// OUTSIDE COMES FIRST, and that is deliberate. Standing back and looking
// at the house is half of what a walkthrough is for, and walking out of
// the front door and turning round to do it is a chore - especially by
// thumb. The upstairs rooms are reachable on foot up the stairs, but
// only once you know where the stairs are.

// Which way the house faces is the building's own to say. Taking the
// front as south stood a visitor in the garden of a house that faces
// north and told them it was the road.
import { frontBearing, standOffset } from '../../../engine/viewpoints.js';

const facing = (building) => { const front = frontBearing(building); return { front, garden: (front + 180) % 360, west: 270, east: 90 }; };
const rad = (deg) => (deg * Math.PI) / 180;

/** The list, grouped: Outside, then each storey. */
export function destinations(building) {
  const b = building ?? {};
  const out = [
    { id: 'outside:front', name: 'The front, from the road', group: 'Outside' },
    { id: 'outside:garden', name: 'The back, from the garden', group: 'Outside' },
    { id: 'outside:west', name: 'The west side', group: 'Outside' },
    { id: 'outside:east', name: 'The east side', group: 'Outside' },
  ];
  for (const level of b.levels ?? []) {
    for (const room of (b.rooms ?? []).filter((r) => r.level === level.id && r.rect)) {
      out.push({ id: `room:${room.id}`, name: room.name, group: level.name });
    }
  }
  return out;
}

/**
 * Where a named place puts you, or null if it is not a place.
 *
 * Returns plan metres, the level whose walls you collide against, the
 * floor you stand on and which way you face.
 */
export function resolvePlace(building, id) {
  const b = building ?? {};
  const ground = (b.levels ?? [])[0] ?? { id: null, elevation: 0 };
  const key = String(id ?? '');

  if (key.startsWith('outside:')) {
    const bearing = facing(b)[key.slice(8)];
    if (bearing === undefined) return null;
    const w = b.envelope?.widthM ?? 8;
    const d = b.envelope?.depthM ?? 8;
    // Stand back far enough that the whole house fits a phone held
    // upright: its horizontal angle is much narrower than its vertical
    // one, so the width decides this.
    const back = Math.max(w, d) * 1.55;
    const off = standOffset(bearing);
    return {
      x: w / 2 + off.x * (w / 2 + back),
      y: d / 2 + off.y * (d / 2 + back),
      yaw: rad((bearing + 180) % 360),
      level: ground.id,
      elevation: ground.elevation,
      // From the pavement the interesting part of a two-storey house
      // with a 7.7m ridge is above the horizon.
      pitch: 0.12,
    };
  }

  const roomId = key.startsWith('room:') ? key.slice(5) : key;
  const room = (b.rooms ?? []).find((r) => r.id === roomId && r.rect);
  if (!room) return null;
  const level = (b.levels ?? []).find((l) => l.id === room.level) ?? ground;
  return { ...standIn(b, room), level: room.level, elevation: level.elevation, pitch: 0 };
}

/** Where to stand in a room: near one end of its longer way, looking
 *  down it, clear of the furniture, the stairs and an open door. The
 *  middle of a room is where its table is, and facing north from there
 *  could put a nose against a door. */
function standIn(b, room) {
  const [x1, y1, x2, y2] = room.rect;
  const mid = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
  const wide = x2 - x1 >= y2 - y1;
  const reach = Math.max(0, (wide ? x2 - x1 : y2 - y1) / 2 - 0.5);
  const solid = [
    ...(b.furniture ?? []).filter((f) => f.level === room.level).map((f) => f.rect),
    ...(b.stairs ?? []).filter((s) => s.from === room.id).map((s) => s.footprint),
    ...(b.stairs ?? []).filter((s) => s.to === room.id).map((s) => s.upperVoid ?? s.footprint),
  ].filter(Boolean);
  const doors = (b.openings ?? []).filter((o) => o.type === 'door').flatMap((o) => {
    const w = (b.walls ?? []).find((k) => k.id === o.wall && k.level === room.level);
    if (!w) return [];
    const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1;
    return [{ x: w.a[0] + ((w.b[0] - w.a[0]) / len) * o.at, y: w.a[1] + ((w.b[1] - w.a[1]) / len) * o.at }];
  });
  const gap = (p) => Math.min(9,
    ...solid.map((r) => Math.hypot(Math.max(r[0] - p.x, 0, p.x - r[2]), Math.max(r[1] - p.y, 0, p.y - r[3]))),
    ...doors.map((o) => Math.hypot(p.x - o.x, p.y - o.y) - 0.7));
  const spots = [-1, 1].flatMap((end) => [0.75, 0.5, 0.25].flatMap((far) => [0, -0.25, 0.25].map((side) => {
    const along = end * reach * far;
    const across = side * (wide ? y2 - y1 : x2 - x1);
    const p = wide ? { x: mid.x + along, y: mid.y + across } : { x: mid.x + across, y: mid.y + along };
    const look = wide ? (end < 0 ? 90 : 270) : (end < 0 ? 180 : 0);
    return { ...p, yaw: rad(look), far, gap: gap(p) };
  })));
  // A small room may have no such spot: then the clearest place in it,
  // looking at the farther end.
  const tight = () => [0.2, 0.35, 0.5, 0.65, 0.8].flatMap((i) => [0.2, 0.35, 0.5, 0.65, 0.8].map((j) => {
    const p = { x: x1 + (x2 - x1) * i, y: y1 + (y2 - y1) * j };
    return { ...p, yaw: rad(wide ? (p.x < mid.x ? 90 : 270) : (p.y < mid.y ? 180 : 0)), gap: gap(p) };
  })).sort((a, c) => c.gap - a.gap)[0];
  const best = spots.filter((p) => p.gap >= 0.35).sort((a, c) => c.far - a.far || c.gap - a.gap)[0] ?? tight();
  return { x: best.x, y: best.y, yaw: best.yaw };
}

/**
 * Where the walkthrough starts: just inside the front door, facing in.
 *
 * Falls back to the middle of the first room on the lowest floor, so a
 * building with no door named "front" still opens somewhere sensible
 * rather than at the origin.
 */
export function spawnPlace(building) {
  const b = building ?? {};
  const level = (b.levels ?? [])[0] ?? { id: null, elevation: 0 };
  const front = (b.openings ?? []).find((o) => /front/.test(o.id) && o.type === 'door');
  const wall = front && (b.walls ?? []).find((w) => w.id === front.wall);
  if (wall) {
    const len = Math.hypot(wall.b[0] - wall.a[0], wall.b[1] - wall.a[1]) || 1;
    const ux = (wall.b[0] - wall.a[0]) / len;
    const uy = (wall.b[1] - wall.a[1]) / len;
    const out = standOffset(frontBearing(b));
    return {
      // A metre in from the threshold, looking the way you came in.
      x: wall.a[0] + ux * front.at - out.x,
      y: wall.a[1] + uy * front.at - out.y,
      level: level.id,
      elevation: level.elevation,
      yaw: rad((frontBearing(b) + 180) % 360),
      pitch: 0,
    };
  }
  const room = (b.rooms ?? []).find((r) => r.level === level.id && r.rect);
  const rect = room?.rect ?? [0, 0, 4, 4];
  return {
    x: (rect[0] + rect[2]) / 2,
    y: (rect[1] + rect[3]) / 2,
    level: level.id,
    elevation: level.elevation,
    yaw: 0,
    pitch: 0,
  };
}
