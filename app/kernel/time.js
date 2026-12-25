// time.js - London wall-clock time and the sun, as plain functions.
//
// The house lives on local time: a rule for 06:30 means 06:30 on the
// kitchen clock in July and in January. Everything here takes a
// timestamp in milliseconds and never reads the clock itself, so a test
// or a replay can stand at any moment.

const TZ = 'Europe/London';
export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

// Asking Intl for a zone on every call is slow, and the simulator asks
// thousands of times a second. The offset only changes twice a year, so
// it is remembered per hour.
const offsets = new Map();
const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
});
export function zoneOffset(t) {
  const hour = Math.floor(t / HOUR);
  let off = offsets.get(hour);
  if (off === undefined) {
    const p = Object.fromEntries(fmt.formatToParts(hour * HOUR).map((x) => [x.type, Number(x.value)]));
    off = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - hour * HOUR;
    if (offsets.size > 20000) offsets.clear();
    offsets.set(hour, off);
  }
  return off;
}

/** Local calendar parts: { y, m, d, dow (0 Sunday), minutes since midnight }. */
export function local(t) {
  const d = new Date(t + zoneOffset(t));
  return {
    y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), dow: d.getUTCDay(),
    minutes: d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60,
  };
}

/** The timestamp of local midnight at the start of t's day. */
export function startOfDay(t) {
  const shifted = t + zoneOffset(t);
  const utcMidnight = Math.floor(shifted / DAY) * DAY;
  let s = utcMidnight - zoneOffset(t);
  // On the two days the clocks change, midnight had the other offset.
  s = utcMidnight - zoneOffset(s);
  return s;
}

/** 'YYYY-MM-DD' in local time: never toISOString, which is UTC. */
export function dateKey(t) {
  const { y, m, d } = local(t);
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Local noon on a 'YYYY-MM-DD' key: noon, so no clock change moves the day. */
export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  const noon = Date.UTC(y, m - 1, d, 12);
  return noon - zoneOffset(noon);
}

/** A clock time on a day, right on the two days a year the clocks move. */
export function atClock(key, minutes) {
  const noon = fromKey(key); const guess = noon + (minutes - 720) * MIN;
  return guess + zoneOffset(noon) - zoneOffset(guess);
}
/** Day of the week, 0 for Sunday. */
export const dowOf = (key) => local(fromKey(key)).dow;

export const addDays = (key, n) => dateKey(fromKey(key) + n * DAY);
export const daysBetween = (a, b) => Math.round((fromKey(b) - fromKey(a)) / DAY);

/** '06:30' to minutes since midnight. */
export const clockMinutes = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + (m || 0);
};
export const clockLabel = (minutes) => {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
export const clock = (t) => clockLabel(Math.floor(local(t).minutes));

const RAD = Math.PI / 180;
/** The middle of southern England; a real house sets its own. */
export const PLACE = { lat: 51.0, lon: -1.5 };

/** Where the sun is: altitude and azimuth in degrees (azimuth from
 *  north, clockwise). Accurate to about a third of a degree. */
export function sunPosition(t, place = PLACE) {
  const n = t / DAY + 2440587.5 - 2451545;
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = ((357.528 + 0.9856003 * n) % 360) * RAD;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const eps = (23.439 - 4e-7 * n) * RAD;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24;
  const H = (gmst * 15 + place.lon) * RAD - ra;
  const lat = place.lat * RAD;
  const alt = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(H));
  return { altitude: alt / RAD, azimuth: ((az / RAD) + 360) % 360 };
}

const sunCache = new Map();
/** Sunrise and sunset on t's local day, found by bisection. */
export function sunTimes(t, place = PLACE) {
  const start = startOfDay(t);
  const key = `${start}|${place.lat}|${place.lon}`;
  if (sunCache.has(key)) return sunCache.get(key);
  const up = (x) => sunPosition(x, place).altitude > -0.833;
  const cross = (a, b) => {
    const want = up(b);
    for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (up(m) === want) b = m; else a = m; }
    return b;
  };
  const noon = start + 12 * HOUR;
  const out = { sunrise: cross(start, noon), sunset: cross(noon, start + DAY - MIN) };
  if (sunCache.size > 800) sunCache.clear();
  sunCache.set(key, out);
  return out;
}

/** England's bank holidays, as published for these years. */
export const BANK_HOLIDAYS = new Set(['2026-12-25', '2026-12-28', '2027-01-01', '2027-03-26', '2027-03-29', '2027-05-03', '2027-05-31', '2027-08-30', '2027-12-27', '2027-12-28', '2028-01-03', '2028-04-14', '2028-04-17', '2028-05-01', '2028-05-29', '2028-08-28', '2028-12-25', '2028-12-26']);
