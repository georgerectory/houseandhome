// period.js - a stretch of time a chart is about: which days it holds,
// what it is called, the one before it and the same one last year.
//
// A period still going on is compared with the same number of days of the
// other one, or every month would look like a triumph on its first day.
import { addDays, daysBetween, dowOf } from '../kernel/time.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const two = (n) => String(n).padStart(2, '0'); const last = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const monthOf = (key, by = 0) => { const n = +key.slice(0, 4) * 12 + +key.slice(5, 7) - 1 + by; return `${Math.floor(n / 12)}-${two((n % 12) + 1)}`; };
export const UNITS = ['week', 'month', 'year'];
/** A name that stays in an address: 2027-01-11, 2027-01 or 2027. */
export const nameOf = (unit, day) => (unit === 'week' ? addDays(day, -((dowOf(day) + 6) % 7)) : unit === 'month' ? day.slice(0, 7) : day.slice(0, 4));
const right = { week: /^\d{4}-\d\d-\d\d$/, month: /^\d{4}-\d\d$/, year: /^\d{4}$/ };

/** The first and last day of a period, and whether today is in it. */
export function period(unit, name, today) {
  const u = UNITS.includes(unit) ? unit : 'month'; let k = right[u].test(name ?? '') ? name : nameOf(u, today); if (u === 'week') k = nameOf('week', k); if (k > nameOf(u, today)) k = nameOf(u, today);
  const from = u === 'week' ? k : u === 'month' ? `${k}-01` : `${k}-01-01`; const to = u === 'week' ? addDays(k, 6) : u === 'month' ? `${k}-${two(last(+k.slice(0, 4), +k.slice(5, 7)))}` : `${k}-12-31`;
  const going = today >= from && today <= to; return { unit: u, name: k, from, to, going, upto: going ? today : to, days: daysBetween(from, to) + 1, sofar: going ? daysBetween(from, today) + 1 : daysBetween(from, to) + 1 };
}
export const beside = (p, by, today) => period(p.unit, p.unit === 'week' ? addDays(p.name, 7 * by) : p.unit === 'month' ? monthOf(`${p.name}-01`, by) : String(+p.name + by), today);
/** The same period a year before. A week is the one 52 weeks back, so
 *  weekdays still face weekdays. */
export const yearBefore = (p, today) => period(p.unit, p.unit === 'week' ? addDays(p.name, -364) : p.unit === 'month' ? monthOf(`${p.name}-01`, -12) : String(+p.name - 1), today);
/** As much of `other` as has passed of `p`, so like meets like. */
export const alike = (other, p) => ({ ...other, upto: p.going ? [addDays(other.from, p.sofar - 1), other.to].sort()[0] : other.to });
/** Every day in it up to today. */
export const daysIn = (p) => Array.from({ length: daysBetween(p.from, p.upto) + 1 }, (_, i) => addDays(p.from, i));

const day = (k, y) => `${+k.slice(8)} ${MONTHS[+k.slice(5, 7) - 1].slice(0, 3)}${y ? ` ${k.slice(0, 4)}` : ''}`;
/** What to call it: "This week", "January", "January 2026", "2026". */
export function called(p, today) {
  const old = (p.unit === 'week' ? p.to : p.name).slice(0, 4) !== today.slice(0, 4);
  if (p.unit === 'year') return p.name; if (p.unit === 'month') return `${MONTHS[+p.name.slice(5, 7) - 1]}${old ? ` ${p.name.slice(0, 4)}` : ''}`;
  return p.going ? 'This week' : `${p.from.slice(5, 7) === p.to.slice(5, 7) ? +p.from.slice(8) : day(p.from)} to ${day(p.to, old)}`;
}
/** The same in a few letters, for between two arrows: Jan 2027. */
export const brief = (p) => (p.unit === 'year' ? p.name : p.unit === 'month' ? `${MONTHS[+p.name.slice(5, 7) - 1].slice(0, 3)} ${p.name.slice(0, 4)}` : `${p.from.slice(5, 7) === p.to.slice(5, 7) ? +p.from.slice(8) : day(p.from)}-${day(p.to)}`);
const LETTER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** The columns of a chart over it: a day each, or in a year a month each.
 *  Those still to come are there, so the axis does not grow. */
export function bins(p, today) {
  if (p.unit === 'year') return MONTHS.map((m, i) => { const q = period('month', `${p.name}-${two(i + 1)}`, `${p.name}-12-31`); return { key: q.name, label: m.slice(0, 3), full: `${m} ${p.name}`, from: q.from, to: q.to, going: today >= q.from && today <= q.to, ahead: q.from > today }; });
  return Array.from({ length: p.days }, (_, i) => { const k = addDays(p.from, i); return { key: k, label: p.unit === 'week' ? LETTER[i] : String(+k.slice(8)), full: `${LETTER[(dowOf(k) + 6) % 7]} ${day(k)}`, from: k, to: k, going: k === today, ahead: k > today }; });
}
/** The last `n` of its kind, oldest first, this one at the end. */
export const lately = (p, n, today) => Array.from({ length: n }, (_, i) => beside(p, i - n + 1, today));
export const within = (key, p) => key >= p.from && key <= (p.upto ?? p.to);
