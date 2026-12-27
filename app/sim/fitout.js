// fitout.js - fit a drawn house out with everything a finished home has.
//
// Works from the drawing alone, so it gives any house a plausible set of
// devices in sensible places: a radiator goes under a window, a doorbell
// beside the front door, a tap where the sink is drawn. When a real
// house is owned, real devices replace these one at a time.
//
// status: 'in_use' is fitted; 'planned' is not, and shows greyed out.

import { mainRect, centre, purpose, openingsOf, frontDoor, openingAt, sides, inRect } from '../kernel/places.js';
import { KINDS } from '../kernel/capabilities.js';

const MAINS = new Set(['purifier', 'fan', 'speaker', 'tv', 'computer', 'coffee', 'washer', 'dishwasher', 'fridge', 'oven', 'vacuum', 'aircon', 'boiler', 'charger', 'solar', 'home_battery', 'sprinkler', 'gate', 'garage', 'camera', 'doorbell', 'nas', 'hub', 'access_point', 'router']);

export function fitOut(building) {
  const devices = [];
  const level = (id) => building.levels.find((l) => l.id === id);
  const used = new Map();
  const add = (kind, room, name, x, y, h, extra = {}) => {
    const base = `${kind}-${room?.id ?? 'outside'}`; const n = (used.get(base) ?? 0) + 1; used.set(base, n);
    const lv = extra.level ?? room?.level ?? building.levels[0].id;
    const d = {
      id: n > 1 ? `${base}-${n}` : base, kind, name, room: room?.id ?? null, level: lv,
      x: round(x), y: round(y), h: round((level(lv)?.elevation ?? 0) + h), status: 'in_use', source: 'simulated',
      wifi: MAINS.has(kind), ...extra,
    };
    devices.push(d); return d;
  };
  const things = (room, kinds) => (building.furniture ?? []).filter((f) => f.room === room.id && kinds.includes(f.kind)).map((f) => ({ ...f, x: (f.rect[0] + f.rect[2]) / 2, y: (f.rect[1] + f.rect[3]) / 2 }));
  const inward = (o, room, by) => { const [cx, cy] = centre(room); const s = Math.sign((cx - o.x) * o.normal[0] + (cy - o.y) * o.normal[1]) || 1; return [o.x + o.normal[0] * s * by, o.y + o.normal[1] * s * by]; };

  const byPurpose = (p) => building.rooms.filter((r) => purpose(r) === p);
  const bedrooms = byPurpose('bedroom').sort((a, b) => (b.areaM2 ?? 0) - (a.areaM2 ?? 0));
  const main = building.rooms.find((r) => /master/i.test(r.name)) ?? bedrooms[0];
  const kitchen = byPurpose('kitchen')[0]; const living = byPurpose('living')[0]; const utility = byPurpose('utility')[0] ?? kitchen;
  const hall = building.rooms.find((r) => purpose(r) === 'hall' && r.level === building.levels[0].id);
  const landing = building.rooms.find((r) => purpose(r) === 'hall' && r !== hall);
  const offices = byPurpose('office'); const study = offices[0] ?? living;

  for (const room of building.rooms) {
    const what = purpose(room); const [cx, cy] = centre(room); const [x1, y1, x2, y2] = mainRect(room);
    const ceiling = level(room.level).ceilingHeight; const short = room.name.replace(/ \/.*$/, '');
    if (x2 - x1 > 4.6 && what === 'kitchen') { add('ceiling_light', room, `${short} light, west`, x1 + (x2 - x1) * 0.28, cy, ceiling - 0.25); add('ceiling_light', room, `${short} light, east`, x1 + (x2 - x1) * 0.76, cy, ceiling - 0.25); } else add('ceiling_light', room, `${short} light`, cx, cy, ceiling - (what === 'bathroom' || what === 'ensuite' || what === 'wc' ? 0.05 : 0.25));

    const windows = openingsOf(building, room, 'window');
    if (['living', 'kitchen', 'bedroom', 'office', 'dining', 'hall', 'utility'].includes(what)) {
      const w = windows[0]; const [rx, ry] = w ? inward(w, room, 0.24) : [x1 + 0.12, cy];
      add('radiator', room, `${short} radiator`, rx, ry, 0.42);
    } else if (what !== 'store') add('towel_rail', room, `${short} towel rail`, x2 - 0.1, cy, 0.9);
    if (['bedroom', 'living', 'office'].includes(what)) windows.forEach((w, i) => { const [bx, by] = inward(w, room, 0.13); add('blind', room, `${short} blind${windows.length > 1 ? ` ${i + 1}` : ''}`, bx, by, 1.9, { width: w.width }); });
    add('motion', room, `${short} sensor`, x1 + 0.14, y1 + 0.14, ceiling - 0.12);

    for (const s of things(room, ['sink', 'basin'])) add('tap', room, `${short} tap`, s.x, s.y, 1.02);
    for (const s of things(room, ['shower'])) add('shower', room, `${short} shower`, s.x, s.y, 2.05);
    if (what === 'bathroom' && !things(room, ['shower']).length) for (const b of things(room, ['bath'])) add('shower', room, `${short} shower`, b.rect[0] + 0.2, b.y, 2.0);
    if (['bathroom', 'ensuite', 'kitchen'].includes(what)) add('extractor', room, `${short} extractor`, x2 - 0.35, y1 + 0.35, ceiling - 0.06);
    if (['bedroom', 'living', 'office'].includes(what)) {
      const by = things(room, ['bed', 'sofa', 'desk'])[0];
      if (by) add('lamp', room, `${short} lamp`, Math.min(x2 - 0.2, by.rect[2] + 0.22), Math.max(y1 + 0.2, by.rect[1] + 0.2), what === 'living' ? 1.45 : 0.95);
    }
    const desks = things(room, ['desk']).slice(0, 2); desks.forEach((d, i) => add('computer', room, `${short} computer${desks.length > 1 ? ` ${i + 1}` : ''}`, d.x, d.y, 1.0));
  }

  // --- Rooms with their own kit --------------------------------------
  if (kitchen) {
    const at = (kinds) => things(kitchen, kinds)[0]; const [x1, y1, x2, y2] = mainRect(kitchen); const tops = things(kitchen, ['worktop', 'island']);
    const f = at(['fridge']); if (f) add('fridge', kitchen, 'Fridge-freezer', f.x, f.y, 1.4);
    const o = at(['oven']); if (o) add('oven', kitchen, 'Oven', o.x, o.y, 0.55);
    const h = at(['hob']) ?? o; if (h) add('hob', kitchen, 'Hob', h.x, h.y, 0.96);
    const w = at(['dishwasher']) ?? tops[0]; if (w) add('dishwasher', kitchen, 'Dishwasher', w.x, w.y, 0.45);
    const top = tops.sort((a, b) => (b.rect[2] - b.rect[0]) - (a.rect[2] - a.rect[0]));
    const t = top.find((q) => q.kind === 'worktop') ?? { x: x1 + 0.4, y: y1 + 0.4 };
    add('coffee', kitchen, 'Coffee machine', t.x + 0.2, t.y, 1.08); add('kettle', kitchen, 'Kettle', t.x - 0.2, t.y, 1.02);
    add('strip_light', kitchen, 'Worktop lights', t.x, t.y, 1.45);
    add('speaker', kitchen, 'Kitchen speaker', x2 - 0.25, y1 + 0.3, 1.5);
    const s = at(['sink']); if (s) { add('leak', kitchen, 'Leak sensor, kitchen sink', s.x, s.y, 0.05); add('stopcock', kitchen, 'Main stopcock', s.x + 0.25, s.y, 0.3); }
    add('access_point', kitchen, 'Access point, kitchen', x2 - 0.6, (y1 + y2) / 2, level(kitchen.level).ceilingHeight - 0.05);
    add('smoke', kitchen, 'Heat alarm, kitchen', (x1 + x2) / 2, y2 - 0.5, level(kitchen.level).ceilingHeight - 0.04);
  }
  if (utility) {
    const w = things(utility, ['washer'])[0]; const [x1, y1, , y2] = mainRect(utility);
    if (w) { add('washer', utility, 'Washing machine', w.x, w.y, 0.45); add('leak', utility, 'Leak sensor, washing machine', w.x - 0.3, w.y, 0.05); }
    add('boiler', utility, 'Boiler', x1 + 0.25, (y1 + y2) / 2, 1.6);
  }
  if (living) {
    const unit = things(living, ['shelf'])[0]; const [x1, y1, x2] = mainRect(living); const u = unit ?? { x: (x1 + x2) / 2, y: y1 + 0.3 };
    add('tv', living, 'Television', u.x, u.y, 1.25); add('speaker', living, 'Living room speaker', u.x + 0.85, u.y, 1.0);
    add('purifier', living, 'Air purifier, living room', x2 - 0.4, y1 + 0.5, 0.35);
  }
  if (main) {
    const [x1, y1, x2, y2] = mainRect(main);
    add('fan', main, 'Bedroom fan', x1 + 0.4, y1 + 0.75, 0.9); add('purifier', main, 'Air purifier, bedroom', x2 - 0.35, y2 - 1.2, 0.35);
    add('aircon', main, 'Bedroom air conditioner', (x1 + x2) / 2, y1 + 0.12, 2.05); add('speaker', main, 'Bedroom speaker', x1 + 0.2, y2 - 0.4, 0.75);
  }
  if (offices.length > 1) { const [x1, , x2, y2] = mainRect(offices[1]); add('fan', offices[1], 'Office fan', x2 - 0.5, y2 - 0.4, 0.9); add('aircon', offices[1], 'Office air conditioner', (x1 + x2) / 2, y2 - 0.12, 2.05, { status: 'planned' }); }
  if (study) {
    const d = things(study, ['shelf', 'desk'])[0]; const [x1, y1] = mainRect(study); const p = d ?? { x: x1 + 0.3, y: y1 + 0.3 };
    add('router', study, 'Router', p.x, p.y, 1.55); add('hub', study, 'House hub', p.x + 0.18, p.y + 0.12, 1.1); add('nas', study, 'File store', p.x - 0.18, p.y + 0.12, 1.1);
  }
  if (landing) { const [cx, cy] = centre(landing); add('access_point', landing, 'Access point, landing', cx, cy + 0.6, level(landing.level).ceilingHeight - 0.05); add('smoke', landing, 'Smoke alarm, landing', cx, cy - 0.5, level(landing.level).ceilingHeight - 0.04); }

  // --- The way in, and the outside -----------------------------------
  const door = frontDoor(building);
  if (hall) {
    const [x1, y1, x2, y2] = mainRect(hall);
    add('alarm', hall, 'Alarm panel', x2 - 0.06, y1 + 0.6, 1.4); add('smoke', hall, 'Smoke alarm, hall', (x1 + x2) / 2, (y1 + y2) / 2 - 0.6, level(hall.level).ceilingHeight - 0.04);
    add('vacuum', hall, 'Robot vacuum', x1 + 0.22, y1 + 0.3, 0.05);
  }
  if (door) {
    const p = openingAt(building, door); const out = sides(building, door).find((s) => !s.room); const n = [out.x - p.x, out.y - p.y].map((v) => v / 0.5);
    const lay = (kind, name, along, off, h, extra) => add(kind, null, name, p.x + p.dir[0] * along + n[0] * off, p.y + p.dir[1] * along + n[1] * off, h, { level: p.level, ...extra });
    lay('lock', 'Front door lock', door.width / 2 - 0.08, 0, 1.05); lay('contact', 'Front door', -door.width / 2 + 0.05, 0.05, 1.95);
    lay('doorbell', 'Doorbell', door.width / 2 + 0.22, 0.16, 1.4); lay('outdoor_light', 'Porch light', -door.width / 2 - 0.25, 0.2, 2.1);
    lay('camera', 'Camera, front', -2.6, 0.16, 2.7, { facing: n });
    const meter = [door.width / 2 + 1.1, 0.12];
    lay('elec_meter', 'Electricity meter', meter[0], meter[1], 1.2); lay('gas_meter', 'Gas meter', meter[0] + 0.5, meter[1], 0.6); lay('water_meter', 'Water meter', meter[0] + 0.9, meter[1] + 0.9, 0.05);
    lay('gate', 'Driveway gate', 2.6, 5.2, 0.6, { status: 'planned' }); lay('charger', 'Car charger', 3.4, 0.14, 1.2, { status: 'planned' });
  }
  const others = building.openings.filter((o) => o.type === 'door' && o.id !== door?.id).filter((o) => sides(building, o).some((s) => !s.room));
  others.forEach((o) => {
    const p = openingAt(building, o); const s = sides(building, o); const room = s.find((x) => x.room)?.room; const out = s.find((x) => !x.room); const n = [out.x - p.x, out.y - p.y].map((v) => v / 0.5);
    const name = o.leaf === 'double' ? 'Garden doors' : 'Back door';
    add('contact', room, name, p.x, p.y, 1.95); add('lock', room, `${name} lock`, p.x + p.dir[0] * (o.width / 2 - 0.08), p.y + p.dir[1] * (o.width / 2 - 0.08), 1.05);
    add('outdoor_light', null, `${o.leaf === 'double' ? 'Garden' : 'Side'} light`, p.x + n[0] * 0.18 + p.dir[0] * (o.width / 2 + 0.25), p.y + n[1] * 0.18 + p.dir[1] * (o.width / 2 + 0.25), 2.15, { level: p.level });
    add('camera', null, `Camera, ${o.leaf === 'double' ? 'garden' : 'side'}`, p.x + n[0] * 0.16 - p.dir[0] * (o.width / 2 + 0.7), p.y + n[1] * 0.16 - p.dir[1] * (o.width / 2 + 0.7), 2.7, { level: p.level, facing: n });
  });
  const roof = building.roofs?.[0];
  if (roof) {
    const [x1, y1, x2, y2] = roof.over; const top = building.levels.at(-1);
    add('solar', null, 'Solar panels', (x1 + x2) / 2, y1 + (y2 - y1) * 0.76, (roof.eavesHeight + (roof.ridgeHeight ?? roof.eavesHeight + 2)) / 2 - top.elevation, { status: 'planned', level: top.id });
  }
  if (utility) { const [x1, , , y2] = mainRect(utility); add('home_battery', utility, 'Home battery', x1 + 0.2, y2 - 0.7, 0.6, { status: 'planned' }); }
  if (kitchen) { const [x1, y1] = mainRect(kitchen); add('sprinkler', null, 'Garden watering', x1 + 2, y1 - 3, 0.05, { status: 'planned', level: kitchen.level }); }

  const how = join(devices.map((d) => ({ ...d, battery: KINDS[d.kind].caps.includes('battery') && !['home_battery', 'vacuum'].includes(d.kind) })));
  return how.map((d) => ({ ...d, cable: CABLED.has(d.kind), watts: KINDS[d.kind].watts ?? 0 }));
}

// These stay put and carry the most, so they are on a cable.
const CABLED = new Set(['computer', 'nas', 'hub', 'access_point', 'router']);
// Nothing listens to these: what they use is read at the meter.
const ALONE = new Set(['tap', 'shower', 'hob']);
const THREAD = new Set(['lamp', 'blind', 'lock']);
const REACH = 6;
/** How each thing is joined, and through what: { by, via }. A cable goes
 *  to the router. Wi-Fi goes to the nearest point. The rest speak to the
 *  hub, and pass it on for each other: what is on the mains carries for
 *  what is on a battery near it, and for its own kind further out. */
function join(devices) {
  const one = (kind) => devices.find((d) => d.kind === kind && d.status === 'in_use'); const router = one('router'); const hub = one('hub'); const points = devices.filter((d) => ['router', 'access_point'].includes(d.kind));
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) + (a.level === b.level ? 0 : 3); const walls = (a, b) => far(a, b) + (a.room === b.room ? 0 : 2);
  const least = (list, sum) => list.reduce((best, x) => (best && sum(best) <= sum(x) ? best : x), null);
  const by = (d) => (ALONE.has(d.kind) ? 'none' : CABLED.has(d.kind) ? 'cable' : d.wifi ? 'wifi' : THREAD.has(d.kind) ? 'thread' : 'zigbee');
  const via = new Map(devices.map((d) => [d, { cable: router, wifi: least(points, (p) => far(p, d)) }[by(d)] ?? null]));
  for (const net of ['zigbee', 'thread']) {
    const mine = devices.filter((d) => by(d) === net); const carries = hub ? [hub] : []; const hops = (d) => (d === hub ? 0 : far(d, via.get(d)) + hops(via.get(d)));
    for (const d of mine.filter((x) => !x.battery).sort((a, b) => far(a, hub ?? a) - far(b, hub ?? b))) { const near = carries.filter((c) => far(c, d) <= REACH); via.set(d, least(near.includes(hub) ? [hub] : near.length ? near : carries, (c) => far(c, d) + hops(c))); if (via.get(d) && d.status === 'in_use') carries.push(d); }
    for (const d of mine.filter((x) => x.battery)) via.set(d, least(carries, (c) => walls(c, d)));
  }
  // The gas meter speaks through the electricity meter beside it, as every
  // pair of them does.
  const [gas, electric] = [one('gas_meter'), one('elec_meter')]; if (gas && electric) via.set(gas, electric);
  return devices.map((d) => ({ ...d, wifi: by(d) === 'wifi', ...(by(d) === 'cable' && { cable: true }), joined: d === router || by(d) === 'none' ? { by: d === router ? 'cable' : 'none' } : { by: by(d), via: via.get(d)?.id ?? null } }));
}

const round = (v) => Math.round(v * 1000) / 1000;
export const roomAt = (building, levelId, x, y) => building.rooms.find((r) => r.level === levelId && (r.rects ?? [r.rect]).some((q) => inRect(q, x, y)));
