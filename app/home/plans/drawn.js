// drawn.js - the drawing of the house in view, for a screen that is not
// Drawings: which floor a room is on, and the floors to put on paper.
// Drawings itself reads far more of it, in modules/drawings/load.js.
import { useEffect, useState } from '../../vendor/ui.js';
import { composeBuilding } from '../../engine/building.js';
import { EXAMPLE_HOUSE } from '../example-house.js';

const kept = new Map();
const get = (path) => { if (!kept.has(path)) kept.set(path, fetch(new URL(`../../../data/buildings/${path}`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(`The drawing did not load (${r.status}).`); return r.json(); }).catch((e) => { kept.delete(path); throw e; })); return kept.get(path); };

/** The house as it stands, and as it would be after what is planned:
 *  { key, stages: [{ id, name, status, building }] }, or null while it loads
 *  and for a house nobody has drawn. */
export function useDrawn(property) {
  const key = property?.building_key ?? (property && property.building_key === undefined ? EXAMPLE_HOUSE.key : null); const [s, set] = useState({ key: null, stages: [], error: null });
  useEffect(() => {
    if (!key) return undefined; let on = true;
    (async () => { const [index, house] = await Promise.all([get(`${key}/index.json`), get(`${key}/building.json`)]); const stages = await Promise.all(index.stages.map(async (x) => ({ id: x.id, name: x.name, status: x.status, building: { ...composeBuilding(house, await get(`${key}/${x.file}`), null), name: property.name } }))); if (on) set({ key, stages, error: null }); })().catch((e) => on && set({ key, stages: [], error: e.message }));
    return () => { on = false; };
  }, [key]);
  return { none: !key, error: s.key === key ? s.error : null, stages: s.key === key ? s.stages : null, key };
}
/** Where a room of the household's list is on the drawing. */
export const roomOn = (stages, room) => { const b = stages?.find((s) => s.building.rooms.some((r) => r.roomKey === room)); return b?.building.rooms.find((r) => r.roomKey === room) ?? null; };
/** The engine's drawing with a little more paper round it, so the scale
 *  under it and the arrow beside it are not cut off. */
export const roomy = (svg) => svg.replace(/viewBox="([^"]+)"/, (_, v) => { const [x, y, w, h] = v.split(' ').map(Number); return `viewBox="${[x - 0.2, y - 0.1, w + 0.9, h + 0.5].map((k) => +k.toFixed(3)).join(' ')}"`; }).replace(/(\d)m</g, '$1 m<').replace(/ m2</g, ' m\u00b2<');
