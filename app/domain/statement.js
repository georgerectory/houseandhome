// statement.js - a bank's own file, read into payments.
//
// It is read on the reader's own device. Of each line only the day, the
// amount, who was paid and what sort of thing it was are kept: account
// numbers, sort codes, balances and references are never carried over.
// Every bank lays its file out differently, so columns are found by what
// they are called and by what is in them.
import { addDays, daysBetween } from '../kernel/time.js';
import { sure } from './bills.js';
import { dueDays, guessKind } from './spend.js';

/** A file as rows of cells: quoted cells, commas, semicolons or tabs. */
export function cells(text) {
  const s = text.replace(/^\ufeff/, ''); const first = s.split(/\r?\n/).slice(0, 12).join('\n'); const by = [',', ';', '\t'].map((c) => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0]; const out = []; let row = []; let cell = ''; let quoted = false;
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (quoted) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false; } else cell += c; continue; } if (c === '"' && !cell.trim()) { quoted = true; cell = ''; } else if (c === by) { row.push(cell.trim()); cell = ''; } else if (c === '\n') { row.push(cell.trim()); out.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c; }
  row.push(cell.trim()); out.push(row); return out.filter((r) => r.some(Boolean));
}
const MONTH = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }; const two = (n) => String(n).padStart(2, '0');
/** A day as banks write them, British order: 14/01/2027, 14 Jan 27,
 *  2027-01-14 09:30. Null when it is not one. */
export function dayOf(v) {
  const s = String(v ?? '').trim(); let y; let m; let d; let r; if ((r = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[T ])/.exec(s))) [, y, m, d] = r; else if ((r = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})(?:$|[T, ])/.exec(s))) [, d, m, y] = r; else if ((r = /^(\d{1,2})[ -]([a-z]{3})[a-z]*[ -](\d{2}|\d{4})\b/i.exec(s))) { [, d, m, y] = r; m = MONTH[m.toLowerCase()]; } else return null;
  y = +y < 100 ? 2000 + +y : +y; if (!m || +m < 1 || +m > 12 || +d < 1 || +d > new Date(Date.UTC(y, +m, 0)).getUTCDate()) return null; return `${y}-${two(+m)}-${two(+d)}`;
}
/** An amount: "-12.50", "\u00a31,234.00", "(12.50)", "12.50 CR". */
export function poundsOf(v) { const s = String(v ?? '').replace(/[\u00a3\s,]|GBP/gi, ''); if (!s) return null; const m = /^([(+-]?)(\d*\.?\d+)\)?(CR|DR)?$/i.exec(s); if (!m) return null; const n = +m[2]; return m[1] === '-' || m[1] === '(' || /dr/i.test(m[3] ?? '') ? -n : n; }

const NAMES = {
  id: /^transaction id$|^id$/i, day: /^(transaction |started |posting |booking )?date$/i, out: /paid out|money out|debit( amount)?$|withdrawn|^out$/i, into: /paid in|money in|credit( amount)?$|deposited|^in$/i,
  amount: /^amount|^value$|^amount ?\(?gbp\)?$/i, who: /^name$|counter ?party|merchant|payee/i, what: /description|memo|details|narrative|^reference$/i, type: /type$|subcategory$/i, sort: /category$/i, state: /^state$|^status$/i,
};
/** Which column is which. A file with no headings is told from what its
 *  first row holds. */
function columns(rows) {
  for (let i = 0; i < Math.min(rows.length, 15); i++) { const at = {}; rows[i].forEach((h, n) => { for (const [k, r] of Object.entries(NAMES)) if (at[k] === undefined && r.test(h.trim())) { at[k] = n; break; } }); if (at.day !== undefined && (at.amount !== undefined || at.out !== undefined) && (at.who !== undefined || at.what !== undefined)) return { at, from: i + 1 }; }
  const r = rows[0] ?? []; const day = r.findIndex((c) => dayOf(c)); const amount = r.findIndex((c, i) => i !== day && poundsOf(c) !== null && /\./.test(c)); const what = r.findIndex((c, i) => i !== day && i !== amount && /[a-z]{3}/i.test(c)); return day >= 0 && amount >= 0 && what >= 0 ? { at: { day, amount, what }, from: 0 } : null;
}

const small = new Set(['and', 'of', 'the', 'at', 'on', 'in', 'to', 'for']);
/** Who was paid, as a person would say it: without the bank's own words,
 *  card numbers, days and towns' codes. */
export function payee(raw) {
  let s = String(raw ?? '').replace(/\s+/g, ' ').trim().replace(/^(card payment to|contactless payment( to)?|contactless|visa purchase|debit card payment to|direct debit( payment)?( to)?|standing orders?( to)?|faster payments?( payment)?( to)?|bill payment( to)?|online payment( to)?|payment to|pos|cd|dd|so|bp|vis|\)\)\))[ :*-]+/i, '')
    .replace(/[, ]+on \d{1,2}[ /-]\w{2,9}([ /-]\d{2,4})?.*$/i, '').replace(/\bref(erence)?[: ].*$/i, '').replace(/\b(cd|card) ?\d{4}\b/gi, '').replace(/[*#]\S*\d\S*/g, ' ').replace(/\b(?=\S*\d{4})\S+/g, ' ').replace(/\b\d{1,2}[/-]\d{1,2}([/-]\d{2,4})?\b/g, ' ').replace(/\s+(gb|gbr|uk)$/i, '').replace(/[\s,;:*-]+$/, '').replace(/\s+/g, ' ').trim();
  if (s && s === s.toUpperCase()) s = s.toLowerCase().split(' ').map((w, i) => (i && small.has(w) ? w : w.replace(/^[^a-z]*[a-z]|(?<=[-'&.])[a-z](?=\w{2})/g, (c) => c.toUpperCase()))).join(' '); return s.slice(0, 80);
}
/** Money that only moved between a person's own accounts. */
const MOVED = /\b(savings?|pot|isa|transfer (to|from)|own account|credit card (payment|bill)|card repayment|amex payment|payment received|barclaycard|round.?up)\b/i;
const EARNED = /\b(salary|wages|payroll|interest|dividend|hmrc|pension|student loan)\b/i;
const BANKS = { groceries: 'groceries', 'eating out': 'eating_out', eating_out: 'eating_out', restaurants: 'eating_out', transport: 'transport', travel: 'transport', bills: 'bills', 'bills and services': 'bills', bills_and_services: 'bills', entertainment: 'fun', holidays: 'holidays', shopping: null, 'personal care': 'care', personal_care: 'care', gifts: 'presents', home: 'home', diy: 'home', family: null, pets: 'pets' };
/** A line's own mark, so the same file twice adds nothing twice. It cannot
 *  be turned back into what it was made from. */
export function mark(s) { let a = 0x811c9dc5; let b = 0x1b873593; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul((b ^ c) + i, 0x5bd1e995) >>> 0; b ^= b >>> 13; } return `s-${a.toString(16).padStart(8, '0')}${(b >>> 0).toString(16).padStart(8, '0')}`; }

/**
 * { rows, left, from, to } or { trouble }. rows: [{ on_date, amount,
 * what, category, bill_id, ref, sure, was }], money out as a plus and a
 * refund as a minus. `left` counts what was not carried over and why.
 * `past` is what is already written down; `flip` is for a file that
 * writes money out the other way round.
 */
export function readStatement(text, { past = [], bills = [], today, flip = null } = {}) {
  const all = cells(text); const c = columns(all); if (!c) return { trouble: /^%PDF|^PK/.test(text) ? 'That is a PDF or a spreadsheet file. Ask the bank for CSV.' : 'No dates and amounts could be found in it. Is it the CSV file from the bank?' };
  const { at } = c; const lines = []; let wrong = 0;
  for (const r of all.slice(c.from)) { const on = dayOf(r[at.day]); const state = at.state === undefined ? '' : r[at.state] ?? ''; const out = at.out === undefined ? null : poundsOf(r[at.out]); const into = at.into === undefined ? null : poundsOf(r[at.into]); const one = at.amount === undefined ? null : poundsOf(r[at.amount]); const v = out || into ? (into ? Math.abs(into) : 0) - (out ? Math.abs(out) : 0) : one; if (!on || v === null || on > addDays(today, 1)) { wrong += 1; continue; } if (!v || /declin|revert|cancel|fail/i.test(state)) continue; const raw = (at.who !== undefined && r[at.who]) || (at.what !== undefined && r[at.what]) || ''; lines.push({ on, v, raw, more: `${raw} ${at.what === undefined ? '' : r[at.what] ?? ''} ${at.type === undefined ? '' : r[at.type] ?? ''}`, kind: at.sort === undefined ? null : r[at.sort] ?? null, id: at.id === undefined ? null : r[at.id] || null }); }
  if (!lines.length) return { trouble: 'It has headings, and no payment under them.' };
  // An account writes money out as a minus. A credit card often writes it
  // as a plus: where most lines are a plus, and it is one column, it is.
  const card = flip ?? (at.out === undefined && lines.filter((l) => l.v > 0).length > lines.length * 0.7); if (card) for (const l of lines) l.v = -l.v;
  const seen = new Map(); const have = new Map(past.filter((s) => s.ref).map((s) => [s.ref, s])); const paid = new Set(lines.filter((l) => l.v < 0).map((l) => payee(l.raw).toLowerCase())); const twins = past.filter((s) => s.status !== 'closed' && !s.ref); const used = new Set(); const left = { in: 0, moved: 0, here: 0, wrong }; const rows = [];
  for (const l of lines) {
    const what = payee(l.raw) || 'A payment'; const key = l.id ?? `${l.on}|${l.v.toFixed(2)}|${l.raw}`; const n = (seen.get(key) ?? 0) + 1; seen.set(key, n); const ref = mark(`${key}|${n}`); const again = have.get(ref);
    if (again && again.status !== 'closed') { left.here += 1; continue; } if (MOVED.test(l.more)) { left.moved += 1; continue; } if (l.v > 0 && (EARNED.test(l.more) || !(paid.has(what.toLowerCase()) || past.some((s) => (s.shop ?? s.what ?? '').toLowerCase() === what.toLowerCase())))) { left.in += 1; continue; }
    const amount = Math.round(-l.v * 100) / 100; const twin = twins.find((s) => !used.has(s.id) && Math.abs(s.amount - amount) < 0.005 && Math.abs(daysBetween(s.on_date, l.on)) <= 4); if (twin) { used.add(twin.id); left.here += 1; continue; }
    const bill = amount > 0 ? billFor(bills, what, amount, l.on) : null; const bank = BANKS[(l.kind ?? '').toLowerCase()] ?? null; const guess = bill ? 'bills' : guessKind(what, past) ?? guessKind(l.raw) ?? bank; rows.push({ on_date: l.on, amount, what, category: guess ?? 'other', bill_id: bill?.id ?? null, ref, sure: !!guess, was: again?.id ?? null });
  }
  const days = lines.map((l) => l.on).sort(); return { rows, left, from: days[0], to: days.at(-1), card };
}
const plain = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** The bill a payment settles: paid to the same name, near a day it falls
 *  due when that is known, and near its amount once anybody is sure of it. */
export function billFor(bills, what, amount, on) {
  const w = plain(what); return bills.filter((b) => b.is_active !== false).find((b) => { const names = [b.provider, b.name].filter(Boolean).map(plain); const named = names.some((n) => n && (w.includes(n) || n.includes(w) || n.split(' ')[0].length > 3 && w.split(' ').includes(n.split(' ')[0]))); if (!named) return false; if (b.amount && Math.abs(amount - b.amount) > b.amount * (sure(b) ? 0.3 : 0.6)) return false; const due = dueDays(b, addDays(on, -12), addDays(on, 12)); return !(b.due_day || b.next_due_on) || due.length > 0; }) ?? null;
}
