// words.js - how numbers, days and sums are said, everywhere.
import { local, clock, dateKey, daysBetween, fromKey } from '../kernel/time.js';
import { now } from '../data/now.js';

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']; const LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']; const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parts = (key) => { const [y, m, d] = key.split('-').map(Number); return { y, m, d, dow: local(fromKey(key)).dow }; };
const today = () => dateKey(now());
export const say = {
  pounds(v, exact = false) { if (v === null || v === undefined || Number.isNaN(v)) return 'Not known'; const n = Math.abs(v); const s = exact || n < 10 ? n.toFixed(2) : Math.round(n).toLocaleString('en-GB'); return `${v < 0 ? '-' : ''}\u00a3${s}`; },
  watts: (w) => (w === null || w === undefined ? 'Not known' : w >= 1000 ? `${(w / 1000).toFixed(1)} kW` : `${Math.round(w)} W`),
  kwh: (k) => (k === null || k === undefined ? 'Not known' : `${k < 10 ? k.toFixed(1) : Math.round(k)} kWh`),
  minutes: (m) => (m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h${Math.round(m % 60) ? ` ${Math.round(m % 60)} min` : ''}`),
  /** Sat 16 Jan, with the year only when it is not this one. */
  day(key, year = false) { const p = parts(key); return `${DAY[p.dow]} ${p.d} ${MONTH[p.m - 1]}${year || p.y !== +today().slice(0, 4) ? ` ${p.y}` : ''}`; },
  date(key) { const p = parts(key); return `${p.d} ${MONTH[p.m - 1]}${p.y !== +today().slice(0, 4) ? ` ${p.y}` : ''}`; },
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
