// known.js - everything found out, decided and said, one thing at a time:
// the database's brain (92_brain.sql) with somewhere to be read. Four
// questions: how many of each kind, which of a kind, which hold these
// words, and one thing in full with all it is joined to.
//
// Read only, and never on a shared screen. The example answers the same
// questions from the invented house search and handbook.
import { database, household, mode } from './session.js';
import { whole } from './whole.js';

const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const live = async (fn, args) => must(await (await database()).rpc(fn, { p_household_id: household.value.id, ...args }));
const isLive = () => mode.value === 'live';

export const shelves = async () => (isLive() ? live('brain_shelves') : tally(await example()));
export const shelf = async (type) => (isLive()
  ? must(await whole((await database()).from('brain_entities').select('type, id, ref, title, status').eq('household_id', household.value.id).eq('type', type).order('title').order('id')))
  : (await example()).filter((x) => x.type === type).sort((a, b) => a.title.localeCompare(b.title)));
export const hits = async (words) => (isLive() ? live('brain_hits', { p_query: words, p_limit: 60 }) : seek(await example(), words));
export const one = async (type, id) => (isLive() ? live('brain_open', { p_type: type, p_id: id }) : opened(await example(), type, id));

// --- The example --------------------------------------------------------
const tally = (all) => { const n = {}; for (const x of all) n[x.type] = (n[x.type] ?? 0) + 1; return n; };
const said = (row) => Object.values(row).filter((v) => typeof v === 'string').join(' ');
export function seek(all, words) {
  const w = words.toLowerCase().split(/\s+/).filter(Boolean); if (!w.length) return [];
  return all.map((x) => { const t = x.title.toLowerCase(); const hay = `${t} ${x.ref} ${said(x.row)}`.toLowerCase(); return w.every((k) => hay.includes(k)) ? { ...x, snippet: said(x.row).slice(0, 240), rank: w.filter((k) => t.includes(k)).length } : null; }).filter(Boolean).sort((a, b) => b.rank - a.rank || a.title.localeCompare(b.title)).slice(0, 60);
}
const brief = ({ type, id, ref, title }) => ({ type, id, ref, title });
export function opened(all, type, id) {
  const x = all.find((y) => y.type === type && y.id === id); if (!x) return null; const at = (k) => all.find((y) => y.id === k);
  return { ...brief(x), status: x.status, row: x.row, links: (x.links ?? []).map((l) => ({ kind: l.kind, direction: 'out', ...brief(at(l.to) ?? x) })).concat(all.flatMap((y) => (y.links ?? []).filter((l) => l.to === id).map((l) => ({ kind: l.kind, direction: 'in', ...brief(y) })))), points: (x.points ?? []).map(at).filter(Boolean).map(brief), holds: all.filter((y) => (y.points ?? []).includes(id)).map((y) => ({ ...brief(y), note: said(y.row).slice(0, 160) })) };
}
let made = null;
const example = () => { made ??= Promise.all(['road-ahead', 'demo'].map(async (n) => (await fetch(new URL(`../../data/fixtures/${n}.json`, import.meta.url))).json())).then(([road, house]) => invented(road, house)); return made; };
export function invented(road, house) {
  const out = []; const put = (type, id, ref, title, row, more = {}) => out.push({ type, id: `${type}-${id}`, ref: String(ref), title, status: row.status ?? 'active', row, ...more }); const house1 = new Map(road.register.map((r) => [r.code, `listing-${r.code}`]));
  const links = ({ id: _, links: __, judgements: ___, inputs: ____, outputs: _____, fits: ______, next_step: _______, sources: ________, ...r }) => r;
  for (const r of road.register) put('listing', r.code, r.code, r.name, links(r));
  for (const e of road.evidence) put('evidence', e.code, e.code, e.topic ?? 'Finding', e, { links: house1.has(e.used_in) ? [{ kind: 'evidence_for', to: house1.get(e.used_in) }] : [] });
  for (const s of road.signals) put('signal', s.code, s.code, s.words, { ...s, links: undefined });
  for (const d of road.decisions) put('decision', d.code, d.code, d.title, { ...d, supersedes: undefined, superseded_by: undefined }, { links: [d.supersedes].flat().filter(Boolean).filter((c) => road.decisions.some((y) => y.code === c)).map((c) => ({ kind: 'supersedes', to: `decision-${c}` })) });
  for (const c of road.contradictions) put('contradiction', c.key, c.key, c.topic, c);
  for (const v of road.variables) put('variable', v.key, v.key, v.label, v);
  road.comparables.forEach((c, i) => put('comparable', i, c.listing_code ?? '', c.address, c, { points: house1.has(c.listing_code) ? [house1.get(c.listing_code)] : [] }));
  put('document', 'plan', 'handbook', 'The plan for the house', { kind: 'handbook', status: 'current' });
  for (const s of [...house.document_sections].sort((a, b) => a.sort_order - b.sort_order)) put('document_section', s.id, s.number ?? s.sort_order, s.title, s, { points: ['document-plan'] });
  (house.house_facts ?? []).forEach((f, i) => put('house_fact', i, f.category ?? '', f.fact, f));
  return out;
}
