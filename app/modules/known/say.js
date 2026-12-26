// say.js - what each kind of thing is called, and a row of the database
// turned into facts with names and words to read. Pure.
import { provenance } from '../../engine/format.js';

/** kind: [many, one, icon] */
export const KINDS = {
  listing: ['Houses looked at', 'A house looked at', 'road'], listing_fact: ['Facts about those houses', 'A fact about a house', 'info'], comparable: ['What nearby houses sold for', 'A sale nearby', 'marketplace'], property: ['Houses taken further', 'A house taken further', 'house'], house_fact: ['Facts about the house', 'A fact about the house', 'drawings'],
  signal: ['What you have said', 'Something you said', 'mail'], criterion: ['What you want in a house', 'Something you want', 'goals'], decision: ['Decisions', 'A decision', 'check'], contradiction: ['Two answers to one question', 'Two answers to one question', 'alert'],
  place: ['Places', 'A place', 'road'], market_stat: ['Prices and sales by place', 'A figure for a place', 'marketplace'], forecast: ['What prices may do', 'A forecast', 'today'], lending_product: ['Mortgages', 'A mortgage', 'money'], variable: ['Figures the sums use', 'A figure the sums use', 'system'],
  document: ['Documents', 'A document', 'handbook'], document_section: ['Pages of documents', 'Part of a document', 'handbook'], evidence: ['Findings', 'A finding', 'search'], source: ['Where it came from', 'A source', 'records'], event: ['Dates', 'A date', 'calendar'], contractor: ['Trades', 'A trade', 'people'],
};
export const GROUPS = [['To read', ['document', 'document_section', 'evidence', 'source']], ['What you want', ['signal', 'criterion', 'decision', 'contradiction']], ['Houses', ['listing', 'listing_fact', 'comparable', 'property', 'house_fact']], ['The market', ['place', 'market_stat', 'forecast', 'lending_product', 'variable']], ['People and dates', ['contractor', 'event']]];
export const many = (t) => KINDS[t]?.[0] ?? words(t); export const oneOf = (t) => KINDS[t]?.[1] ?? words(t); export const iconOf = (t) => KINDS[t]?.[2] ?? 'info';

const words = (k) => { const s = String(k).replace(/[_.]/g, ' ').trim(); return s ? s[0].toUpperCase() + s.slice(1) : ''; };
const NAMED = { claim: 'What it says', figure: 'The figure', used_in: 'Used for', words: 'What was said', implies: 'What it means', open_question: 'Still to ask', decided: 'Decided', rationale: 'Why', alternatives_rejected: 'Turned down', reopen_if: 'Look again if', position_a: 'One answer', source_a: 'Who says so', position_b: 'The other answer', source_b: 'Who says that', what_it_changes: 'What it changes', value_at_stake: 'At stake', resolution: 'How it was settled', as_of: 'As of', url: 'Link', confidence: 'How sure', n: 'Out of', pct: 'Change', ltv_max: 'Lends up to', lti_max: 'Times income', ftb_only: 'First-time buyers only', max_age_at_end: 'Oldest at the end', drive_minutes: 'Minutes away by car', grp: 'Group', label: 'Evidence', evidence: 'Evidence', certainty: 'Certainty', page_from: 'Page', retrieved_on: 'Looked up', published_on: 'Published', checked_on: 'Checked', confirmed_at: 'Confirmed', on_date: 'When', when_text: 'When', said_on: 'Said', decided_on: 'Decided on', source: 'Where from', kit_ref: 'Old reference', house_code: 'Auction house', value: 'Figure', value_num: 'Figure', value_text: 'Answer', links: 'Link', asking_price: 'Asking', guide_price: 'Guide', ok_low: 'Will do, from', ok_high: 'Will do, to', ideal_low: 'Best, from', ideal_high: 'Best, to', ideal_values: 'Best', ok_values: 'Will do', never_values: 'Never', erc_schedule: 'Charge for leaving early', fee: 'Fee', status_reason: 'Why', detail: 'More', epc: 'Energy rating', area: 'Where', floor_area_m2: 'Floor area' };
/** Kept for the machine, or said already at the top of the page. */
const QUIET = /^(id|key|code|ref|title|status|created_at|updated_at|sort_order|source_sha256|page_to|lat|lng|map_lat|map_lon|engine_version|topic_key|is_builtin|is_default|judgements|fits|protocol)$|_id$/;
/** What a person looks for first, and what can wait to the end. */
const FIRST = ['figure', 'value', 'value_num', 'value_text', 'metric', 'segment', 'period', 'price', 'guide_price', 'asking_price', 'rate', 'pct', 'year', 'lender', 'product', 'property_type', 'beds', 'on_date', 'said_on', 'decided_on', 'url', 'links', 'source', 'publisher']; const LAST = ['how', 'label', 'evidence', 'certainty', 'confidence', 'confirmed_at', 'as_of', 'published_on', 'retrieved_on', 'checked_on', 'n', 'weight', 'grp', 'axis', 'scale', 'scope', 'attribute', 'kit_ref', 'house_code'];
const place = (k) => (FIRST.includes(k) ? FIRST.indexOf(k) : LAST.includes(k) ? 200 + LAST.indexOf(k) : 100);
/** Marks for a machine and shouting, neither of which a title needs. */
export const plain = (s) => String(s ?? '').replace(/`([^`]*)`/g, '$1').replace(/\*\*/g, '').replace(/(\w)_(?=\w)/g, '$1 ').replace(/^[a-z]/, (c) => c.toUpperCase());
const quiet = (s) => (/^[A-Z][A-Z ]{3,}$/.test(s) ? s[0] + s.slice(1).toLowerCase() : /^[a-z0-9]+(_[a-z0-9]+)+$/.test(s) ? words(s) : s);
const MONEY = /(^|_)(price|guide|asking|offer|cashback|income|fee|stake|sold|walk_away|budget)(_|$)|^min_income$/; const SHARE = /(^|_)(rate|ltv_max|fee_pct)$/;
const UNIT = { GBP: '\u00a3', '\u00a3': '\u00a3', 'GBP/year': '\u00a3 a year', 'GBP/yr': '\u00a3 a year', 'GBP/m2': '\u00a3 a square metre', 'GBP/month': '\u00a3 a month', gbp: '\u00a3', median_price_m2: '\u00a3 a square metre', rent_monthly: '\u00a3 a month', median_days_on_market: 'days', sales_count: 'sales', m2: 'square metres', deg: 'degrees', acre: 'acres' };
const DAY = /^\d{4}-\d{2}-\d{2}/;

function value(k, v, row) {
  if (v === true) return 'Yes'; if (v === false) return 'No'; if (k === 'confidence') return provenance(v).label;
  if (Array.isArray(v)) return v.map((x) => (x && typeof x === 'object' ? Object.values(x).filter((y) => y !== null && typeof y !== 'object').join(' ') : String(x))).join(', ');
  const n = typeof v === 'number' || /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : null;
  const of = row.metric ?? ''; if (n !== null && k === 'value' && /_change$/.test(of)) return `${n > 0 ? '+' : ''}${n}%`;
  if (n !== null) { if (SHARE.test(k) && Math.abs(n) <= 1) return `${+(n * 100).toFixed(2)}%`; if (k === 'pct') return `${n > 0 ? '+' : ''}${n}%`; if (MONEY.test(k) && !SHARE.test(k)) return `\u00a3${n.toLocaleString('en-GB')}`; if (k === 'year') return String(n); const said = n.toLocaleString('en-GB', { maximumFractionDigits: 4 }); if (!['value', 'value_num'].includes(k)) return said; const unit = UNIT[row.unit ?? of] ?? row.unit ?? ''; return unit.startsWith('\u00a3') || (!row.unit && MONEY.test(of)) ? `\u00a3${said}${unit.slice(1)}` : `${said}${unit ? ` ${unit}` : ''}`; }
  return quiet(String(v));
}
/**
 * One row as short facts and longer words. Nothing with something in it is
 * left out but ids and what the page has said already.
 */
export function facts(row, title) {
  const short = []; const long = []; const put = (k, v, label = NAMED[k] ?? words(k)) => {
    if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return;
    if (!Array.isArray(v) && typeof v === 'object') { for (const [a, b] of Object.entries(v)) put(a, b, NAMED[a] ?? words(a)); return; }
    const said = value(k, v, row); if (!said || said === title) return;
    if (/^https?:\/\/\S+$/i.test(said)) short.push({ k, label, value: said.replace(/^https?:\/\/(www\.)?/, '').replace(/[/?#].*$/, ''), href: said });
    else if (typeof v === 'string' && DAY.test(said)) short.push({ k, label, day: said.slice(0, 10) });
    else if (said.length > 70 || said.includes('\n')) long.push({ k, label, text: said }); else short.push({ k, label, value: said });
  };
  const twice = (k, v) => (k === 'unit' && ('value' in row || 'value_num' in row)) || (k === 'lede' && String(row.body ?? '').includes(v)) || (k === 'page_from' && !(row.page_to > 1));
  for (const [k, v] of Object.entries(row ?? {}).sort((a, b) => place(a[0]) - place(b[0]))) if (!QUIET.test(k) && !twice(k, v)) put(k, v);
  return { short, long };
}

const KIND = { duplicate_of: ['The same as', 'Also written as'], supersedes: ['Replaces', 'Replaced by'], part_of: ['Part of', 'Includes'], blocks: ['Holds up', 'Held up by'], must_precede: ['Must come before', 'Must come after'], relates_to: ['Goes with', 'Goes with'], about: ['About', 'What is said about it'], affects: ['Changes', 'Changed by'], evidence_for: ['Evidence for', 'The evidence'], comparable_for: ['Compared with', 'Compared with'], supports: ['Backs up', 'Backed up by'], contradicts: ['Disagrees with', 'Disagreed with by'], located_in: ['In', 'Found there'], drives: ['Decides', 'Decided by'], realises: ['Puts into effect', 'Put into effect by'] };
export const linkWord = (kind, dir) => KIND[kind]?.[dir === 'out' ? 0 : 1] ?? words(kind);
/** Links under one heading for each way of being joined, each thing once. */
export function joins(links) {
  const by = new Map(); for (const l of links ?? []) { const h = linkWord(l.kind, l.direction); if (!by.has(h)) by.set(h, new Map()); by.get(h).set(l.id, l); }
  return [...by].map(([title, m]) => ({ title, list: [...m.values()] }));
}
/** A code a person might quote, such as L02 or S-10. */
export const quotable = (ref) => (/^[A-Z]{1,3}-?\d{1,4}$/.test(ref ?? '') ? ref : null);
/** Where in the app a thing has a screen of its own. */
export const ownScreen = (x) => (x.type === 'listing' ? { href: `#/road/${x.ref}`, says: 'The sums and what to do next' } : x.type === 'variable' ? { href: '#/road?tab=behind', says: 'How the sums use it' } : null);
