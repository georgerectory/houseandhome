// load.js - the drawings of the house in view, fetched piece by piece.
// What exists, then a version of the structure, then what stands in it.
// The geometry is kept with the code, not in the database: it is checked
// from disk and its history is the repository's.
import { useEffect, useState } from '../../vendor/ui.js';
import * as prefs from '../../data/prefs.js';
import { mode } from '../../data/session.js';
import { EXAMPLE_HOUSE } from '../../home/example-house.js';
import { composeBuilding } from '../../engine/building.js';
import { choose } from './read.js';

const kept = new Map();
const get = (path) => { if (!kept.has(path)) kept.set(path, fetch(new URL(`../../../data/buildings/${path}`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(`The drawing did not load (${r.status}).`); return r.json(); }).catch((e) => { kept.delete(path); throw e; })); return kept.get(path); };

/** Which drawing a house has: its own, none yet, or the example house
 *  when no house has been chosen at all. */
export const keyOf = (property) => (!property || property.building_key === undefined ? EXAMPLE_HOUSE.key : property.building_key);
export const isLive = () => mode.value === 'live';

const slot = (key) => `hh-drawings-${key}`;
export const remembered = (key) => prefs.getJSON(slot(key), { stage: '', variant: '' });
export const remember = (key, stage, variant) => prefs.setJSON(slot(key), { stage, variant: variant ?? '' });

export async function read(key, wantStage, wantVariant, name) {
  const [index, property] = await Promise.all([get(`${key}/index.json`), get(`${key}/building.json`)]); const { stage, variant } = choose(index, wantStage, wantVariant); if (!stage) throw new Error('This drawing has nothing in it yet.');
  const base = index.stages.find((s) => !s.derivedFrom) ?? index.stages[0]; const from = index.stages.find((s) => s.id === stage.derivedFrom) ?? null; const part = (e) => (e ? get(`${key}/${e.file}`) : null); const [now, then, first, inside] = await Promise.all([part(stage), part(from), part(base), part(variant)]);
  // Called by the name the household uses, never by the address on file.
  return { key, index, property, stage, variant, from, base, parts: { now, then, first }, building: { ...composeBuilding(property, now, inside), name } };
}

/** The drawing for these rows: { busy, error, none, key, model }. */
export function useDrawing(d, q) {
  const key = keyOf(d.property); const was = key ? remembered(key) : {}; const stage = q.stage ?? was.stage; const variant = q.with ?? (q.stage && q.stage !== was.stage ? '' : was.variant); const name = d.property?.name ?? 'The example house'; const want = `${key}|${stage}|${variant}|${name}`; const [s, set] = useState({ want: null, model: null, error: null }); const [again, retry] = useState(0);
  useEffect(() => { if (!key) return undefined; let on = true; read(key, stage, variant, name).then((model) => on && set({ want, model, error: null }), (e) => on && set({ want, model: null, error: e.message })); return () => { on = false; }; }, [want, again]);
  return { key, none: !key, model: s.model?.key === key ? s.model : null, error: s.want === want ? s.error : null, retry: () => retry(again + 1) };
}
