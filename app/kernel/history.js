// history.js - what each measurement was, at three resolutions.
//
// A minute for a day, a quarter of an hour for a fortnight, and a day
// for a year or more. Fixed-size rings, so a panel left running for a
// month holds as much as one opened this morning.

import { MIN, DAY, addDays, dateKey } from './time.js';

/** Years of daily totals as where they start and their values in order. */
const days = (d) => { const keys = [...d.keys()].sort(); if (!keys.length) return null; const values = []; for (let k = keys[0]; k <= keys.at(-1); k = addDays(k, 1)) values.push(d.has(k) ? Math.round(d.get(k) * 1000) / 1000 : null); return { from: keys[0], values }; };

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
    // As with `add`, what was not measured leaves a gap rather than a 0.
    addDaily(key, t, amount) {
      if (!Number.isFinite(amount)) return;
      let d = daily.get(key);
      if (!d) { d = new Map(); daily.set(key, d); }
      const k = dateKey(t);
      d.set(k, (d.get(k) ?? 0) + amount);
    },
    setDaily(key, dayKey, value) {
      if (!Number.isFinite(value)) return;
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
    dailyKeys: () => [...daily.keys()],
    /** Everything held, small enough to send to a page that has just
     *  opened: each series as where it starts and its values in order. */
    dump() {
      const tidy = (points) => { let a = 0; let b = points.length; while (a < b && points[a][1] === null) a++; while (b > a && points[b - 1][1] === null) b--; return a === b ? null : { from: points[a][0], values: points.slice(a, b).map((p) => (p[1] === null ? null : Math.round(p[1] * 1000) / 1000)) }; };
      const all = (r) => { const newest = Math.max(...r.slot); return newest < 0 ? null : tidy(r.range((newest - r.size + 1) * r.step, (newest + 1) * r.step)); };
      return { series: Object.fromEntries([...series].map(([k, s]) => [k, s.map(all)])), daily: Object.fromEntries([...daily].map(([k, d]) => [k, days(d)]).filter(([, d]) => d)) };
    },
    load(got) {
      for (const [k, tiers] of Object.entries(got.series ?? {})) { const s = of(k); tiers.forEach((t, i) => t?.values.forEach((v, n) => { if (v !== null) s[i].add(t.from + n * s[i].step, v); })); }
      for (const [k, d] of Object.entries(got.daily ?? {})) { const m = new Map(); d.values.forEach((v, i) => { if (v !== null) m.set(addDays(d.from, i), v); }); daily.set(k, m); }
    },
  };
}
