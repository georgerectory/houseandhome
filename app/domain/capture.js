// capture.js - one box for everything. What it can place, it places and
// says where; what it cannot, it keeps for the next conversation.
import { readWhen } from './dates.js';

const CHORE = /^(clean|hoover|vacuum|mop|dust|wipe|wash|change|empty|descale|bleed|sweep|mow|water|defrost|tidy)\b/i;
const EVERY = /\bevery\s+(day|week|fortnight|month|year|(\d+)\s+(days|weeks|months))\b/i;
const BUY = /^(buy|get|need|order|add|more)\s+/i;
const DAYS = { day: 1, week: 7, fortnight: 14, month: 30, year: 365, days: 1, weeks: 7, months: 30 };

/** { kind, ...fields } from what was typed. Never guesses at money. */
export function read(text, { products = [], today }) {
  const raw = text.trim().replace(/\s+/g, ' '); if (!raw) return null;
  const every = EVERY.exec(raw);
  if (every) { const n = every[2] ? +every[2] * DAYS[every[3].toLowerCase()] : DAYS[every[1].toLowerCase()]; return { kind: 'chore', title: cap(raw.replace(EVERY, '').trim()), every_days: n }; }
  const buying = BUY.test(raw); const body = raw.replace(BUY, '').replace(/^(some|a|an|the)\s+/i, '');
  const q = /^(\d{1,2})\s*x?\s+(.+)$/i.exec(body); const name = (q ? q[2] : body).toLowerCase(); const quantity = q ? +q[1] : 1;
  const hit = products.find((p) => p.name.toLowerCase() === name) ?? products.find((p) => { const a = p.name.toLowerCase(); return a.startsWith(name) || name.startsWith(a) || a.split(/[ ,]+/).includes(name.replace(/s$/, '')) || a.split(/[ ,]+/).includes(name); });
  if (hit && (buying || body.split(' ').length <= 4)) return { kind: 'basket', product: hit, label: hit.name, quantity };
  const when = readWhen(raw, today);
  if (when && when.title) return { kind: 'event', ...when };
  if (buying) return { kind: 'basket', product: null, label: cap(q ? q[2] : body), quantity };
  if (CHORE.test(raw)) return { kind: 'chore', title: cap(raw), every_days: null };
  return { kind: 'inbox', text: raw };
}
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const sayRead = (r, clock) => (!r ? '' : r.kind === 'basket' ? `Shopping: ${r.quantity > 1 ? `${r.quantity} x ` : ''}${r.label}` : r.kind === 'event' ? `Calendar: ${r.title}, ${clock(r)}` : r.kind === 'chore' ? `Job: ${r.title}` : 'Keep for Claude');
