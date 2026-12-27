// words.js - how numbers, days and sums are said, everywhere.
import { local, clock, dateKey, daysBetween, fromKey } from '../kernel/time.js';
import { now } from '../data/now.js';

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']; const LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']; const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parts = (key) => { const [y, m, d] = key.split('-').map(Number); return { y, m, d, dow: local(fromKey(key)).dow }; };
const today = () => dateKey(now());
/** The year is said only when leaving it out could mislead: a date more
 *  than about six months off that is not in this year. On paper and in a
 *  record it is asked for, since both are read long afterwards. */
const yearOf = (key, p, asked) => (asked || (p.y !== +today().slice(0, 4) && Math.abs(daysBetween(today(), key)) > 183) ? ` ${p.y}` : '');
export const say = {
  pounds(v, exact = false) { if (v === null || v === undefined || Number.isNaN(v)) return 'Not known'; const n = Math.abs(v); const s = exact || n < 10 ? n.toFixed(2) : Math.round(n).toLocaleString('en-GB'); return `${v < 0 ? '-' : ''}\u00a3${s}`; },
  watts: (w) => (w === null || w === undefined ? 'Not known' : w >= 1000 ? `${(w / 1000).toFixed(1)} kW` : `${Math.round(w)} W`),
  kwh: (k) => (k === null || k === undefined ? 'Not known' : `${k < 10 ? k.toFixed(1) : Math.round(k)} kWh`),
  minutes: (m) => (m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h${Math.round(m % 60) ? ` ${Math.round(m % 60)} min` : ''}`),
  /** Sat 16 Jan. `year` true says the year whatever it is. */
  day(key, year = false) { const p = parts(key); return `${DAY[p.dow]} ${p.d} ${MONTH[p.m - 1]}${yearOf(key, p, year)}`; },
  date(key, year = false) { const p = parts(key); return `${p.d} ${MONTH[p.m - 1]}${yearOf(key, p, year)}`; },
  /** As short as a day can be said: Today, Yesterday, 16 Jan. */
  short(key) { const n = daysBetween(today(), key); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : say.date(key); },
  /** The same, in the middle of a sentence. */
  nearby(key) { const s = say.near(key); return /^(Today|Tomorrow|Yesterday)$/.test(s) ? s.toLowerCase() : s; },
  weekday: (key) => LONG[parts(key).dow],
  near(key) { const n = daysBetween(today(), key); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n > 1 && n < 7 ? LONG[parts(key).dow] : say.day(key); },
  inDays: (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n < 0 ? `${-n} days ago` : n < 14 ? `in ${n} days` : n < 70 ? `in ${Math.round(n / 7)} weeks` : `in ${Math.round(n / 30.4)} months`),
  when(t) { const k = dateKey(t); const n = daysBetween(today(), k); const at = clock(t); return n === 0 ? at : n === 1 ? `tomorrow ${at}` : n > 1 && n < 7 ? `${DAY[parts(k).dow]} ${at}` : say.day(k); },
  /** A time gone by, with its day: today 10:45, yesterday 22:33, Sun 10 Jan 09:40. */
  past(t) { const k = dateKey(t); const n = daysBetween(k, today()); return `${n === 0 ? 'today' : n === 1 ? 'yesterday' : say.day(k)} ${clock(t)}`; },
  clock, ago(t) { const m = Math.round((now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : say.day(dateKey(t)); },
};

/** Each list by the name a person would give it, for when one does not
 *  load. A new list needs a name here, or the test fails. */
export const LISTS = { people: 'people', products: 'what you usually buy', prices: 'prices', basket: 'the shopping list', orders: 'orders', recipes: 'recipes', meals: 'dinners', chores: 'jobs', chore_logs: 'jobs done', events: 'the calendar', occasions: 'yearly days', gifts: 'presents', budgets: 'what presents may cost', cards: 'cards', goals: 'goals', goal_logs: 'goals ticked', bills: 'bills', logins: 'logins', records: 'records', inbox: 'notes for Claude', spend: 'payments', readings: 'meter readings', setup: 'moving in', rates: 'energy prices', days: 'daily use', works: 'what the work cost' };
/** "Bills, records and 3 more": the lists named, the first few of them. */
export function sayLists(keys, most = 2) {
  const all = keys.map((k) => LISTS[k] ?? k.replaceAll('_', ' ')); const show = all.length > most + 1 ? [...all.slice(0, most), `${all.length - most} more`] : all;
  const s = show.length > 1 ? `${show.slice(0, -1).join(', ')} and ${show.at(-1)}` : show[0] ?? ''; return s ? s[0].toUpperCase() + s.slice(1) : '';
}
/** What sort of record it is, for a line that names one. */
export const RECORD = { warranty: 'Warranty', manual: 'Manual', certificate: 'Certificate', insurance: 'Insurance', mot: 'MOT', papers: 'Papers', where: 'Where it is', finish: 'Finish', number: 'Number', other: 'Record' };
