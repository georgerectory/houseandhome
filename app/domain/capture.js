// capture.js - one box for everything. What it can place, it places and
// says where; what it cannot, it keeps for the next conversation.
import { dayIn, readLine, readPast } from './when.js';
import { guessKind, kindOf } from './spend.js';

const CHORE = /^(clean|hoover|vacuum|mop|dust|wipe|wash|change|empty|descale|bleed|sweep|mow|water|defrost|tidy)\b/i;
const EVERY = /\bevery\s+(day|week|fortnight|month|year|(\d+)\s+(days|weeks|months))\b/i;
const BUY = /^(buy|get|need|order|add|more)\s+/i;
// "Jo's birthday 3 March 1985": the year only if it was said.
const BORN = /^(.+?)(?:'s|s'|\u2019s)?\s+birthday(?:\s+(?:is|on|is on))?[\s,:]+(\d{1,2}(?:st|nd|rd|th)?\s+[a-z]+)(?:\s+(\d{4}))?$/i;
const DAYS = { day: 1, week: 7, fortnight: 14, month: 30, year: 365, days: 1, weeks: 7, months: 30 };

const METERS = [['electricity_night', /\b(?:electric(?:ity)?|leccy)\b.*\bnight\b|\bnight\b.*\belectric(?:ity)?\b/i], ['electricity', /\b(?:electric(?:ity)?|leccy)\b/i], ['gas', /\bgas\b/i], ['water', /\bwater\b/i]];
const METER = { electricity: 'Electricity meter', electricity_night: 'Night rate meter', gas: 'Gas meter', water: 'Water meter' };
const N = '\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?';
// A number is money when it says so, or when a payment's own small word
// comes next. "Spent 20 minutes" and "paid 2 bills" are neither.
const MONEY = new RegExp(`\\u00a3\\s?(${N})(?![\\d.])|(?<![\\w.])(${N})\\s?(?:pounds?|quid|gbp)\\b|(?<![\\w.])(\\d{1,3})\\s?p\\b|(?<![\\w.])(\\d+\\.\\d\\d)(?![\\w.])|(?<![\\w.])(?<!\\b(?:number|no|for the|room|flat|unit)\\.? )(${N})(?=\\s*(?:$|(?:at|on|for|to|in|from|with)\\b))`, 'i');
const num = (s) => Number(s.replaceAll(',', ''));

/** "Spent 12.50 at the bakery" as a row for `spend`, or null. Only what
 *  says it has been paid: money still to go out is nobody's guess here. */
function paid(raw, { today, past }) {
  if (!/^(?:i |we )?(?:just |have |'ve )?(?:spent|paid)\b/i.test(raw) || /\b(?:every|each)\b/i.test(raw)) return null; const { key, rest } = readPast(raw.replace(/^(?:i |we )?(?:just |have |'ve )?(?:spent|paid)\b/i, ''), today); const m = MONEY.exec(rest); if (!m) return null;
  const amount = m[3] ? +m[3] / 100 : num(m[1] ?? m[2] ?? m[4] ?? m[5]); if (!(amount > 0 && amount < 1e6)) return null; const tidy = (s) => s.replace(/^(?:(?:at|on|for|to|in|from|with|the|a|an|some|my|our)\s+)+/i, '').replace(/(?:\s+(?:at|on|for|to|in|from|with|the))+$/i, '').replace(/^[\s,.-]+|[\s,.-]+$/g, '');
  const what = tidy(`${tidy(rest.slice(0, m.index))} ${rest.slice(m.index + m[0].length).trim()}`.trim()); if (!what) return null; const category = guessKind(what, past); return { kind: 'spend', row: { amount: Math.round(amount * 100) / 100, what: cap(what), on_date: key, ...(category ? { category } : {}) } };
}
/** "Gas reading 3107.4" as a row for `readings`, or null. `low` is the
 *  reading before it, when this one is less than that. */
function reading(raw, { today, readings }) {
  if (!/\b(?:meters?|readings?)\b/i.test(raw) || /\b(?:every|each)\b/i.test(raw)) return null; const meter = METERS.find(([, re]) => re.test(raw))?.[0]; if (!meter) return null; const { key, rest } = readPast(raw, today);
  const all = [...rest.matchAll(new RegExp(`(?<![\\w.,:/])(${N})(?=\\s*(?:$|[,.;]?\\s|kwh\\b|m3\\b|m\\u00b3|ft3\\b|ft\\u00b3))(?!\\s*(?:am|pm)\\b)`, 'gi'))]; if (all.length !== 1) return null; const value = num(all[0][1]);
  const last = readings.filter((r) => r.meter === meter && r.status !== 'closed' && r.on_date <= key).sort((a, b) => (a.on_date < b.on_date ? 1 : -1))[0]; const unit = meter.startsWith('electricity') ? 'kwh' : /ft(?:3|\u00b3)/i.test(rest) ? 'ft3' : /\bkwh\b/i.test(rest) ? 'kwh' : /m(?:3|\u00b3)/i.test(rest) ? 'm3' : last?.unit ?? 'm3';
  return { kind: 'readings', row: { meter, value, unit, on_date: key }, low: last && value < last.value ? last.value : null };
}

/** { kind, ...fields } from what was typed. Money only when it says it has
 *  been spent. A payment and a meter reading come as `row`, ready to be
 *  added to the list their `kind` names; `past` is the payments before,
 *  so the same shop is the same sort of thing again. */
export function read(text, { products = [], today, at = 0, past = [], readings = [] }) {
  const raw = text.trim().replace(/\s+/g, ' '); if (!raw) return null;
  const born = BORN.exec(raw); if (born) { const day = dayIn(born[2]); if (day) return { kind: 'birthday', name: cap(born[1]), birthday: `${born[3] ?? '1896'}-${day}`, year: born[3] ? +born[3] : null }; }
  const money = paid(raw, { today, past }) ?? reading(raw, { today, readings }); if (money) return money;
  const every = EVERY.exec(raw); const diary = readLine(raw, { today, at });
  if (diary?.repeats && !diary.need && (diary.minutes !== null || (!CHORE.test(raw) && !every))) return { kind: 'event', ...diary };
  if (diary?.repeats && CHORE.test(raw) && !every) return { kind: 'chore', title: diary.title, every_days: { day: 1, week: 7, fortnight: 14, month: 30, year: 365 }[diary.repeats] };
  if (every) { const n = every[2] ? +every[2] * DAYS[every[3].toLowerCase()] : DAYS[every[1].toLowerCase()]; return { kind: 'chore', title: cap(raw.replace(EVERY, '').trim()), every_days: n }; }
  const buying = BUY.test(raw); const body = raw.replace(BUY, '').replace(/^(some|a|an|the)\s+/i, '');
  const list = several(body, products, buying); if (list) return { kind: 'basket', product: null, label: list.map((x) => x.label).join(', '), quantity: 1, items: list };
  const { product: hit, label, quantity } = thing(body, products);
  if (hit && (buying || body.split(' ').length <= 4)) return { kind: 'basket', product: hit, label, quantity };
  if (diary && !diary.need) return { kind: 'event', ...diary };
  if (buying) return { kind: 'basket', product: null, label, quantity };
  if (CHORE.test(raw)) return { kind: 'chore', title: cap(raw), every_days: null };
  return { kind: 'inbox', text: raw };
}
const one = (w) => w.replace(/(?<=o|x|sh|ch|ss)es$|(?<!s)s$/, '');
/** A usual by its name, one or many of it, by its last word ("rolls" for
 *  toilet rolls), or by how it begins ("semi-skimmed"). Never by being
 *  part of something longer: milk chocolate is not milk. */
export function known(name, products) {
  const same = (a, b) => a.split(' ').map(one).join(' ') === b.split(' ').map(one).join(' '); const said = products.filter((p) => p.status !== 'closed').map((p) => ({ p, a: p.name.toLowerCase() }));
  return (said.find((x) => x.a === name) ?? said.find((x) => same(x.a, name)) ?? said.find((x) => one(x.a.split(/[ ,]+/).at(-1)) === one(name)) ?? said.find((x) => x.a.startsWith(`${name} `) || x.a.startsWith(`${name},`)))?.p ?? null;
}
/** "2 bread" as one line of the list. */
export function thing(text, products) { const q = /^(\d{1,2})\s*x?\s+(.+)$/i.exec(text.trim()); const name = q ? q[2] : text.trim(); const p = known(name.toLowerCase(), products); return { product: p, label: p?.name ?? cap(name), quantity: q ? +q[1] : 1 }; }
/** More than one thing in a breath, or null. Commas always part them when
 *  it is known to be shopping. "And", or nothing at all, parts them only
 *  when every piece is a usual: salt and vinegar crisps are one thing.
 *  One of something, in front of a word, describes it: oat milk is not
 *  oats and milk. */
export function several(text, products, sure = false) {
  const part = (l) => l.map((s) => s.trim()).filter(Boolean); const all = (l) => { const got = l.map((s) => thing(s, products)); return l.length > 1 && got.every((x) => x.product) ? got : null; };
  const commas = part(text.split(/[,;\n]|\band\b(?=\s+\d)/i)); if (commas.length > 1) { const got = commas.flatMap((s) => several(s, products) ?? [thing(s, products)]); return sure || got.every((x) => x.product) ? got : null; }
  const ands = all(part(text.split(/\s+(?:and|&)\s+/i))); if (ands) return ands;
  const w = text.toLowerCase().split(/\s+/); const got = []; const names = new Map(products.filter((p) => p.status !== 'closed').map((p) => [p.name.toLowerCase().split(' ').map(one).join(' '), p]));
  for (let i = 0; i < w.length;) { const n = /^\d{1,2}$/.test(w[i]) ? +w[i++] : 1; let j = w.length; while (j > i && !names.has(w.slice(i, j).map(one).join(' '))) j--; if (j <= i) return null; const p = names.get(w.slice(i, j).map(one).join(' ')); const end = p.name.toLowerCase().split(' ').at(-1); if (j < w.length && w[j - 1] !== end && w[j - 1] === one(end)) return null; got.push({ product: p, label: p.name, quantity: n }); i = j; }
  return got.length > 1 ? got : null;
}
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const pounds = (v) => `\u00a3${v.toLocaleString('en-GB', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
/** What it will be put down as. `clock` says { key, minutes } as words. */
export const sayRead = (r, clock) => (!r ? '' : r.kind === 'spend' ? `Spent: ${pounds(r.row.amount)}, ${r.row.what}, ${clock({ key: r.row.on_date, minutes: null })}${r.row.category ? `. ${kindOf(r.row.category).name}` : ''}` : r.kind === 'readings' ? `${METER[r.row.meter]}: ${r.row.value.toLocaleString('en-GB', { maximumFractionDigits: 3 })}, ${clock({ key: r.row.on_date, minutes: null })}${r.low === null ? '' : `. Less than last time, ${r.low.toLocaleString('en-GB')}`}` : r.kind === 'basket' ? `Shopping: ${r.quantity > 1 ? `${r.quantity} x ` : ''}${r.label}` : r.kind === 'event' ? `Calendar: ${r.title}, ${clock(r)}` : r.kind === 'chore' ? `Job: ${r.title}` : r.kind === 'birthday' ? `Birthday: ${r.name}, ${clock({ key: r.birthday, minutes: null })}` : 'Keep for Claude');
