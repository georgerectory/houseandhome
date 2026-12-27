// measures.js - the household's record as one line of days, and the same
// few questions asked of everything in it: how much this period, how that
// compares, and why it moved.
//
// Every measure is a value for each day, null where nobody knows. A
// comparison is made day for day over days that were really recorded, so
// a meter that stopped for four days never looks like a saving.
import { addDays, daysBetween } from '../kernel/time.js';
import { alike, beside, yearBefore } from './period.js';
import { costOf, daily, forWeather, fuelsIn, rateOn, signature } from './use.js';
import { KINDS_OF_SPEND, ledger } from './spend.js';

const kinds = KINDS_OF_SPEND.filter((k) => k.id !== 'works');
/** `mode` is how days become a period. `live` ones grow all day, so today
 *  is left out of a comparison. `season` ones are set against the same
 *  time last year, not the months just gone. */
export const MEASURES = [
  { id: 'spend', name: 'Everything', title: 'Spending', group: 'spend', money: true, mode: 'sum', tint: 1, better: 'less', all: true },
  // Bills fall on their own days of the month, so a week is judged on the
  // rest: council tax going out is not a week of heavy spending.
  { id: 'apart', name: 'All but bills', title: 'Spending, bills aside', group: 'spend', money: true, mode: 'sum', tint: 1, better: 'less', all: true, week: true },
  ...kinds.map((k) => ({ id: k.id, name: k.name, group: 'spend', money: true, mode: 'sum', tint: k.tint, better: 'less', kind: true })),
  { id: 'energy', name: 'Cost of energy and water', group: 'use', money: true, mode: 'sum', tint: 1, better: 'less', live: true, season: true },
  { id: 'electricity', name: 'Electricity', group: 'use', unit: 'kWh', mode: 'sum', tint: 'power', better: 'less', live: true, season: true },
  { id: 'gas', name: 'Gas', group: 'use', unit: 'kWh', mode: 'sum', tint: 'heat', better: 'less', live: true, season: true },
  { id: 'water', name: 'Water', group: 'use', unit: 'litres', mode: 'sum', tint: 'water', better: 'less', live: true },
  { id: 'internet', name: 'Internet', group: 'use', unit: 'GB', mode: 'sum', tint: 'network', live: true },
  { id: 'warmth', name: 'Warmth indoors', group: 'rooms', unit: 'degrees', mode: 'mean', tint: 'heat', live: true, season: true },
  { id: 'damp', name: 'Damp in the air', group: 'rooms', unit: '%', mode: 'mean', tint: 'water', live: true, season: true },
  { id: 'jobs', name: 'Jobs done', group: 'everyday', unit: 'jobs', mode: 'sum', tint: 'clean', better: 'more' },
  { id: 'meals', name: 'Dinners cooked', group: 'everyday', unit: 'dinners', mode: 'sum', tint: 2, better: 'more' },
];
/** Names an address may also use. */
const ALSO = { shopping: 'groceries', food: 'groceries', heating: 'gas', power: 'electricity' };
/** What stands for all spending over a week, a month or a year. */
export const allOf = (unit) => measure(unit === 'week' ? 'apart' : 'spend');
export const measure = (id) => MEASURES.find((m) => m.id === (ALSO[id] ?? id)) ?? null;

const HOME = (m) => !!m.recipe_id || !/^(out|eat\w* out|take\s?away|away|order\w* in|nothing|leftovers?)\b/i.test((m.label ?? 'out').trim());
const least = (list) => list.reduce((a, b) => (b && (!a || b < a) ? b : a), null);

/**
 * Everything on one line of days, from the first anybody recorded.
 * `money` is { spend, bills, orders, works } (data/mine.js), `cooked` the
 * dinners and `logs` the jobs ticked off.
 */
export function book({ days = [], readings = [], rates = [], money = {}, logs = [], cooked = [] }, today) {
  const done = logs.filter((l) => !l.undone && !l.skipped && l.done_on <= today); const ate = cooked.filter((m) => m.status !== 'dropped' && (m.meal ?? 'dinner') === 'dinner' && m.on_date <= today);
  const typed = (money.spend ?? []).filter((s) => s.status !== 'closed' && s.on_date <= today); const first = { use: least([...days.map((d) => d.on_date), ...readings.filter((r) => r.status !== 'closed').map((r) => r.on_date)]), money: least(typed.map((s) => s.on_date)), jobs: least(done.map((l) => l.done_on)), meals: least(ate.map((m) => m.on_date)) };
  // With no payment written down, only the bills of this month are known.
  const bills = !first.money && !!money.bills?.some((b) => b.is_active !== false && b.amount); if (bills) first.money = `${today.slice(0, 8)}01`;
  const from = [least(Object.values(first)) ?? today, addDays(today, -1130)].sort().at(-1); const n = daysBetween(from, today) + 1; const at = (key) => daysBetween(from, key);
  const used = daily({ days, readings }, from, today); const fuels = fuelsIn(used); const priced = fuels.filter((f) => rateOn(rates, f, today)); const line = Object.fromEntries(['electricity', 'gas', 'water'].map((f) => [f, used.map((d) => d[f])]));
  const costs = used.map((d) => (priced.length && priced.every((f) => d[f] !== null) ? costOf(d, rates, priced) : null)); line.energy = costs.map((c) => c?.total ?? null);
  line.internet = used.map((d) => d.gb); line.warmth = used.map((d) => d.indoors); line.damp = used.map((d) => d.humidity); line.outdoors = used.map((d) => d.outdoors); line.cold = used.map((d) => d.cold); line.up = used.map((d) => d.up);
  const list = first.money ? ledger(money, first.money, today).filter((x) => x.kind !== 'works') : []; const none = (since) => Array.from({ length: n }, (_, i) => (since && i >= at(since) ? 0 : null)); line.spend = none(first.money); line.unsure = none(first.money); for (const k of kinds) line[k.id] = none(first.money);
  for (const x of list) { const i = at(x.on); if (i < 0) continue; if (!x.sure) { line.unsure[i] += x.amount; continue; } line.spend[i] += x.amount; line[x.kind][i] += x.amount; }
  line.apart = line.spend.map((v, i) => (v === null ? null : v - line.bills[i]));
  line.jobs = none(first.jobs); for (const l of done) if (at(l.done_on) >= 0) line.jobs[at(l.done_on)] += 1;
  line.meals = none(first.meals); for (const m of ate) if (HOME(m) && at(m.on_date) >= 0) line.meals[at(m.on_date)] += 1;
  return { from, today, n, at, line, used, costs, fuels, priced, rates, list, first, billsOnly: bills, works: (money.works ?? []).filter((w) => w.spent_on <= today), done, ate: ate.filter(HOME), cold: signature(used) };
}

/** One measure over some days: { value, n, of }. `n` is how many of the
 *  `of` days were recorded; the value is null when none was. */
export function over(b, m, from, upto) {
  const of = Math.max(0, daysBetween(from, upto) + 1); let sum = 0; let n = 0; const line = b.line[m.id ?? m];
  for (let i = Math.max(0, b.at(from)); i <= Math.min(b.n - 1, b.at(upto)); i++) if (line[i] !== null) { sum += line[i]; n += 1; }
  return { value: n ? ((m.mode ?? 'sum') === 'mean' ? sum / n : sum) : null, n, of };
}
export const during = (b, m, p) => over(b, m, p.from, p.upto);

const ENOUGH = 0.8; const whole = (r) => r.n > 0 && r.n >= r.of * ENOUGH;
/** The days a fair comparison is made over: a figure still growing today
 *  is judged on the days that are done. Null on a period's first day. */
export function fair(m, p, today) { if (!p.going || !m.live) return p; const upto = addDays(today, -1); return upto < p.from ? null : { ...p, upto, sofar: p.sofar - 1 }; }

/** The periods to set one against. `usual` is the finished ones before it,
 *  up to twelve; `year` the same one a year before; `before` the last. */
export function against(b, m, p, which) {
  const q = fair(m, p, b.today); if (!q) return []; const like = (o) => { const a = alike(o, q); const r = during(b, m, a); return whole(r) ? { p: a, ...r } : null; };
  if (which === 'year') return [like(yearBefore(p, b.today))].filter(Boolean); if (which === 'before') return [like(beside(p, -1, b.today))].filter(Boolean);
  return Array.from({ length: 12 }, (_, i) => like(beside(p, -1 - i, b.today))).filter(Boolean);
}
/** Three finished ones make a habit. A judgement, not a finding. */
export const HABIT = 3;
/** How a period compares: { which, now, was, by, share, n }, or { which:
 *  null, why } where nothing fair can be said. */
export function compare(b, m, p, which = null) {
  const q = fair(m, p, b.today); const mine = q && during(b, m, q); if (!mine || !whole(mine)) return { which: null, why: !q ? 'early' : mine?.n ? 'gaps' : 'none' };
  const tries = which ? [which] : m.season ? ['year', 'usual'] : p.unit === 'year' ? ['usual', 'year'] : ['usual'];
  for (const w of tries) {
    const them = against(b, m, p, w); if (!them.length || (w === 'usual' && them.length < HABIT)) continue; const each = them.map((r) => (m.mode === 'mean' ? r.value : r.value / r.n)).reduce((a, v) => a + v, 0) / them.length; const was = m.mode === 'mean' ? each : each * mine.n;
    return { which: w, now: mine.value, was, by: mine.value - was, share: was ? (mine.value - was) / Math.abs(was) : null, n: them.length, them, upto: q.upto, days: mine.n };
  }
  return { which: null, why: 'soon', n: against(b, m, p, 'usual').length };
}

/** A fuel's cost over some days: what was used, the average price of it,
 *  the standing charge a day, and how cold it was. */
function bill(b, fuel, stretches) {
  let use = 0; let paid = 0; let stand = 0; let n = 0; let cold = 0; let chilled = 0;
  for (const s of stretches) for (let i = Math.max(0, b.at(s.from)); i <= Math.min(b.n - 1, b.at(s.upto)); i++) { const v = b.line[fuel][i]; if (v === null) continue; const r = rateOn(b.rates, fuel, b.used[i].on); if (!r) continue; use += v; paid += v * r.unit; stand += r.standing; n += 1; if (b.line.cold[i] !== null) { cold += b.line.cold[i]; chilled += 1; } }
  return n ? { use: use / n, unit: use ? paid / use : null, stand: stand / n, n, cold: chilled ? cold / chilled : null } : null;
}
/** Why a fuel's cost moved, in pounds: { was, by, price, weather, use }. The last
 *  three add up to `by`. Weather is only for gas, and only once there are
 *  enough cold days to know what a degree costs this house. */
export function why(b, fuel, p, c) {
  if (!c.which) return null; const now = bill(b, fuel, [{ from: p.from, upto: c.upto }]); const was = bill(b, fuel, c.them.map((r) => r.p)); if (!now || !was || now.unit === null || was.unit === null) return null;
  const price = now.n * (now.use * (now.unit - was.unit) + now.stand - was.stand); const more = now.n * (now.use - was.use) * was.unit; const weather = fuel === 'gas' && b.cold?.fits > 0.5 && now.cold !== null && was.cold !== null ? now.n * b.cold.slope * (now.cold - was.cold) * was.unit : 0;
  return { was: now.n * (was.use * was.unit + was.stand), by: price + more, price, weather, use: more - weather, colder: weather > 0 };
}

/** What a kind of spending did: whether one payment did it, or more of
 *  them, or bigger ones. */
function because(b, kind, p, c) {
  const pick = (from, upto) => b.list.filter((x) => x.sure && x.kind === kind && x.on >= from && x.on <= upto); const mine = pick(p.from, c.upto); const n = c.them.reduce((a, r) => a + pick(r.p.from, r.p.upto).length, 0) / c.them.length; const big = mine.reduce((a, x) => (x.amount > (a?.amount ?? 0) ? x : a), null); const each = n ? c.was / n : 0;
  if (c.by > 0 && big && big.amount - each > c.by * 0.6) return { is: 'one', of: big }; if (Math.abs(mine.length - n) >= Math.max(1, n * 0.2)) return { is: 'count', now: mine.length, was: Math.round(n) };
  return { is: 'size', now: mine.length ? c.now / mine.length : 0, was: each };
}
/** Too little to mention, by the length of the period. */
export const LITTLE = { week: 5, month: 8, year: 50 };
/** What is out of the ordinary, in pounds, most first. Something bought
 *  now and then is only news when it was bought. */
export function changed(b, p, most = 3) {
  const out = []; const said = (c) => c.which && Math.abs(c.by) >= LITTLE[p.unit] && Math.abs(c.share ?? 1) >= 0.1;
  if (b.first.money && !b.billsOnly) for (const k of kinds) { if (k.id === 'bills' && p.unit === 'week') continue; const m = measure(k.id); const c = compare(b, m, p); if (!said(c)) continue; const often = c.them.filter((r) => r.value > 0).length >= c.them.length / 2; if (c.by < 0 && !often) continue; out.push({ m, c, by: c.by, because: because(b, k.id, p, c) }); }
  for (const f of b.priced) { const m = measure(f); const c = compare(b, m, p); const w = why(b, f, p, c); if (w && Math.abs(w.by) >= Math.max(LITTLE[p.unit], 0.1 * w.was)) out.push({ m, c, by: w.by, because: { is: 'fuel', ...w } }); }
  return out.sort((x, y) => Math.abs(y.by) - Math.abs(x.by)).slice(0, most);
}

/** A running total through a period: this one, and the usual or last
 *  year's beside it. Values stop where the period has got to. */
export function running(b, m, p, bins) {
  const up = (from, to) => over(b, m, from, to); let sum = 0; const mine = bins.map((x) => { if (x.ahead) return null; const r = up(x.from, x.to < b.today ? x.to : b.today); if (r.value === null) return null; sum += r.value; return sum; });
  const c = compare(b, m, p); const which = c.which ?? 'usual'; const full = which === 'year' ? [yearBefore(p, b.today)] : Array.from({ length: 12 }, (_, i) => beside(p, -1 - i, b.today)); const good = full.filter((q) => whole(during(b, m, q))); if (!c.which || !good.length) return { mine, was: null, which: null };
  const sums = good.map((q) => { let s = 0; const nth = (i) => (p.unit === 'year' ? { from: `${q.name}${bins[i].key.slice(4)}-01`, to: `${q.name}${bins[i].to.slice(4)}` } : { from: addDays(q.from, i), to: addDays(q.from, i) }); return bins.map((_, i) => { const d = nth(i); if (d.from > q.to) return s; s += up(d.from, d.to > q.to ? q.to : d.to).value ?? 0; return s; }); });
  return { mine, was: bins.map((_, i) => sums.reduce((a, s) => a + s[i], 0) / sums.length), which, n: good.length };
}

/** A year or so, day by day: months down, days across. */
export function calendar(b, m, months = 13) {
  const line = b.line[m.id]; const last = b.today.slice(0, 7); const out = [];
  for (let i = months - 1; i >= 0; i--) { const n = +last.slice(0, 4) * 12 + +last.slice(5) - 1 - i; const key = `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`; const len = new Date(Date.UTC(Math.floor(n / 12), (n % 12) + 1, 0)).getUTCDate(); out.push({ key, cells: Array.from({ length: 31 }, (_, d) => { if (d >= len) return undefined; const k = `${key}-${String(d + 1).padStart(2, '0')}`; if (k > b.today) return undefined; const j = b.at(k); return j < 0 ? null : line[j]; }) }); }
  return out.filter((r, i, all) => all.slice(0, i + 1).some((x) => x.cells.some((v) => v !== null && v !== undefined)));
}
/** What electricity went on over some days, most first, when the house's
 *  own computer knew. */
export function byUse(b, from, upto) { const by = {}; let n = 0; for (let i = Math.max(0, b.at(from)); i <= Math.min(b.n - 1, b.at(upto)); i++) { const u = b.used[i].by; if (!u) continue; n += 1; for (const [k, v] of Object.entries(u)) by[k] = (by[k] ?? 0) + v; } return { n, list: Object.entries(by).map(([name, value]) => ({ name, value })).sort((x, y) => y.value - x.value) }; }
/** Gas in the weather of the stretch it is compared with. */
export const sameWeather = (b, p, c) => (b.cold && c.them?.[0] ? forWeather(b.cold, b.used.slice(Math.max(0, b.at(p.from)), b.at(c.upto) + 1)) : null);
