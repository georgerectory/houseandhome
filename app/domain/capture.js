// capture.js - one box for everything. What it can place, it places and
// says where; what it cannot, it keeps for the next conversation.
import { readLine, readWhen } from './when.js';

const CHORE = /^(clean|hoover|vacuum|mop|dust|wipe|wash|change|empty|descale|bleed|sweep|mow|water|defrost|tidy)\b/i;
const EVERY = /\bevery\s+(day|week|fortnight|month|year|(\d+)\s+(days|weeks|months))\b/i;
const BUY = /^(buy|get|need|order|add|more)\s+/i;
// "Jo's birthday 3 March 1985": the year only if it was said.
const BORN = /^(.+?)(?:'s|s'|\u2019s)?\s+birthday(?:\s+(?:is|on|is on))?[\s,:]+(\d{1,2}(?:st|nd|rd|th)?\s+[a-z]+)(?:\s+(\d{4}))?$/i;
const DAYS = { day: 1, week: 7, fortnight: 14, month: 30, year: 365, days: 1, weeks: 7, months: 30 };

/** { kind, ...fields } from what was typed. Never guesses at money. */
export function read(text, { products = [], today, at = 0 }) {
  const raw = text.trim().replace(/\s+/g, ' '); if (!raw) return null;
  const born = BORN.exec(raw); if (born) { const w = readWhen(born[2], today); if (w && !w.title.replace(born[2], '').trim()) return { kind: 'birthday', name: cap(born[1]), birthday: `${born[3] ?? '1900'}${w.key.slice(4)}`, year: born[3] ? +born[3] : null }; }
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
 *  when every piece is a usual: salt and vinegar crisps are one thing. */
export function several(text, products, sure = false) {
  const part = (l) => l.map((s) => s.trim()).filter(Boolean); const all = (l) => { const got = l.map((s) => thing(s, products)); return l.length > 1 && got.every((x) => x.product) ? got : null; };
  const commas = part(text.split(/[,;\n]|\band\b(?=\s+\d)/i)); if (commas.length > 1) { const got = commas.flatMap((s) => several(s, products) ?? [thing(s, products)]); return sure || got.every((x) => x.product) ? got : null; }
  const ands = all(part(text.split(/\s+(?:and|&)\s+/i))); if (ands) return ands;
  const w = text.toLowerCase().split(/\s+/); const got = []; const names = new Map(products.filter((p) => p.status !== 'closed').map((p) => [p.name.toLowerCase().split(' ').map(one).join(' '), p]));
  for (let i = 0; i < w.length;) { const n = /^\d{1,2}$/.test(w[i]) ? +w[i++] : 1; let j = w.length; while (j > i && !names.has(w.slice(i, j).map(one).join(' '))) j--; if (j <= i) return null; const p = names.get(w.slice(i, j).map(one).join(' ')); got.push({ product: p, label: p.name, quantity: n }); i = j; }
  return got.length > 1 ? got : null;
}
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const sayRead = (r, clock) => (!r ? '' : r.kind === 'basket' ? `Shopping: ${r.quantity > 1 ? `${r.quantity} x ` : ''}${r.label}` : r.kind === 'event' ? `Calendar: ${r.title}, ${clock(r)}` : r.kind === 'chore' ? `Job: ${r.title}` : r.kind === 'birthday' ? `Birthday: ${r.name}, ${clock({ key: r.birthday, minutes: null })}` : 'Keep for Claude');
