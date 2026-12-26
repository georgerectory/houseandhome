// read.js - what a drawing says, in words. Pure: buildings in, rows out.
// Every figure comes from the tested engines; this only names them.
import { stageDiff } from '../../engine/building.js';
import { auditAreas, auditDimensions, auditIntegrity, clearanceReport, elevationSvg } from '../../engine/survey.js';
import { brickTakeoff, restorationTakeoff, roomFaces, ufhTakeoff } from '../../engine/takeoff.js';
import { placeAll, placedOn, roomLabel, spreadInferred } from '../../engine/floorplan.js';
import { nice } from '../../home/plans/plan.js';

/** Which version and which furniture to open on. One that no longer
 *  exists is passed over; an arrangement nobody chose is not shown. */
export function choose(index, wantStage, wantVariant) {
  const stages = index?.stages ?? []; const stage = stages.find((s) => s.id === wantStage) ?? stages.find((s) => s.id === index?.defaultStage) ?? stages[0] ?? null; const all = stage?.variants ?? [];
  return { stage, variant: all.find((v) => v.id === wantVariant) ?? all.find((v) => !v.furnitureCount) ?? all[0] ?? null };
}

// --- What is drawn ------------------------------------------------------
export const LAYERS = [
  { id: 'rooms', name: 'Room names', on: true, in: ['plan'] }, { id: 'sizes', name: 'Room sizes', on: true, in: ['plan'] },
  { id: 'furniture', name: 'Furniture', on: true, in: ['plan', 'solid', 'walk'] }, { id: 'labels', name: 'Furniture names', on: true, in: ['plan'] },
  { id: 'markers', name: 'Equipment and storage', on: true, in: ['plan', 'floor'] }, { id: 'swings', name: 'Door swings', on: true, in: ['plan'] },
  { id: 'dimensions', name: 'Overall sizes', on: true, in: ['plan'] }, { id: 'grid', name: 'Metre grid', on: true, in: ['plan'] },
  { id: 'clearance', name: 'Room to move', on: false, in: ['plan'] }, { id: 'roof', name: 'Roof', on: true, in: ['solid', 'walk'] },
  { id: 'glazing', name: 'Glass', on: true, in: ['solid', 'walk'] }, { id: 'doorLeaves', name: 'Doors', on: true, in: ['solid', 'walk'] },
  { id: 'ceilings', name: 'Ceilings', on: true, in: ['walk'] }, { id: 'plot', name: 'The plot', on: false, in: ['plan', 'solid', 'walk'] },
];
export const LAYERS_ON = Object.fromEntries(LAYERS.map((l) => [l.id, l.on]));
/** The layers that do something here. A house with no plot drawn is not
 *  offered one. One floor of the solid house is `floor`: what stands in
 *  it can be named only once the floors above are off. */
export const layersIn = (view, building) => LAYERS.filter((l) => (l.in.includes(view) || (view === 'floor' && l.in.includes('solid'))) && (l.id !== 'plot' || building?.plot));
export const changed = (state, view, building) => layersIn(view, building).filter((l) => state[l.id] !== l.on).length;

// --- What stands where --------------------------------------------------
/** Everything with a place: pins by floor, and what has none and why.
 *  The number on a pin is its place in this list. */
export function places(d, building) {
  const things = [...(d.assets ?? []).map((a) => ({ ...a, what: 'thing' })), ...(d.storage ?? []).map((s) => ({ ...s, what: 'store', holds: (d.inventory ?? []).filter((v) => v.storage === s.name).map((v) => v.name) }))]; const all = spreadInferred(placeAll(things, building)); const names = names_(d);
  const known = new Set((building.rooms ?? []).map((r) => r.roomKey).filter(Boolean));
  return { on: (level) => placedOn(all, level).map((p, i) => ({ ...p, raw: p, n: i + 1, room: p.room?.name ?? null, sure: p.state === 'placed' })), off: all.filter((p) => p.state === 'unplaced' || p.state === 'foreign').map((p) => ({ thing: p.thing, why: p.state === 'foreign' ? 'Its place is outside this building' : !p.thing.room_key ? 'No room recorded' : known.has(p.thing.room_key) ? 'No place recorded' : `No ${(names[p.thing.room_key] ?? nice(p.thing.room_key)).toLowerCase()} in this version` })) };
}
const KINDS = { av: 'Sound and screens', other: 'Something else' }; const STATES = { working: 'Working', degraded: 'Not working well', broken: 'Broken', retired: 'No longer used', wanted: 'Not bought yet' };
/** Every room, thing and store, for running an eye down. Rooms that
 *  matter most come first; the rest go in the order of the rooms. */
export function register(d, building, where, live = []) {
  const names = names_(d); const order = new Map((d.rooms ?? []).map((r, i) => [r.key, i])); const spend = new Map((d.cost_rollup ?? []).filter((r) => r.dim === 'room').map((r) => [r.key, r])); const floorOf = (key) => building.levels.find((l) => l.id === (building.rooms ?? []).find((r) => r.id === key || r.roomKey === key)?.level) ?? null;
  const at = new Map([...building.levels.flatMap((l) => where.on(l.id)).map((p) => [p.thing.id, { ref: p.fullRef, sure: p.sure, level: p.level }]), ...where.off.map((p) => [p.thing.id, { ref: null, why: / in this version$/.test(p.why) ? 'Not in this version' : p.why }])]); const none = { ref: null, why: 'No place recorded' };
  const inTurn = (a, b) => (order.get(a.room_key) ?? 1e6) - (order.get(b.room_key) ?? 1e6) || a.name.localeCompare(b.name);
  const rooms = (d.rooms ?? []).map((r) => { const c = spend.get(r.key); return { key: r.key, name: r.name, weight: r.room_weight ?? null, jobs: live.filter((j) => j.room_name === r.name).length, cost: c?.cost_base == null ? null : { value: Number(c.cost_base), sure: !Number(c.cost_base_unconfirmed) }, floor: floorOf(r.key) }; }).sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0) || a.name.localeCompare(b.name));
  const things = [...(d.assets ?? [])].sort(inTurn).map((a) => ({ id: a.id, name: a.name, maker: [a.make, a.model].filter(Boolean).join(' '), warranty: a.warranty_expires_on ?? null, kind: KINDS[a.category] ?? nice(a.category), room: names[a.room_key] ?? null, at: at.get(a.id) ?? none, state: STATES[a.status] ?? 'Not known', confidence: a.confidence }));
  const stores = [...(d.storage ?? [])].sort(inTurn).map((s) => ({ id: s.id, name: s.name, label: s.label_code ?? null, kind: nice(s.kind), room: names[s.room_key] ?? null, at: at.get(s.id) ?? none, holds: (d.inventory ?? []).filter((v) => v.storage === s.name).map((v) => v.name), confidence: s.confidence }));
  return { rooms, things, stores, loose: [...things, ...stores].some((x) => x.at.ref && !x.at.sure), squares: [...things, ...stores].find((x) => x.at.sure)?.at.ref ?? [...things, ...stores].find((x) => x.at.ref)?.at.ref ?? null };
}
const names_ = (d) => Object.fromEntries((d.rooms ?? []).map((r) => [r.key, r.name])); export { names_ as roomNames };
/** The rooms on a floor, called what the drawing calls them. Where the
 *  household has another word for one, that is kept beside it: the work
 *  is listed under it. */
const plainly = (w) => String(w ?? '').toLowerCase();
export function roomsHere(building, level, names, jobs = []) {
  const area = auditAreas(building).levels.find((l) => l.level === level); const faces = new Map(roomFaces(building).map((f) => [f.id, f]));
  return (area?.rooms ?? []).map((r) => { const said = roomLabel(building.rooms.find((x) => x.id === r.id), names); return { id: r.id, name: r.name, said: plainly(said) === plainly(r.name) ? null : said, size: r.clearSize ? `${r.clearSize[0].toFixed(2)} x ${r.clearSize[1].toFixed(2)} m` : null, area: r.areaM2, high: faces.get(r.id)?.heightM ?? null, list: said, jobs: jobs.filter((j) => j.room_name === said).length }; });
}

/** The engine's drawing, set for this sheet: air round it for the
 *  measurements, and units written the way they are everywhere else. */
export function sheet(svg) { return svg.replace(/viewBox="([^"]+)"/, (_, v) => { const [x, y, w, h] = v.split(' ').map(Number); return `viewBox="${[x - 0.5, y - 0.4, w + 1.15, h + 0.75].map((k) => +k.toFixed(3)).join(' ')}"`; }).replace(/(\d)m</g, '$1 m<').replace(/ m2</g, ' m\u00b2<'); }
export const floorArea = (building, level) => auditAreas(building).levels.find((l) => l.level === level)?.roomsM2 ?? 0;

// --- What changes from one version to the next --------------------------
/** Lower case inside a sentence, unless it is letters like WC. */
const low = (w) => (w === w.toUpperCase() ? w : w.toLowerCase()); const upper = (w) => w[0].toUpperCase() + w.slice(1); const spaced = (t) => t.replace(/(\d)m\b/g, '$1 m').replace(/(\d)mm\b/g, '$1 mm').replace(/m2\b/g, 'm\u00b2').replace(/m3\b/g, 'm\u00b3');
const m = (v, dp = 1) => `${Number(v).toFixed(dp)} m`; const m2 = (v) => `${Number(v).toFixed(1)} m\u00b2`; const list = (l) => l.join(', ');
/** The difference between two versions, measured and never described. */
export function changes(from, to) {
  const x = from && to ? stageDiff(from, to) : null; if (!x) return []; const rows = [];
  if (x.roomsAdded.length) rows.push(['New rooms', list(x.roomsAdded.map((r) => r.name))]); if (x.roomsRemoved.length) rows.push(['Rooms gone', list(x.roomsRemoved.map((r) => r.name))]); if (x.roomsRenamed.length) rows.push(['Changed use', list(x.roomsRenamed.map((r) => `${r.from} to ${low(r.to)}`))]);
  for (const r of x.roomsResized) rows.push([r.room.name, `${m2(r.wasM2)} to ${m2(r.isM2)}`]);
  if (Math.abs(x.areaAddedM2) >= 0.1) rows.push(['Floor added', m2(x.areaAddedM2)]); if (x.newExternalWallPlanM > 0) rows.push(['Outer wall to build', `${m(x.newExternalWallPlanM)} long, ${m2(x.newExternalWallFaceM2)}`]); if (x.demolitionWallM > 0) rows.push(['Wall to take down', m(x.demolitionWallM)]); if (x.newRoofAreaM2 > 0) rows.push(['Roof to build', m2(x.newRoofAreaM2)]);
  const n = (k) => x.openingsAdded.filter((o) => o.type === k).length; const made = [[n('door'), 'door'], [n('window'), 'window']].filter(([k]) => k).map(([k, w]) => `${k} ${w}${k === 1 ? '' : 's'}`); if (made.length) rows.push(['Openings to make', list(made)]); return rows;
}

// --- How far the drawing can be trusted ---------------------------------
const KIND = { floor_plan: 'Agent\u2019s floor plan', particulars: 'Sales particulars', photograph: 'Photographs', concept: 'Design study', survey: 'Survey', title_plan: 'Title plan' };
/** What a source is, not whose it is. */
export const sourceName = (building, id) => { const s = (building.sources ?? []).find((x) => x.id === id); return s ? KIND[s.kind] ?? nice(s.kind) : nice(id); };
const both = (v, unit) => (Array.isArray(v) ? `${v.map((n) => Number(n).toFixed(2)).join(' x ')} m` : v == null ? 'Not drawn' : `${Number(v).toFixed(2)} ${unit === 'm2' ? 'm\u00b2' : 'm'}`);
/** Every size somebody printed, beside the size drawn. */
export function sizes(building) {
  const room = (of) => building.rooms.find((r) => r.id === of.split('/')[1])?.name; const rank = { check: 0, missing: 1, tolerable: 2, ok: 3 };
  return auditDimensions(building).map((a) => ({ id: `${a.of}|${a.kind}`, what: a.of.startsWith('room:') ? `${room(a.of) ?? 'A room'}${a.kind === 'areaM2' ? ', area' : ''}` : nice(a.label), said: both(a.stated, a.unit), drawn: both(a.modelled, a.unit), out: a.delta ? String(a.deltaLabel).replace(/m2$/, 'm\u00b2') : 'exact', status: a.status, source: sourceName(building, a.source), note: a.note ? spaced(a.note) : null })).sort((a, b) => rank[a.status] - rank[b.status]);
}
/** A door called by the room it opens into, never by its label. */
const byRoom = (building, text) => text.replace(/\b[a-z0-9]-door-([a-z0-9-]+)/g, (_, tail) => { const last = tail.split('-').at(-1); const r = building.rooms.find((x) => x.id === last) ?? building.rooms.find((x) => x.id.startsWith(last)); return r ? `the ${low(r.name)} door` : last === 'frontdoor' ? 'the front door' : `the ${last} door`; });
/** What breaks a rule of building. Narrow doors are one line between
 *  them: the answer to all of them is to measure the wardrobe. */
export function faults(building) {
  const all = auditIntegrity(building); const thin = all.filter((f) => f.id === 'door-narrow'); const clear = (f) => Number(/about ([\d.]+)m clear/.exec(f.message)?.[1]).toFixed(2); const out = all.filter((f) => f.id !== 'door-narrow').map((f) => { const [what, ...rest] = byRoom(building, f.message).split(': '); return { bad: f.severity === 'error', what: upper(spaced(what)), why: spaced(rest.join(': ')) }; });
  if (thin.length) out.push({ bad: false, what: `${thin.length} narrow ${thin.length === 1 ? 'door' : 'doors'}, under 0.75 m clear`, why: list(thin.map((f) => `${upper(byRoom(building, f.message.split(' is ')[0]).replace(/^the | door$/g, ''))} ${clear(f)} m`)) }); return out;
}
export const passing = (building) => building.levels.flatMap((l) => clearanceReport(building, l.id).map((r) => ({ id: `${l.id}/${r.room}`, name: r.name, level: l.name, way: r.routeWidthM, want: r.requiredWidthM, circle: r.widestCircleM, status: r.status, clashes: r.clashes.map((c) => upper(spaced(byRoom(building, c.message)))) }))).sort((a, b) => (a.status === 'ok') - (b.status === 'ok'));
export const floors = (building) => { const a = auditAreas(building); return { rooms: a.roomsM2, gross: a.grossInternalM2, feet: a.grossInternalSqFt, levels: a.levels.map((l) => ({ id: l.level, name: l.name, area: l.roomsM2 })) }; };
/** The four sides, called front and back by which way the house faces. */
export function sides(building) { const back = { north: 'south', south: 'north', east: 'west', west: 'east' }; const f = building.orientation?.frontFaces ?? 'south'; return [[f, 'Front'], [back[f], 'Back'], ...Object.keys(back).filter((x) => x !== f && x !== back[f]).map((x) => [x, `${nice(x)} side`])].map(([id, name]) => ({ id, name, faces: / side$/.test(name) ? null : `facing ${id}` })); }
/** One side as a drawing. A stack beyond the ridge is behind the roof, so
 *  it is drawn before it. */
export function side(building, { id, name, faces }) {
  const svg = elevationSvg(building, id, { title: faces ? `${name}, ${faces}` : name }); const at = { north: -1, south: 1, west: -1, east: 1 }[id]; const along = id === 'north' || id === 'south' ? 1 : 0; const walls = building.walls.filter((w) => w.kind !== 'internal').flatMap((w) => [w.a[along], w.b[along]]); const mid = (Math.min(...walls) + Math.max(...walls)) / 2; const behind = (building.chimneys ?? []).map((c) => (mid - (c.footprint[along] + c.footprint[along + 2]) / 2) * at > 1); let i = 0; const far = []; const rest = svg.replace(/<rect class="el-stack"[^>]*><\/rect>/g, (r) => { if (!behind[i++]) return r; far.push(r); return ''; }); return rest.replace('<polygon class="el-roof', `${far.join('')}<polygon class="el-roof`);
}

/** Without the shouting: letters that stand for something keep theirs. */
const SHORT = new Set(['NFNPA', 'NHL', 'DPC', 'RSJ', 'UFH', 'EPDM', 'MDF', 'PIR', 'OSB', 'LED', 'MVHR', 'EPC', 'RICS', 'TRV', 'PVC']); const calm = (t) => t.replace(/\b[A-Z]{3,}\b/g, (w, i) => (SHORT.has(w) ? w : i === 0 || /[.:]\s$/.test(t.slice(0, i)) ? w[0] + w.slice(1).toLowerCase() : w.toLowerCase()));
/** A note as a person would say it, with no filing references. */
export const plain = (note) => calm(spaced(String(note ?? '').replace(/\s*\((?:ra_evidence )?E\d+[^)]*\)/g, '')).trim());
/** The first thing a note says, and the rest of it for whoever asks. */
export function headline(text) { const cut = /^(.{24,}?)[.:]\s+(?=[A-Z])/s.exec(text); return cut ? { text: cut[1], more: text.slice(cut[0].length) } : { text: text.replace(/[.]$/, ''), more: null }; }
export const unsettled = (building) => ['high', 'medium', 'low'].flatMap((s) => (building.assumptions ?? []).filter((a) => a.severity === s).map((a) => ({ id: a.id, high: s === 'high', ...headline(plain(a.note)) }))).filter((a) => a.text);

// --- How much of everything ---------------------------------------------
/** Rooms the household asked for a warm floor in. Named, not guessed. */
export const WARM_FLOORS = ['kitchen-diner', 'ensuite'];
const UNIT = { m2: 'm\u00b2', m3: 'm\u00b3', each: '', hire: 'to hire', tonne: 'tonnes', port: 'ports', pair: 'pairs' };
/** To the nearest whole one past a hundred and a tenth below: a hundredth
 *  of a tonne off a drawing is a precision nobody has. */
const amount = ({ quantity, unit }) => { const q = Number(quantity); const v = (q >= 100 ? Math.round(q) : Math.round(q * 10) / 10).toLocaleString('en-GB'); const bag = /^(\d+)\s?kg bag/.exec(unit); return bag ? `${v} bags of ${bag[1]} kg` : UNIT[unit] === '' ? v : `${v} ${UNIT[unit] ?? unit}`; };
const said = (l) => ({ key: l.key, label: spaced(l.label), much: amount(l), basis: spaced(l.basis) });
/**
 * The first version is measured for bringing every wall back to brick.
 * A later one is measured for what it adds to the version before it.
 */
export function amounts(model) {
  const { parts, property } = model; const rooms = roomFaces(parts.now); const sum = (k) => rooms.reduce((n, r) => n + r[k], 0); const faces = { wall: sum('wallM2'), ceiling: sum('ceilingM2'), floor: sum('floorM2') };
  if (!parts.then) return { first: true, rooms, faces, groups: [{ title: 'If every wall goes back to brick', lines: restorationTakeoff(parts.now, property, { skipRoomIds: WARM_FLOORS, faceM2: faces.wall }).map(said) }] };
  const diff = stageDiff(parts.then, parts.now); const groups = []; const cavity = property.walls?.construction === 'cavity';
  if (diff.newExternalWallPlanM > 0) for (const c of cavity ? ['cavity', 'solid9'] : ['solid9', 'cavity']) { const same = (c === 'cavity') === cavity; groups.push({ title: `Outer wall, ${c === 'cavity' ? 'brick and block with a cavity' : 'solid brick'}`, sub: same ? 'To match the walls there now' : 'The other way to build it', other: !same, lines: brickTakeoff(diff, property, { construction: c }).map(said) }); }
  const had = new Set(parts.then.rooms.map((r) => r.id)); const warm = WARM_FLOORS.filter((id) => !had.has(id) && parts.now.rooms.some((r) => r.id === id)); const pipe = ufhTakeoff(parts.now, warm).map(said); if (pipe.length) groups.push({ title: 'Heating under the floor', sub: list(parts.now.rooms.filter((r) => warm.includes(r.id)).map((r) => r.name)), lines: pipe }); return { first: false, rooms, faces, groups };
}
export function amountsText(a, title) { const out = [title]; for (const g of a.groups) out.push('', g.title.toUpperCase(), ...g.lines.map((l) => `${l.label}: ${l.much}`)); out.push('', 'ROOM BY ROOM', ...a.rooms.map((r) => `${r.name}: walls ${r.wallM2.toFixed(1)} m\u00b2, ceiling ${r.ceilingM2.toFixed(1)} m\u00b2, floor ${r.floorM2.toFixed(1)} m\u00b2`), '', 'Measured off a drawing. Measure the house before ordering.'); return out.join('\n'); }
