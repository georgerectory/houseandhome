// history.js - what each measurement was, at three resolutions.
//
// A minute for a day, a quarter of an hour for a fortnight, and a day
// for a year or more. Fixed-size rings, so a panel left running for a
// month holds as much as one opened this morning.

import { MIN, DAY, dateKey } from './time.js';

const TIERS = [
  { name: 'minute', step: MIN, size: 1500 },
  { name: 'quarter', step: 15 * MIN, size: 1400 },
];

class Ring {
  constructor(step, size) {
    this.step = step; this.size = size;
    this.sum = new Float64Array(size); this.count = new Float32Array(size); this.slot = new Float64Array(size).fill(-1);
  }

  add(t, v, weight = 1) {
    const s = Math.floor(t / this.step); const i = s % this.size;
    if (this.slot[i] !== s) { this.slot[i] = s; this.sum[i] = 0; this.count[i] = 0; }
    this.sum[i] += v * weight; this.count[i] += weight;
  }

  /** Mean per step over [from, to), nulls where nothing was measured. */
  range(from, to) {
    const out = [];
    for (let s = Math.floor(from / this.step); s * this.step < to; s++) {
      const i = s % this.size;
      out.push([s * this.step, this.slot[i] === s && this.count[i] ? this.sum[i] / this.count[i] : null]);
    }
    return out;
  }
}

export function createHistory() {
  const series = new Map();
  const daily = new Map();
  const of = (key) => {
    let s = series.get(key);
    if (!s) { s = TIERS.map((t) => new Ring(t.step, t.size)); series.set(key, s); }
    return s;
  };
  return {
    /** A reading that held for `ms`: long steps weigh more than short ones. */
    add(key, t, value, ms = MIN) {
      if (!Number.isFinite(value)) return;
      const s = of(key);
      // Fill every minute a coarse step covers, so a chart of a backfilled
      // day has no gaps where the simulator took longer strides.
      if (ms > MIN * 1.5) for (let m = 0; m < ms; m += MIN) s[0].add(t - ms + m + MIN, value, 1);
      else s[0].add(t, value, ms / MIN);
      s[1].add(t, value, ms / MIN);
    },
    addDaily(key, t, amount) {
      let d = daily.get(key);
      if (!d) { d = new Map(); daily.set(key, d); }
      const k = dateKey(t);
      d.set(k, (d.get(k) ?? 0) + amount);
    },
    setDaily(key, dayKey, value) {
      let d = daily.get(key);
      if (!d) { d = new Map(); daily.set(key, d); }
      d.set(dayKey, value);
    },
    /** [[timestamp, mean]] at the finest resolution that covers the span. */
    range(key, from, to) {
      const s = series.get(key);
      if (!s) return [];
      return s[to - from <= DAY + 30 * MIN ? 0 : 1].range(from, to);
    },
    daily: (key) => daily.get(key) ?? new Map(),
    keys: () => [...series.keys()],
  };
}
