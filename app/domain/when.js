// when.js - plain words as something for the diary, and when a row starts
// and ends. The calendar and the one box for everything both read it here.
import { addDays, atClock, dateKey, daysBetween, dowOf, HOUR, MIN } from '../kernel/time.js';
import { nextOf } from './dates.js';

// Whole names or the usual short ones: "6 mars bars" is not a date.
const MONTH = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const minuteOf = (h, m, ap) => { let x = +h; if (ap === 'pm' && x < 12) x += 12; if (ap === 'am' && x === 12) x = 0; return x * 60 + +(m ?? 0); };

/**
 * One line of plain words as something to put in the diary, or null for an
 * empty line: { title, key, minutes, length, days, need }. `need` says it
 * has no day yet. "Dentist Tuesday 3pm", "Lunch Sat 1-3pm", "Away 7 to 14
 * Aug", "Hedge Sunday 10am for 2 hours".
 */
export function readLine(text, { today, day = null, at = 0 }) {
  let s = text.trim().replace(/\s+/g, ' ').replace(/[\u2013\u2014]/g, '-'); if (!s) return null; let length = null; let days = 1; let last = null;
  s = s.replace(/\bfor (\d+(?:\.5)?|an?|half an) ?(hours?|h|minutes?|mins?|days?|weeks?)\b/i, (_, n, u) => { const v = /half/i.test(n) ? 0.5 : /^an?$/i.test(n) ? 1 : +n; if (/^d/i.test(u)) days = Math.max(1, Math.round(v)); else if (/^w/i.test(u)) days = Math.round(v * 7); else length = v * (/^h/i.test(u) ? 60 : 1); return ''; });
  s = s.replace(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: (${MONTH}))? ?(?:-|to|until) ?(\\d{1,2})(?:st|nd|rd|th)? (${MONTH})\\b`, 'i'), (_, d1, m1, d2, m2) => { last = `${d2} ${m2}`; return `${d1} ${m1 ?? m2}`; });
  s = s.replace(/\b(\d{1,2})(?:[:.](\d{2}))? ?(am|pm)? ?(?:-|to|until) ?(\d{1,2})(?:[:.](\d{2}))? ?(am|pm)\b/i, (_, h1, m1, a1, h2, m2, a2) => { const end = minuteOf(h2, m2, a2.toLowerCase()); let ap = (a1 ?? a2).toLowerCase(); let from = minuteOf(h1, m1, ap); if (!a1 && from > end) { ap = 'am'; from = minuteOf(h1, m1, ap); } if (end > from) length = end - from; return `${h1}${m1 ? `:${m1}` : ''}${ap}`; });
  s = s.replace(/\s+/g, ' ').trim(); const r = readWhen(s, today); const said = r && (r.key !== today || /\b(today|tonight)\b/i.test(s) || new RegExp(`\\b${+today.slice(8)}(st|nd|rd|th)? (${MONTH})`, 'i').test(s));
  const title = (r?.title || s).trim(); const minutes = r?.minutes ?? null; const key = said ? r.key : day ?? (minutes === null ? today : minutes > at ? today : addDays(today, 1));
  if (last && said) { const e = readWhen(last, key); if (e) days = daysBetween(key, e.key) + 1; }
  return { title: title[0].toUpperCase() + title.slice(1), key, minutes: days > 1 ? null : minutes, length: days > 1 ? null : length, days, need: !said && !day && minutes === null };
}
/** When a row starts and ends, from what was read. An hour if not said. */
export const timesOf = (r) => { const t = atClock(r.key, r.minutes ?? 0); return r.minutes === null ? { starts_at: t, ends_at: atClock(addDays(r.key, r.days ?? 1), 0) - MIN, all_day: true } : { starts_at: t, ends_at: t + (r.length ?? 60) * MIN, all_day: false }; };
export const endOf = (e) => e.ends_at ?? e.starts_at + HOUR;
/** The days an event covers. One that stops at midnight is not on the next. */
export const span = (e) => { const from = dateKey(e.starts_at); return { from, to: dateKey(Math.max(e.starts_at, endOf(e) - MIN)) }; };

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
