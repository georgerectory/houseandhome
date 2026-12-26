// help.js - a year of goals on one scale, and a pasted list read as goals.
import { addDays, daysBetween, dowOf } from '../../kernel/time.js';
import { logsOf, startOf } from '../../domain/goals.js';

export { beginsOn } from '../../domain/goals.js';

const NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthOn = (key, n) => { const m = +key.slice(0, 4) * 12 + +key.slice(5, 7) - 1 + n; return `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-01`; };
/** Twelve months from when the list was begun, sliding once they are full.
 *  One begun on 1 January is January to December, all year. */
export function yearOf(goals, today) {
  const begun = goals.map((g) => g.starts_on).filter(Boolean).sort()[0] ?? today; const oldest = monthOn(today, -11); const first = monthOn(begun, 0); const from = first > oldest ? first : oldest; const to = monthOn(from, 12); const span = daysBetween(from, to);
  const at = (key) => Math.min(1, Math.max(0, daysBetween(from, key) / span)); return { from, to, span, at, now: at(today), months: Array.from({ length: 12 }, (_, i) => { const k = monthOn(from, i); return { name: NAMES[+k.slice(5, 7) - 1], x: at(k) }; }) };
}

/** What to draw for one goal: bars { x, w, v }, or a line of points. */
export function marks(goal, logs, year, today) {
  const mine = logsOf(goal, logs).filter((l) => l.on_date >= year.from && l.on_date <= today && (goal.kind !== 'count' || l.on_date.slice(0, 4) === String(goal.year))); const day = 1 / year.span;
  if (goal.kind === 'weekly') {
    const out = []; const begun = goal.starts_on ?? year.from; let k = addDays(year.from, -((dowOf(year.from) + 6) % 7));
    for (; k <= today; k = addDays(k, 7)) { const end = addDays(k, 6); if (end < begun) continue; const n = mine.filter((l) => l.on_date >= k && l.on_date <= end).length; out.push({ x: year.at(k), w: 5.4 * day, v: Math.min(1, n / (goal.target || 1)), key: k }); } return { bars: out };
  }
  if (goal.kind === 'avoid') {
    // Clear stretches, with a small gap where it did not hold.
    const out = []; let from = goal.starts_on && goal.starts_on > year.from ? goal.starts_on : year.from; if (mine[0] && mine[0].on_date < from) from = mine[0].on_date; for (const l of [...mine, { on_date: addDays(today, 1) }]) { if (l.on_date > from) out.push({ x: year.at(from), w: daysBetween(from, l.on_date) * day - (l.id ? 1.2 * day : 0), v: 0.34, key: from }); from = addDays(l.on_date, 1); } return { bars: out.filter((b) => b.w > 0).map((b) => ({ ...b, held: true })) };
  }
  if (goal.kind === 'measure') { const lo = startOf(goal, logsOf(goal, logs)) ?? 0; const span = (goal.target ?? 1) - lo || 1; const f = (v) => Math.min(1, Math.max(0, (v - lo) / span)); return { line: [...(goal.start_value !== null && goal.start_value !== undefined && goal.starts_on >= year.from && goal.starts_on <= today && !(mine[0]?.on_date <= goal.starts_on) ? [{ x: year.at(goal.starts_on), v: 0 }] : []), ...mine.map((l) => ({ x: year.at(l.on_date), v: f(l.value) }))] }; }
  return { bars: mine.map((l) => ({ x: year.at(l.on_date), w: 3 * day, v: 1, key: l.id })) };
}

const num = (v) => (v ?? 0).toLocaleString('en-GB', { maximumFractionDigits: 1 });
export const amount = (goal, v) => (goal.unit === 'pounds' ? `\u00a3${num(v)}` : `${num(v)}${goal.unit ? ` ${goal.unit}` : ''}`);
/** The state of it in a few plain words. A run is mentioned, a gap is not. */
export function sayGoal(goal, p, logs) {
  if (p.soon) return `From ${+p.soon.slice(8)} ${LONG[+p.soon.slice(5, 7) - 1]}`;
  if (goal.kind === 'measure') { const last = logsOf(goal, logs).at(-1)?.value ?? goal.start_value ?? null; if (last === null) return `Not measured yet, aiming for ${amount(goal, goal.target)}`; return `${amount(goal, last)}, aiming for ${goal.unit === 'pounds' ? amount(goal, goal.target) : num(goal.target)}`; }
  if (goal.kind === 'avoid') return `clear ${p.line.startsWith('1 ') ? 'day' : 'days'}, aiming for ${goal.target || 90}`;
  if (goal.kind === 'weekly') { const r = running(p.weeks); return `${p.line}${r >= 2 ? `. ${r} weeks running` : ''}`; }
  return p.line;
}
/** Full weeks in a row. This week counts once it is full, and never breaks it. */
export function running(weeks) { let n = weeks.at(-1) >= 1 ? 1 : 0; for (let i = weeks.length - 2; i >= 0 && weeks[i] >= 1; i--) n += 1; return n; }

/** Full weeks out of those it has been going, twelve at most. This week
 *  is only counted once it is full: it is not over. */
export function keptOf(goal, weeks, today) { const back = dowOf(today) === 0 ? 6 : dowOf(today) - 1; const going = goal.starts_on ? Math.ceil(Math.max(0, daysBetween(goal.starts_on, today) - back) / 7) : 11; const past = weeks.slice(Math.max(0, 11 - going), 11); const all = weeks.at(-1) >= 1 ? [...past, 1] : past; return { kept: all.filter((w) => w >= 1).length, of: all.length }; }

export const KINDS = [{ id: 'weekly', title: 'Every week' }, { id: 'reach', title: 'To reach' }, { id: 'once', title: 'To do once' }, { id: 'avoid', title: 'To leave behind' }];
export const groupOf = (g) => (['count', 'measure'].includes(g.kind) ? 'reach' : g.kind);
export const finished = (g, p) => ['once', 'count', 'measure'].includes(g.kind) && p.done;

const WORDS = { once: 1, one: 1, twice: 2, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 }; const N = `(\\d+|${Object.keys(WORDS).join('|')})`; const toN = (s) => WORDS[s.toLowerCase()] ?? Number(s);
const WEEKLY = new RegExp(`[,:]?\\s*\\b${N}\\s*(?:x|times|days|nights|sessions)?\\s*(?:a|per|each|every)\\s*week\\b`, 'i'); const MONTHLY = new RegExp(`[,:]?\\s*\\b${N}\\s*(?:x|times)?\\s*(?:a|per|each|every)\\s*month\\b`, 'i');
// A line that says what the list is, and is not itself something to do.
const HEADING = /^(?:(?:my|our|the)\s+)?(?:new year'?s?\s+)?(?:(?:19|20)\d\d\s+)?(?:new year'?s?\s+)?(?:resolutions?|goals|aims|plans?|list|to do|things to do)(?:\s+(?:for\s+)?(?:the\s+)?(?:new year|(?:19|20)\d\d))?\s*:?$|^(?:19|20)\d\d\s*:?$|:$/i;
const DAYS = '(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?s?'; const ON_DAYS = new RegExp(`\\b(?:every|each|on)\\s+(${DAYS}(?:(?:\\s*,\\s*|\\s+and\\s+|\\s*&\\s*)${DAYS})*)\\b`, 'i');
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
/** One line of a pasted list, read as a goal. When unsure, it is a thing to do once. */
export function readGoal(line) {
  const raw = line.replace(/^\s*(?:[-*\u2022\u2013]|\d+[.)]|\[[ xX]?\])\s*/, '').trim().replace(/\s+/g, ' ').replace(/[.;]$/, ''); if (raw.length < 2 || HEADING.test(raw)) return null; const cut = (re) => cap(raw.replace(re, '').replace(/^[\s,:]+|[\s,:]+$/g, '')) || cap(raw); let m;
  if (/^(no|stop|quit|give up|less|fewer|cut (down|out|back)|avoid|never|don'?t)\b/i.test(raw)) { m = /\bfor (\d+) days\b/i.exec(raw); return { kind: 'avoid', title: m ? cut(m[0]) : cap(raw), target: m ? +m[1] : 90 }; }
  if ((m = WEEKLY.exec(raw))) return { kind: 'weekly', title: cut(m[0]), target: Math.min(7, toN(m[1])) };
  if (/\b(every day|daily|each day|a day)\b/i.test(raw)) return { kind: 'weekly', title: cut(/,?\s*\b(every day|daily|each day)\b/i), target: 7 };
  if ((m = ON_DAYS.exec(raw))) return { kind: 'weekly', title: cap(raw), target: new Set(m[1].toLowerCase().match(/mon|tue|wed|thu|fri|sat|sun/g)).size };
  if (/\b(every week|weekly|each week)\b/i.test(raw)) return { kind: 'weekly', title: cut(/,?\s*\b(every week|weekly|each week)\b/i), target: 1 };
  if ((m = MONTHLY.exec(raw))) return { kind: 'count', title: cut(m[0]), target: 12 * toN(m[1]) };
  if (/\b(every month|monthly|each month)\b/i.test(raw)) return { kind: 'count', title: cut(/,?\s*\b(every month|monthly|each month)\b/i), target: 12 };
  if ((m = /\bfrom ([\d.]+)\s*(?:to|down to|up to) ([\d.]+)\s*([a-z]+)?/i.exec(raw))) return { kind: 'measure', title: cut(m[0]), start_value: +m[1], target: +m[2], unit: m[3] ?? null };
  if ((m = /\b(?:weigh|(?:get|go|come) (?:up |down |back )?to|(?:down|up) to|reach) ([\d.]+)\s*([a-z-]+)?/i.exec(raw))) return { kind: 'measure', title: cap(raw), start_value: null, target: +m[1], unit: m[2] ?? null };
  if ((m = /\b(?:save|put away|raise|pay off)\b.*?\u00a3\s?([\d,]+(?:\.\d+)?)(k)?/i.exec(raw))) return { kind: 'measure', title: cap(raw), start_value: 0, target: +m[1].replaceAll(',', '') * (m[2] ? 1000 : 1), unit: 'pounds' };
  if ((m = new RegExp(`\\b${N}\\s+(?!(?:km|k|m|miles?|mins?|minutes?|hours?|kg|stone|lbs?|days?|times|o'?clock|years?)\\b)([a-z][a-z -]*)`, 'i').exec(raw)) && toN(m[1]) > 1) return { kind: 'count', title: cap(raw), target: toN(m[1]), unit: null };
  if (/^more\b/i.test(raw)) return /\b(trips?|weekends?|holidays?|breaks?|days out|visits?)\b/i.test(raw) ? { kind: 'count', title: cap(raw), target: 4, unit: null } : { kind: 'weekly', title: cap(raw), target: 1 };
  return { kind: 'once', title: cap(raw), target: 1 };
}
export const readList = (text) => text.split(/\n+/).map(readGoal).filter(Boolean);
export const sayRead = (g) => ({ weekly: `${g.target} a week`, count: `${g.target} this year`, measure: `reach ${amount(g, g.target)}`, once: 'once', avoid: 'leave behind' }[g.kind]);
