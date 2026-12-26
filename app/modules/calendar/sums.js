// sums.js - the days ahead: what is on them, which are clear, and where a
// job would fit. No browser in here.
import { addDays, atClock, clockLabel, dateKey, daysBetween, dowOf, local, HOUR, MIN } from '../../kernel/time.js';
import { busyHours, onDay, wet } from '../../domain/dates.js';
import { endOf, span, timesOf } from '../../domain/when.js';

export { fitDays } from '../../domain/dates.js';
export { readLine, timesOf, endOf, span } from '../../domain/when.js';
const HALF = 0.75;
/** Moved to another time, as long as it was. */
export function moved(e, r) {
  const long = endOf(e) - e.starts_at; const { from, to } = span(e); const days = daysBetween(from, to) + 1;
  if (r.days > 1 || (e.all_day && r.minutes === null)) return timesOf({ ...r, minutes: null, days: r.days > 1 ? r.days : days });
  if (r.minutes === null) { const t = atClock(r.key, local(e.starts_at).minutes); return { starts_at: t, ends_at: t + long, all_day: false }; }
  return timesOf({ ...r, length: r.length ?? (e.all_day ? 60 : long / MIN) });
}

/** Clear days gathered into the runs they come in. */
export function runsOf(days) { const out = []; for (const d of days) { const r = out.at(-1); if (r && addDays(r.to, 1) === d.key) { r.to = d.key; r.days.push(d); } else out.push({ key: d.key, to: d.key, days: [d] }); } return out; }

const lasts = (j) => j.duration_max_minutes ?? j.duration_min_minutes;
/** Every job a run of days could take, the way fillDays measures room. */
export const fits = (run, jobs) => jobs.filter((j) => lasts(j) != null && run.days.some((d) => (j.setting !== 'outdoor' || !wet(d)) && lasts(j) <= Math.max(d.free * 60 * HALF, run.days.length > 1 ? run.days.length * d.free * 60 * HALF : 0)));
/** Where in the run it goes: the first gap from nine it fits, or whole
 *  days when it is longer than one. */
export function place(events, run, job) {
  const need = lasts(job); const days = job.setting === 'outdoor' ? run.days.filter((d) => !wet(d)) : run.days;
  for (const d of days) {
    if (need > d.free * 60 * HALF) continue; let t = atClock(d.key, 540); const end = atClock(d.key, 1200);
    for (const e of onDay(events, d.key).filter((x) => !x.all_day)) { if (e.starts_at - t >= need * MIN) break; t = Math.max(t, endOf(e)); }
    if (t + need * MIN <= end) return { starts_at: t, ends_at: t + need * MIN, all_day: false };
  }
  const n = Math.min(run.days.length, Math.ceil(need / (run.days[0].free * 60 * HALF))); return timesOf({ key: run.key, minutes: null, days: n });
}

/**
 * The days ahead in order: [{ key, to, items, clear }]. Empty working days
 * are left out; clear days that touch are one entry. An item is
 * { kind: 'event' | 'occasion' | 'delivery' | 'ends' | 'bill' | 'job' |
 * 'dinner', id, title, ... }. The bill for something in the diary that day
 * goes with it, not under it.
 */
export function ahead({ events, occasions = [], bills = [], jobs = [], arriving = [], ending = [], dinner = [], clear, today, now = 0, days = 21 }) {
  const out = []; const free = new Map(clear.map((d) => [d.key, d.free]));
  for (let i = 0; i < days; i++) {
    const key = addDays(today, i); const items = [
      ...onDay(events, key).filter((e) => { const s = span(e); return (s.from === key || i === 0) && s.to >= key && endOf(e) > now; }).sort((a, b) => Number(!a.all_day) - Number(!b.all_day) || a.starts_at - b.starts_at).map((e) => ({ kind: 'event', id: e.id, title: e.title, e, b: bills.find((b) => b.on === key && b.bill.name === e.title)?.bill ?? null })),
      ...occasions.filter((o) => o.on === key).map((o) => ({ kind: 'occasion', id: o.key, title: o.title, o })),
      ...arriving.filter((x) => x.on === key).map((x) => ({ kind: 'delivery', id: x.order.id, title: `${x.order.shop} delivery`, x })), ...ending.filter((x) => x.on === key).map((x) => ({ kind: 'ends', id: x.record.id, title: `${x.record.title} ends`, x })),
      ...bills.filter((b) => b.on === key && !onDay(events, key).some((e) => e.title === b.bill.name)).map((b) => ({ kind: 'bill', id: `${b.bill.id}-${b.on}`, title: b.bill.name, b: b.bill })), ...jobs.filter((j) => j.on === key).map((j) => ({ kind: 'job', id: j.chore.id, title: j.chore.title, c: j.chore })),
      ...dinner.filter((d) => d.on === key).map((d) => ({ kind: 'dinner', id: d.meal.id, title: d.recipe?.name ?? d.meal.label, d }))];
    const f = free.get(key) ?? null; const was = out.at(-1);
    if (!items.length && f === null) { if (i === 0) out.push({ key, to: key, items, clear: null }); continue; }
    if (!items.length && was && !was.items.length && was.clear !== null && addDays(was.to, 1) === key) was.to = key; else out.push({ key, to: key, items, clear: f });
  }
  return out;
}

/** Twelve months from this one, each as its days: gone, clear or taken. */
export function year(today, clear) {
  const set = new Set(clear.map((d) => d.key)); const [y, m] = today.split('-').map(Number);
  const long = runsOf(clear).filter((r) => r.days.length > 2).map((r) => ({ n: r.days.length, mid: r.days[Math.floor((r.days.length - 1) / 2)].key, half: r.days.length % 2 ? 0.5 : 1 }));
  return Array.from({ length: 12 }, (_, i) => {
    const id = monthKey(y, m + i); const days = daysIn(id); const bars = []; let n = 0;
    for (let d = 1; d <= days; d++) { const k = `${id}-${String(d).padStart(2, '0')}`; if (set.has(k)) { n++; continue; } const is = k < today ? 'gone' : 'taken'; const was = bars.at(-1); if (was && was.to === d - 1 && was.is === is) was.to = d; else bars.push({ from: d - 1, to: d, is }); }
    return { id, days, clear: n, bars, today: today.startsWith(id) ? +today.slice(8) - 1 : null, runs: long.filter((r) => r.mid.startsWith(id)).map((r) => ({ n: r.n, at: (+r.mid.slice(8) - 1 + r.half) / days })) };
  });
}
const monthKey = (y, m) => { const n = y * 12 + m - 1; return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`; };
export const daysIn = (id) => new Date(Date.UTC(+id.slice(0, 4), +id.slice(5), 0)).getUTCDate();
export const otherMonth = (id, by) => monthKey(+id.slice(0, 4), +id.slice(5) + by);
/** A month as weeks, Monday first, with the days either side to fill it. */
export function weeks(id) { const first = `${id}-01`; const start = addDays(first, -((dowOf(first) + 6) % 7)); const n = Math.ceil((((dowOf(first) + 6) % 7) + daysIn(id)) / 7); return Array.from({ length: n }, (_, w) => Array.from({ length: 7 }, (_x, d) => addDays(start, w * 7 + d))); }

/** What is in the way of a day being wholly clear. */
export const busyWith = (events, key) => onDay(events, key).filter((e) => e.blocks !== false && e.kind !== 'seasonal' && busyHours([e], key) > 0).map((e) => `${e.title}${e.all_day ? '' : ` ${clockLabel(Math.floor(local(e.starts_at).minutes))}`}`);
