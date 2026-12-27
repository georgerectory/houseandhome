// when.js - plain words as something for the diary, and when a row starts
// and ends. The calendar and the one box for everything both read it here.
import { addDays, atClock, dateKey, daysBetween, dowOf, local, HOUR, MIN } from '../kernel/time.js';
import { nextOf } from './dates.js';

const WEEKDAY = '(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?';
const EVERY_DAY = new RegExp(`\\b(?:every|each) (other |second )?(${WEEKDAY})s?\\b`, 'i');
const EVERY_SO = new RegExp(`\\b(?:every|each) (other week|(?:2|two) weeks|day|week|fortnight|month|year)\\b|\\b(daily|weekly|fortnightly|monthly|yearly|annually)\\b|\\b((?:mon|tues|wednes|thurs|fri|satur|sun)day)s\\b`, 'i');
// Whole names or the usual short ones: "6 mars bars" is not a date.
const MONTH = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const minuteOf = (h, m, ap) => { let x = +h; if (ap === 'pm' && x < 12) x += 12; if (ap === 'am' && x === 12) x = 0; return x * 60 + +(m ?? 0); };

/**
 * One line of plain words as something to put in the diary, or null for an
 * empty line: { title, key, minutes, length, days, repeats, until, need }.
 * `need` says it has no day yet. "Dentist Tuesday 3pm", "Lunch Sat 1-3pm",
 * "Away 7 to 14 Aug", "Hedge Sunday 10am for 2 hours", "Pilates every
 * Tuesday 7pm until 30 June".
 */
export function readLine(text, { today, day = null, at = 0 }) {
  let s = text.trim().replace(/\s+/g, ' ').replace(/[\u2013\u2014]/g, '-'); if (!s) return null; let length = null; let days = 1; let last = null; let repeats = null; let until = null;
  s = s.replace(EVERY_DAY, (_, other, dow) => { repeats = other ? 'fortnight' : 'week'; return dow; }).replace(EVERY_SO, (_, a, b, c) => { repeats = a ? (a.toLowerCase() === 'other week' || /^(2|two) weeks$/i.test(a) ? 'fortnight' : a.toLowerCase()) : b ? { daily: 'day', weekly: 'week', fortnightly: 'fortnight', monthly: 'month', yearly: 'year', annually: 'year' }[b.toLowerCase()] : c && 'week'; return c ?? ''; });
  if (repeats) s = s.replace(new RegExp(`\\b(?:until|till) (\\d{1,2})(?:st|nd|rd|th)? (${MONTH})\\b`, 'i'), (_, d, m) => { until = readWhen(`${d} ${m}`, today)?.key ?? null; return ''; });
  s = s.replace(/\bfor (\d+(?:\.5)?|an?|half an) ?(hours?|h|minutes?|mins?|days?|weeks?)\b/i, (_, n, u) => { const v = /half/i.test(n) ? 0.5 : /^an?$/i.test(n) ? 1 : +n; if (/^d/i.test(u)) days = Math.max(1, Math.round(v)); else if (/^w/i.test(u)) days = Math.round(v * 7); else length = v * (/^h/i.test(u) ? 60 : 1); return ''; });
  s = s.replace(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: (${MONTH}))? ?(?:-|to|until) ?(\\d{1,2})(?:st|nd|rd|th)? (${MONTH})\\b`, 'i'), (_, d1, m1, d2, m2) => { last = `${d2} ${m2}`; return `${d1} ${m1 ?? m2}`; });
  s = s.replace(/\b(\d{1,2})(?:[:.](\d{2}))? ?(am|pm)? ?(?:-|to|until) ?(\d{1,2})(?:[:.](\d{2}))? ?(am|pm)\b/i, (_, h1, m1, a1, h2, m2, a2) => { const end = minuteOf(h2, m2, a2.toLowerCase()); let ap = (a1 ?? a2).toLowerCase(); let from = minuteOf(h1, m1, ap); if (!a1 && from > end) { ap = 'am'; from = minuteOf(h1, m1, ap); } if (end > from) length = end - from; return `${h1}${m1 ? `:${m1}` : ''}${ap}`; });
  s = s.replace(/\s+/g, ' ').trim(); const r = readWhen(s, today); const said = r && (r.key !== today || /\b(today|tonight)\b/i.test(s) || new RegExp(`\\b${+today.slice(8)}(st|nd|rd|th)? (${MONTH})`, 'i').test(s));
  const title = (r?.title || s).trim(); const minutes = r?.minutes ?? null; const key = said ? r.key : day ?? (minutes === null ? today : minutes > at ? today : addDays(today, 1));
  if (last && said) { const e = readWhen(last, key); if (e) days = daysBetween(key, e.key) + 1; }
  return { title: title[0].toUpperCase() + title.slice(1), key, minutes: days > 1 ? null : minutes, length: days > 1 ? null : length, days, repeats, until, need: !said && !day && minutes === null && repeats !== 'day' };
}
/** The same words about something that has happened: { key, rest }, the
 *  last such day and what was left when it was taken out. Nothing said is
 *  today, and "Tuesday" is the one just gone. */
export function readPast(text, today) {
  const s = ` ${text.replace(/\s+/g, ' ').trim()} `; const cut = (m, key) => ({ key, rest: s.replace(m, ' ').replace(/\s+/g, ' ').trim(), said: true });
  let m = /\s(?:the )?day before yesterday\s/i.exec(s); if (m) return cut(m[0], addDays(today, -2)); m = /\s(?:today|tonight|just now|this (?:morning|afternoon|evening))\s/i.exec(s); if (m) return cut(m[0], today); m = /\s(?:yesterday(?: (?:morning|afternoon|evening))?|last night)\s/i.exec(s); if (m) return cut(m[0], addDays(today, -1));
  m = /\s(\d{1,2}|a|two|three) (day|week)s? ago\s/i.exec(s); if (m) return cut(m[0], addDays(today, -({ a: 1, two: 2, three: 3 }[m[1].toLowerCase()] ?? +m[1]) * (/^w/i.test(m[2]) ? 7 : 1)));
  m = new RegExp(`\\s(?:on )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (${MONTH})\\s`, 'i').exec(s); const day = m && dayIn(m[0]); if (day) { const y = +today.slice(0, 4); return cut(m[0], [y, y - 1, y - 2, y - 3, y - 4].map((n) => `${n}-${day}`).find((k) => k <= today && (day !== '02-29' || dateKey(atClock(k, 720)) === k)) ?? today); }
  m = new RegExp(`\\s(?:on |last )?(${WEEKDAY})\\s`, 'i').exec(s); if (m) { const want = DOW.findIndex((d) => d.startsWith(m[1].slice(0, 3).toLowerCase())); return cut(m[0], addDays(today, -(((dowOf(today) - want + 7) % 7) || 7))); }
  return { key: today, rest: s.trim(), said: false };
}
/** When a row starts and ends, from what was read. An hour if not said. */
export const timesOf = (r) => { const t = atClock(r.key, r.minutes ?? 0); const again = r.repeats ? { repeats: r.repeats, ...(r.until ? { repeats_until: r.until } : {}) } : {}; return r.minutes === null ? { starts_at: t, ends_at: atClock(addDays(r.key, r.days ?? 1), 0) - MIN, all_day: true, ...again } : { starts_at: t, ends_at: t + (r.length ?? 60) * MIN, all_day: false, ...again }; };
export const endOf = (e) => e.ends_at ?? e.starts_at + HOUR;
/** The days an event covers. One that stops at midnight is not on the next. */
export const span = (e) => { const from = dateKey(e.starts_at); return { from, to: dateKey(Math.max(e.starts_at, endOf(e) - MIN)) }; };

const STEP = { day: 1, week: 7, fortnight: 14 };
/** A month or a year on from a day, and still a day: the 31st is kept on
 *  the 30th where there is no 31st. */
const monthsOn = (key, n) => { const [y, m, d] = key.split('-').map(Number); const at = y * 12 + m - 1 + n; const yy = Math.floor(at / 12); const mm = (at % 12) + 1; return `${yy}-${String(mm).padStart(2, '0')}-${String(Math.min(d, new Date(Date.UTC(yy, mm, 0)).getUTCDate())).padStart(2, '0')}`; };
/** The days a repeat falls on between two days, both counted. */
export function roundOn(e, from, to) {
  const first = dateKey(e.starts_at); const last = e.repeats_until && e.repeats_until < to ? e.repeats_until : to; const skip = new Set(e.skips ?? []); const step = STEP[e.repeats]; const out = [];
  let n = first >= from ? 0 : step ? Math.ceil(daysBetween(first, from) / step) : Math.max(0, Math.floor(daysBetween(first, from) / (e.repeats === 'year' ? 366 : 31)));
  for (let key; (key = step ? addDays(first, n * step) : monthsOn(first, n * (e.repeats === 'year' ? 12 : 1))) <= last; n += 1) if (key >= from && !skip.has(key)) out.push(key);
  return out;
}
/** The diary with every repeat written out, a row for each time it comes
 *  round: { ...the row, id, series, on }. Seven o'clock stays seven
 *  o'clock when the clocks change. Everything else is left as it is. */
export function roundAgain(events, from, to) {
  return events.flatMap((e) => {
    if (!e.repeats) return e; const { minutes } = local(e.starts_at); const s = span(e); const days = daysBetween(s.from, s.to); const long = endOf(e) - e.starts_at;
    return roundOn(e, addDays(from, -days), to).map((on) => { const t = atClock(on, minutes); return { ...e, id: `${e.id}@${on}`, series: e.id, on, first: on === s.from, starts_at: t, ends_at: e.all_day ? atClock(addDays(on, days + 1), 0) - MIN : t + long }; });
  });
}

/** The day of the year in some words, "3 March" as 03-03, or null. The
 *  29th of February is a day, whatever this year has. */
export function dayIn(text) { const m = new RegExp(`(?:^|\\s)(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (${MONTH})(?=\\s|$)`, 'i').exec(text.trim()); if (!m) return null; const mm = MON.indexOf(m[2].slice(0, 3).toLowerCase()) + 1; return +m[1] >= 1 && +m[1] <= new Date(Date.UTC(2024, mm, 0)).getUTCDate() ? `${String(mm).padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; }
/** What someone typed, as an event. "Dentist Tuesday 3pm", "Lunch 14 Jan". */
const DOW = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']; const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function readWhen(text, today) {
  let s = ` ${text.toLowerCase()} `; let key = null; let mins = null; const cut = (re) => { s = s.replace(re, ' '); };
  const time = /\s(?:at\s+)?(\d{1,2})(?:[:.](\d{2}))?\s?(am|pm)\s|\s(?:at\s+)?(\d{1,2}):(\d{2})\s|\sat\s+(\d{1,2})\s/.exec(s);
  if (time) { let h = +(time[1] ?? time[4] ?? time[6]); const m = +(time[2] ?? time[5] ?? 0); if (time[3] === 'pm' && h < 12) h += 12; if (time[3] === 'am' && h === 12) h = 0; if (time[6] && h < 8) h += 12; if (h < 24 && m < 60) { mins = h * 60 + m; cut(time[0]); } }
  const date = new RegExp(`\\s(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH})\\s`).exec(s); const dow = new RegExp(`\\s(?:on\\s+|next\\s+)?(${DOW.join('|')}|${DOW.map((d) => d.slice(0, 3)).join('|')})\\s`).exec(s);
  if (/\stoday\s|\stonight\s/.test(s)) { key = today; cut(/\stoday\s|\stonight\s/); } else if (/\stomorrow\s/.test(s)) { key = addDays(today, 1); cut(/\stomorrow\s/); } else if (date) { key = nextOf(MON.indexOf(date[2].slice(0, 3)) + 1, +date[1], today); cut(date[0]); } else if (dow) { const want = DOW.findIndex((d) => d.startsWith(dow[1].slice(0, 3))); const now = dowOf(today); key = addDays(today, ((want - now + 7) % 7) || 7); cut(dow[0]); }
  if (!key && mins === null) return null;
  const title = text.split(/\s+/).filter((w) => s.includes(` ${w.toLowerCase()} `) || s.includes(w.toLowerCase())).join(' ').replace(/\s+(at|on)$/i, '').trim();
  return { title: title ? title[0].toUpperCase() + title.slice(1) : text, key: key ?? today, minutes: mins };
}
