// weather.js - invented weather that behaves like southern England.
//
// A pure function of time, so the forecast is simply the same function
// asked about later, and yesterday always looks the way it did. A day in
// the example can be made unlike the usual, for everybody who asks at once.

import { DAY, HOUR, local, sunPosition, startOfDay, PLACE } from '../kernel/time.js';
import { noise } from '../kernel/rng.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Britain's average for each month, in degrees (SAP 10.2, table U1). */
const MEAN = [4.3, 4.9, 6.5, 8.9, 11.7, 14.6, 16.6, 16.4, 14.1, 10.6, 7.1, 4.2];

let bent = null;
/** (weather, when) gives other weather. Nothing puts it back as it was. */
export const bendWeather = (fn = null) => { bent = fn; };
export const weatherAt = (t, place = PLACE) => { const w = usually(t, place); return bent ? bent(w, t) : w; };
function usually(t, place) {
  const d = t / DAY; const { minutes } = local(t);
  const m = (d % 365.25) / 30.4375 + 11.5; const i = Math.floor(m); const usual = MEAN[i % 12] + (MEAN[(i + 1) % 12] - MEAN[i % 12]) * (m - i);
  const cloud = clamp(0.58 + 0.5 * noise('cloud', d * 1.3) + 0.18 * noise('cloud2', d * 6), 0.04, 1);
  const swing = (1 - cloud) * 4.6 + 1.6;
  const temp = usual + 3.4 * noise('front', d / 3.1) + 0.7 * noise('gust', d * 9) - swing * Math.cos((2 * Math.PI * (minutes - 240)) / 1440);
  const wet = noise('rain', d * 3.4) * 0.6 + noise('rain2', d * 14) * 0.5 + (cloud - 0.72) * 2.2;
  const rain = cloud > 0.6 && wet > 0.25 ? clamp((wet - 0.25) * 4.2, 0.1, 7) : 0;
  const wind = clamp(8 + 7 * noise('wind', d * 1.7) + 4 * noise('wind2', d * 8), 1, 32);
  const { altitude } = sunPosition(t, place);
  const sun = Math.max(0, Math.sin((altitude * Math.PI) / 180)) * 900 * (1 - 0.78 * cloud);
  return { temp, cloud, rain, wind, sun, altitude, humidity: clamp(72 + 20 * (cloud - 0.5) + 8 * noise('damp', d * 2), 38, 99) };
}

/** Grams of water a cubic metre of air can hold at a temperature. */
const holds = (c) => (1325 * Math.exp((17.62 * c) / (243.12 + c))) / (273.15 + c);
/** How damp a room gets, in %: the air outside, warmed to the room, and
 *  what people add to it by living there. That is more in winter, with the
 *  windows shut, and the damp months are still September and October.
 *  `lived` is 1 while people are about, and falls when nobody is. */
export const damp = (w, indoors, more = 0, lived = 1) => clamp(((holds(w.temp) * w.humidity) / 100 + clamp(3.9 - 0.17 * w.temp, 1, 3.4) * lived + more) / holds(indoors) * 100, 28, 90);

export const sayWeather = (w) => (w.rain > 1.5 ? 'Heavy rain' : w.rain > 0 ? 'Rain' : w.altitude < -0.8 ? (w.cloud < 0.35 ? 'Clear night' : 'Cloudy night') : w.cloud < 0.3 ? 'Sunny' : w.cloud < 0.65 ? 'Sunny spells' : 'Cloudy');

/** The day in one row: low, high, rain in mm, and hours fit to work outside. */
export function dayWeather(t, place = PLACE) {
  const start = startOfDay(t); let lo = 99; let hi = -99; let rain = 0; let dry = 0; let cloud = 0;
  for (let h = 0; h < 24; h++) {
    const w = weatherAt(start + h * HOUR, place); lo = Math.min(lo, w.temp); hi = Math.max(hi, w.temp); rain += w.rain; cloud += w.cloud / 24;
    if (w.altitude > 3 && w.rain === 0 && w.wind < 22) dry++;
  }
  return { start, lo, hi, rain, dryHours: dry, cloud };
}
