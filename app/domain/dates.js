// dates.js - the diary, the days worth keeping, and the days that are free.
import { addDays, daysBetween, dateKey, fromKey, dowOf, atClock, BANK_HOLIDAYS, HOUR } from '../kernel/time.js';

const nextOf = (month, day, today) => { const y = +today.slice(0, 4); const k = (yr) => `${yr}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`; return k(y) >= today ? k(y) : k(y + 1); };

/** Birthdays and yearly days, each with its two earlier dates that
 *  matter: when to have bought, and when to have posted. */
export function occasions({ people, occasions: list = [], today }) {
  const out = [];
  for (const p of people) if (p.birthday && p.status !== 'closed') { const [y, m, d] = p.birthday.split('-').map(Number); const on = nextOf(m, d, today); out.push({ key: `birthday-${p.id}-${on.slice(0, 4)}`, title: `${p.name}'s birthday`, person: p, on, kind: 'birthday', turning: y > 1900 ? +on.slice(0, 4) - y : null, present: p.presents !== false, card: true }); }
  for (const o of list) if (o.status !== 'closed') { const on = nextOf(o.month, o.day, today); out.push({ key: `${o.id}-${on.slice(0, 4)}`, title: o.title, on, kind: o.kind, person: null, present: !!o.presents, card: !!o.cards }); }
  return out.map((o) => ({ ...o, days: daysBetween(today, o.on), buyBy: addDays(o.on, -(o.kind === 'christmas' ? 14 : 8)), postBy: addDays(o.on, o.kind === 'christmas' ? -7 : -3) })).sort((a, b) => a.days - b.days);
}

/** Everything on one day, in time order. */
export function onDay(events, key) { return events.filter((e) => e.status !== 'cancelled' && dateKey(e.starts_at) <= key && dateKey(e.ends_at ?? e.starts_at) >= key).sort((a, b) => a.starts_at - b.starts_at); }
export const nextEvent = (events, t) => events.filter((e) => e.status !== 'cancelled' && (e.ends_at ?? e.starts_at) > t).sort((a, b) => a.starts_at - b.starts_at)[0] ?? null;

/** How much of a day is spoken for, in hours between eight and eight. */
export function busyHours(events, key) {
  const start = atClock(key, 480); const end = start + 12 * HOUR; let h = 0;
  for (const e of onDay(events, key)) h += e.all_day ? (e.blocks === false ? 0 : 12) : Math.max(0, Math.min(end, e.ends_at ?? e.starts_at + HOUR) - Math.max(start, e.starts_at)) / HOUR;
  return Math.min(12, h);
}
export const isWeekend = (key) => [0, 6].includes(dowOf(key));
export { BANK_HOLIDAYS };
export const isFree = (key) => isWeekend(key) || BANK_HOLIDAYS.has(key);

/**
 * Days worth giving to a big job: not at work, little in the diary, and
 * for outside work, dry. Runs of free days score higher, because half of
 * a big job is getting everything out and putting it back.
 */
export function goodDays({ events, today, days = 90, hours = 6, outside = false, weather = null }) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const key = addDays(today, i); if (!isFree(key)) continue;
    const free = 12 - busyHours(events, key); if (free < hours) continue;
    const w = weather && i < 10 ? weather(fromKey(key)) : null; if (outside && w && w.dryHours < Math.min(hours, 5)) continue;
    out.push({ key, free, weather: w, run: 1 });
  }
  for (const d of out) { let r = 1; while (out.some((x) => x.key === addDays(d.key, r))) r++; d.run = r; }
  return out;
}

/**
 * Clear days against the jobs that would fill them. Each day takes jobs
 * in order until about three quarters of its free hours are spoken for;
 * a job longer than one day takes a run of days if there is one.
 */
export function fillDays(days, jobs, { most = 4 } = {}) {
  const left = jobs.filter((j) => (j.duration_max_minutes ?? j.duration_min_minutes) != null); const used = new Set(); const out = [];
  for (let d = 0; d < days.length && out.length < most; d++) {
    const day = days[d]; if (used.has(day.key)) continue; let room = day.free * 60 * 0.75; const take = []; let run = 1;
    for (const j of [...left]) {
      const need = j.duration_max_minutes ?? j.duration_min_minutes;
      if (need <= room) { take.push(j); room -= need; left.splice(left.indexOf(j), 1); if (take.length === 3) break; } else if (!take.length && day.run > 1 && need <= day.run * day.free * 60 * 0.75) { take.push(j); run = Math.ceil(need / (day.free * 60 * 0.75)); left.splice(left.indexOf(j), 1); break; }
    }
    if (!take.length) continue; for (let r = 0; r < run; r++) if (days[d + r]) used.add(days[d + r].key); out.push({ ...day, jobs: take, taking: run });
  }
  return out;
}

export const wet = (d) => d.weather && d.weather.dryHours < 5;
/** What would fill the clear days, with outside work kept off a day that
 *  is forecast wet. */
export function fitDays(days, jobs, most = 4) {
  const out = []; let left = jobs; let from = 0;
  while (from < days.length && out.length < most) {
    let to = from + 1; while (to < days.length && !!wet(days[to]) === !!wet(days[from])) to++;
    const got = fillDays(days.slice(from, to), wet(days[from]) ? left.filter((j) => j.setting !== 'outdoor') : left, { most: most - out.length }); const taken = new Set(got.flatMap((x) => x.jobs)); left = left.filter((j) => !taken.has(j)); out.push(...got); from = to;
  }
  return out;
}
/** Work with no day of its own yet: a job already in the diary is not
 *  offered a second one. */
export const notInDiary = (jobs, events, today) => { const inHand = new Set(events.filter((e) => e.status !== 'cancelled' && dateKey(Math.max(e.starts_at, (e.ends_at ?? e.starts_at + HOUR) - 60000)) >= today).map((e) => e.title)); return jobs.filter((j) => !inHand.has(j.title)); };

/** What someone typed, as an event. "Dentist Tuesday 3pm", "Lunch 14 Jan". */
const DOW = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']; const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function readWhen(text, today) {
  let s = ` ${text.toLowerCase()} `; let key = null; let mins = null; const cut = (re) => { s = s.replace(re, ' '); };
  const time = /\s(?:at\s+)?(\d{1,2})(?:[:.](\d{2}))?\s?(am|pm)\s|\s(?:at\s+)?(\d{1,2}):(\d{2})\s|\sat\s+(\d{1,2})\s/.exec(s);
  if (time) { let h = +(time[1] ?? time[4] ?? time[6]); const m = +(time[2] ?? time[5] ?? 0); if (time[3] === 'pm' && h < 12) h += 12; if (time[3] === 'am' && h === 12) h = 0; if (time[6] && h < 8) h += 12; if (h < 24 && m < 60) { mins = h * 60 + m; cut(time[0]); } }
  const date = new RegExp(`\\s(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MON.join('|')})[a-z]*\\s`).exec(s); const dow = new RegExp(`\\s(?:on\\s+|next\\s+)?(${DOW.join('|')}|${DOW.map((d) => d.slice(0, 3)).join('|')})\\s`).exec(s);
  if (/\stoday\s|\stonight\s/.test(s)) { key = today; cut(/\stoday\s|\stonight\s/); } else if (/\stomorrow\s/.test(s)) { key = addDays(today, 1); cut(/\stomorrow\s/); } else if (date) { key = nextOf(MON.indexOf(date[2]) + 1, +date[1], today); cut(date[0]); } else if (dow) { const want = DOW.findIndex((d) => d.startsWith(dow[1].slice(0, 3))); const now = dowOf(today); key = addDays(today, ((want - now + 7) % 7) || 7); cut(dow[0]); }
  if (!key && mins === null) return null;
  const title = text.split(/\s+/).filter((w) => s.includes(` ${w.toLowerCase()} `) || s.includes(w.toLowerCase())).join(' ').replace(/\s+(at|on)$/i, '').trim();
  return { title: title ? title[0].toUpperCase() + title.slice(1) : text, key: key ?? today, minutes: mins };
}
