// read.js - the specification, read for somebody standing in a shop.
// Pure: rows in, values out.
import { nice } from '../../home/plans/plan.js';

export const KINDS = [['plaster', 'Plaster'], ['paint', 'Paint'], ['timber', 'Timber'], ['lighting', 'Lamps'], ['metalwork', 'Metal'], ['tile', 'Tile'], ['stone', 'Stone'], ['glass', 'Glass'], ['textile', 'Cloth'], ['hardware', 'Fittings']];
export const kindName = (k) => KINDS.find(([c]) => c === k)?.[1] ?? nice(k);
export const STATE = { bought: 'Bought', chosen: 'Chosen', shortlisted: 'To sample', idea: 'An idea' };
const FAR = ['bought', 'chosen', 'shortlisted', 'idea']; const settled = (r) => r.status === 'chosen' || r.status === 'bought';

/** The kinds in the order a build and a shop both follow, and inside
 *  each what is settled first. */
export function byKind(rows, only) {
  const open = rows.filter((r) => r.status !== 'retired' && r.status !== 'rejected' && (!only || r.category === only)); const at = (r) => { const n = FAR.indexOf(r.status); return n < 0 ? 9 : n; };
  const keys = [...KINDS.map(([k]) => k), ...new Set(open.map((r) => r.category).filter((c) => !KINDS.some(([k]) => k === c)))];
  return keys.map((k) => ({ key: k, label: kindName(k), items: open.filter((r) => r.category === k).sort((a, b) => at(a) - at(b) || (a.sort_order ?? 0) - (b.sort_order ?? 0)) })).filter((g) => g.items.length);
}
/** The colours settled on, side by side. Before any is, the ones being
 *  thought about. */
export function scheme(rows) { const seen = rows.filter((r) => colour(r) && r.status !== 'rejected' && r.status !== 'retired'); const done = seen.filter(settled); return { settled: done.length > 0, items: (done.length ? done : seen).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)) }; }
/** A colour only if it is one: the value goes into a style. */
export const colour = (r) => (/^#[0-9a-f]{6}$/i.test(r?.hex ?? '') ? r.hex : null);

/** Notes are plain lines. Two of them answer a question of their own:
 *  where it goes, and what it has to sit with. */
export function notes(r) {
  const out = { where: null, rest: [] }; for (const line of String(r.notes ?? '').split('\n').map((l) => l.trim()).filter(Boolean)) { const m = /^goes on:\s*(.+)$/i.exec(line); if (m) out.where = m[1]; else if (!/^must sit with:/i.test(line)) out.rest.push(line); }
  out.where ??= r.room_name ?? null; return out;
}
/** Every other material this one is said to sit with, whichever of the
 *  two says it: by name, anywhere in the words written about it. */
export function sitsWith(r, rows) {
  const says = (a, b) => b.name.length > 3 && [a.spec, a.reject_if, a.notes, a.rationale].filter(Boolean).join('\n').toLowerCase().includes(b.name.toLowerCase());
  return rows.filter((o) => o.id !== r.id && o.status !== 'rejected' && (says(r, o) || says(o, r)));
}
/** 42 for 5 litres, 22 a square metre, 18 a pair. */
export const per = (unit) => (!unit ? '' : /^\d/.test(unit) ? ` for ${unit}` : ` a ${{ 'm²': 'square metre', m2: 'square metre', m: 'metre', kg: 'kilo' }[unit] ?? unit}`);
/** What to read out to somebody behind a counter. */
export const code = (r) => [r.brand, r.colour_name && r.colour_name !== r.name ? r.colour_name : null, r.colour_code].filter(Boolean).join(', ');
export const tally = (rows) => { const n = (s) => rows.filter((r) => s.includes(r.status)).length; const ideas = n(['idea']); return [[n(['chosen', 'bought']), 'chosen'], [n(['shortlisted']), 'to sample'], [ideas, ideas === 1 ? 'idea' : 'ideas']].filter(([k]) => k).map(([k, w]) => `${k} ${w}`).join(', '); };
