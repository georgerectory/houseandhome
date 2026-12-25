// weather.js - invented weather that behaves like southern England.
//
// A pure function of time, so the forecast is simply the same function
// asked about later, and yesterday always looks the way it did.

import { DAY, HOUR, local, sunPosition, startOfDay, PLACE } from '../kernel/time.js';
import { noise } from '../kernel/rng.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function weatherAt(t, place = PLACE) {
  const d = t / DAY; const { minutes } = local(t);
  const season = Math.cos((2 * Math.PI * ((d + 3.2) % 365.25 - 23)) / 365.25);
  const cloud = clamp(0.58 + 0.5 * noise('cloud', d * 1.3) + 0.18 * noise('cloud2', d * 6), 0.04, 1);
  const swing = (1 - cloud) * 4.6 + 1.6;
  const temp = 10.7 - 6 * season + 3.6 * noise('front', d / 3.1) + 0.7 * noise('gust', d * 9) - swing * Math.cos((2 * Math.PI * (minutes - 240)) / 1440);
  const wet = noise('rain', d * 3.4) * 0.6 + noise('rain2', d * 14) * 0.5 + (cloud - 0.72) * 2.2;
  const rain = cloud > 0.6 && wet > 0.25 ? clamp((wet - 0.25) * 4.2, 0.1, 7) : 0;
  const wind = clamp(8 + 7 * noise('wind', d * 1.7) + 4 * noise('wind2', d * 8), 1, 32);
  const { altitude } = sunPosition(t, place);
  const sun = Math.max(0, Math.sin((altitude * Math.PI) / 180)) * 900 * (1 - 0.78 * cloud);
  return { temp, cloud, rain, wind, sun, altitude, humidity: clamp(72 + 20 * (cloud - 0.5) + 8 * noise('damp', d * 2), 38, 99) };
}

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
