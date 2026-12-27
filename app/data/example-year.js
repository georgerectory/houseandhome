// example-year.js - the example household's record: what they have used,
// spent, cooked and done since they moved in. Nobody in it exists.
//
// Alex and Sam are both in their thirties and work, some days at home.
// They bought Larch House and moved in about fourteen months ago, with
// the extension up but not signed off. For two months they read the
// meters by hand, and once the supplier guessed. Then the house got a
// computer of its own, and there is a line for every day.
// Things have happened since. The meter sent nothing for four days, the
// broadband was off for two. They paid for their holiday in May, and in
// July the house stood empty for a week. The loft was topped up in
// September, so a cold day takes less gas now. A coat went back, the
// window cleaner was paid twice, and each of them bought the other a
// present that only one of them may see. On 1 January 2027 the price of
// gas rose by more than a third, and they had used no more than before.
//
// Worked out from `today` and the same every time, never listed.
import { addDays, dowOf, fromKey, DAY } from '../kernel/time.js';
import { chance, between, noise, pick } from '../kernel/rng.js';
import { dueDays } from '../domain/spend.js';
import { damp, weatherAt } from '../sim/weather.js';
import { PRICES, tariffOn } from '../sim/prices.js';

/** Days ago: when they moved in, when the house got its computer, and
 *  where the running house's own memory begins (home/runtime.js). */
export const MOVED_IN = 440; const FITTED = 380; const REMEMBERS = 8;
const r1 = (v) => Math.round(v * 10) / 10; const r2 = (v) => Math.round(v * 100) / 100; const r3 = (v) => Math.round(v * 1000) / 1000;
/** Twelve months as one smooth line, read on a day. */
const season = (list, key) => { const m = +key.slice(5, 7) - 1; const f = (+key.slice(8) - 15.5) / 30.4; return list[m] + (list[(m + (f < 0 ? 11 : 1)) % 12] - list[m]) * Math.abs(f); };
const WARM = [18.7, 18.6, 18.9, 19.6, 20.7, 22.2, 23, 22.8, 21.4, 20.1, 19.3, 18.9]; const DARK = [1, 0.85, 0.6, 0.4, 0.25, 0.18, 0.18, 0.28, 0.45, 0.65, 0.9, 1.05];

/** One day in the house: what each thing took, and the rest of the row. */
function lived(key, noon, { dow, away, snug }) {
  const nth = Math.floor(noon / DAY); const w = [weatherAt(noon), weatherAt(noon - DAY / 2)]; const out = (w[0].temp + w[1].temp) / 2; const cold = (Math.max(0, 15.5 - w[0].temp) + Math.max(0, 15.5 - w[1].temp)) / 2;
  const month = +key.slice(5, 7); const rest = dow === 0 || dow === 6; const feast = key.slice(5) === '12-25'; const c = (what, share) => chance(key, what) < share; const about = (kwh, what, by = 0.25) => kwh * between(1 - by, 1 + by, key, what);
  const heat = [6, 7, 8].includes(month) || cold < 1.5 ? 0 : cold * (snug ? 3.4 : 3.85) * between(0.9, 1.1, key, 'gas'); const gas = away ? 0 : heat + about(feast ? 9 : 5.3, 'hot water', 0.35); const cook = (month > 4 && month < 10 ? 0.72 : 1) * (feast ? 2.2 : 1);
  const by = { 'Network and cameras': 1.6 + 0.05 * noise('net', nth), 'Fridge-freezer': about(away ? 0.72 : 0.86 + Math.max(0, out - 12) * 0.012, 'fridge', 0.08), Boiler: 0.1 + gas * 0.0185, 'Everything else': about(away ? 0.42 : 0.55, 'rest') };
  if (!away) Object.assign(by, { Computers: about(rest ? 0.25 : [1, 5].includes(dow) ? 0.62 : 0.42, 'pc'), Hob: about(0.46 * cook, 'hob'), Kettle: about(rest ? 0.4 : 0.35, 'kettle'), 'Coffee machine': about(0.22, 'coffee'), Television: about(rest ? 0.42 : 0.3, 'tv'), Lights: about(0.34, 'lights', 0.2) * season(DARK, key), 'Air purifier, living room': about(0.2, 'air'), 'Air purifier, bedroom': about(0.2, 'air2') },
    c('oven', (rest ? 0.75 : 0.5) * cook) && { Oven: about(0.8, 'oven', 0.4) * (feast ? 2 : 1) }, c('dishes', 0.64) && { Dishwasher: about(0.8, 'dw', 0.05) }, c('wash', rest ? 0.7 : 0.32) && { 'Washing machine': about(1.1, 'wm', 0.15) }, cold > 6.5 && Object.fromEntries(['Bathroom', 'En-suite', 'WC'].map((n) => [`${n} towel rail`, 0.34 + 0.05 * noise(n, nth / 3)])));
  const by_use = Object.fromEntries(Object.entries(by).map(([k, v]) => [k, r3(v)])); const indoors = r1(season(WARM, key) + 0.4 * noise('warm', nth / 4) + Math.max(0, out - 18) * 0.3);
  return { electricity: r3(Object.values(by_use).reduce((a, v) => a + v, 0)), gas: r3(gas), by_use, water: r1(away ? 0 : about(272, 'water', 0.2) * (rest ? 1.1 : 0.96) * (out > 19 ? 1.15 : 1)), indoors, outdoors: r1(out), cold: r2(cold), humidity: Math.round(damp({ temp: out, humidity: (w[0].humidity + w[1].humidity) / 2 }, indoors, away ? 0 : 0.2, away ? 0.4 : 1)), gb: r2(away ? 4 : about(rest ? 27 : 21, 'gb', 0.35) + (c('update', 0.02) ? 58 : 0)) };
}

const pence = (v, ...parts) => r2(Math.floor(v) + pick([0, 0, 0.5, 0.49, 0.99, 0.99, 0.95, 0.25, 0.8, 0.35], ...parts));
/** A month's money as a few payments of different sizes. */
const share = (total, n, key) => { const w = Array.from({ length: n }, (_, i) => between(0.35, 1.65, key, i)); const all = w.reduce((a, v) => a + v, 0); return w.map((v, i) => pence((total * v) / all, key, i, 'p')); };
/** What goes out besides bills and food: the kind, pounds from January to
 *  December, how many payments, and what they were. Real months are
 *  lumpy, and so are these. */
const MONEY = [
  ['transport', [85, 85, 95, 110, 115, 115, 130, 125, 105, 100, 95, 100], 3, [['Fuel', 'Mill Lane Garage'], ['Fuel', 'Mill Lane Garage'], ['Train tickets', 'Railway'], ['Parking', 'Station car park']]],
  ['home', [60, 40, 95, 220, 60, 330, 45, 80, 70, 250, 240, 110], 2, [['Paint and brushes', 'Hartley Hardware'], ['Bedding', 'Amazon'], ['Shelf and brackets', 'Hartley Hardware'], ['Kitchen things', 'Amazon'], ['Plants and compost', 'Fernleigh Nursery'], ['Lamp', 'Amazon'], ['Curtains', 'Market Street Interiors'], ['Batteries and filters', 'Amazon']]],
  ['clothes', [95, 20, 60, 75, 90, 70, 85, 30, 110, 130, 75, 95], 2, [['Shirts', 'Hallam & Rowe'], ['Trainers', 'Field & Fell'], ['Jeans', 'Hallam & Rowe'], ['Walking trousers', 'Field & Fell']]],
  ['fun', [60, 75, 80, 120, 130, 140, 120, 150, 85, 90, 85, 110], 4, [['Cinema', 'The Regal'], ['Choir', 'Sampling Singers'], ['Gym, the month', 'Riverside Gym'], ['Books', 'Harbour Books'], ['Garden visit', 'Fernleigh Nursery'], ['Theatre tickets', 'The Regal']]],
  ['presents', [0, 30, 60, 20, 0, 75, 0, 45, 0, 30, 260, 310], 3, [['Birthday present', 'Harbour Books'], ['Flowers', 'Petal Lane'], ['Toys', 'The Blue Rocket'], ['Cards and paper', 'Post Office']]],
  ['care', [70, 55, 95, 60, 60, 75, 60, 55, 105, 60, 65, 60], 3, [['Haircut', 'Clip'], ['Chemist', 'Market Street Chemist'], ['Dentist', 'Mill Lane Dental'], ['Contact lenses', 'Market Street Opticians']]],
  ['other', [20, 30, 45, 35, 30, 25, 35, 30, 45, 30, 30, 30], 2, [['Charity', 'Sampling Food Bank'], ['Post', 'Post Office'], ['Dry cleaning', 'Market Street Cleaners']]],
];
const FOOD = [335, 310, 335, 335, 340, 330, 325, 320, 335, 340, 350, 440]; const OUT = [105, 190, 170, 205, 215, 220, 240, 235, 190, 185, 180, 250];
/** What happened once, on its own day of the year. */
const ONCE = [
  ['01-03', 549, 'Mattress, in the sale', 'Beds on the Square', 'home'], ['01-08', 42, 'Birthday present', 'Harbour Books', 'presents', 'sam'], ['01-20', 400, 'Holiday, the deposit', 'Coastline Holidays', 'holidays'], ['03-09', 255, 'MOT, service and two tyres', 'Mill Lane Garage', 'transport'], ['04-04', 320, 'Two nights by the sea', 'The Lookout', 'holidays'], ['05-12', 1700, 'Holiday, the balance', 'Coastline Holidays', 'holidays'], ['10-24', 330, 'Two nights in the hills', 'Fell View', 'holidays'],
  ['11-07', 64, 'Coat', 'Hallam & Rowe', 'clothes', 'sam'], ['11-18', -64, 'Coat, sent back', 'Hallam & Rowe', 'clothes', 'sam'], ['12-05', 110, 'Winter boots', 'Field & Fell', 'presents', 'alex', 'sam'], ['12-09', 35, 'Record player needle', 'Long Player Records', 'presents', 'sam', 'alex'],
];
const WORKS = [['02-11', 230, 'Electrical safety inspection', 'B. Marsh'], ['02-26', 640, 'New consumer unit', 'B. Marsh'], ['04-22', 2400, 'Extension: the last of it, once the snags were done', 'Tern Building'], ['05-06', 85, 'Old gas fire capped', 'Hollis Plumbing'], ['06-17', 780, 'Side fence and gate', 'Fernleigh Nursery'], ['09-12', 420, 'Loft topped up to 300 mm', 'Tern Building'], ['11-24', 180, 'Three slipped slates', 'Orchard Roofing']];

export function exampleYear(today, { bills, chores, recipes }) {
  const keys = Array.from({ length: MOVED_IN + 1 }, (_, i) => addDays(today, -i)); const dow0 = dowOf(today); const dow = (i) => (((dow0 - i) % 7) + 7) % 7; const at = new Map(keys.map((k, i) => [k, i])); const since = keys[MOVED_IN];
  let n = 0; const id = (p) => `${p}-y${++n}`;
  /** The last time a day of the year came round, and how long ago. */
  const last = (md, least = 1) => { const y = +today.slice(0, 4); const i = at.get(`${y}-${md}`); return i >= least ? i : at.get(`${y - 1}-${md}`) ?? MOVED_IN; };
  const back = last('07-18', REMEMBERS); const isAway = (i) => i > back && i <= back + 7; const gap = last('10-20', REMEMBERS + 4); const off = last('02-17', REMEMBERS + 2); const loft = last('09-12'); const noon = fromKey(today);

  // The house's own record, and the meters read by hand before it.
  const days = []; const readings = []; const dial = { electricity: 41862, gas: 2914.6, water: 318.2 };
  const read = (i, x = {}) => { for (const [meter, v] of Object.entries(dial)) readings.push({ id: id('rd'), meter, on_date: keys[i], value: meter === 'electricity' ? Math.round(v) : r1(v), unit: meter === 'electricity' ? 'kwh' : 'm3', estimated: !!x.guess && meter !== 'water', new_meter: false, note: x.guess && meter !== 'water' ? 'The supplier\u2019s guess' : x.note ?? null, status: 'active' }); };
  for (let i = MOVED_IN; i >= REMEMBERS; i--) {
    const key = keys[i]; if (i === MOVED_IN) read(i, { note: 'The day we moved in' }); if (i === MOVED_IN - 31) { const true_ = { ...dial }; dial.electricity -= 38; dial.gas -= 11; read(i, { guess: true }); Object.assign(dial, true_); } if (i === FITTED) read(i, { note: 'The day the house got its computer' });
    const d = lived(key, noon - i * DAY, { dow: dow(i), away: isAway(i), snug: i < loft }); if (i > FITTED) { dial.electricity += d.electricity; dial.gas += d.gas / 11.2205; dial.water += d.water / 1000; continue; }
    const silent = i <= gap && i > gap - 4; const down = i <= off && i > off - 2 ? (i === off ? 0.31 : 0.58) : 1; const t = tariffOn(key);
    days.push({ id: `day-${key}`, on_date: key, electricity_kwh: silent ? null : d.electricity, gas_kwh: silent ? null : d.gas, water_l: d.water, cost: silent ? null : r2(d.electricity * t.electricity.unit + t.electricity.standing + d.gas * t.gas.unit + t.gas.standing + d.water * t.water.perLitre + t.water.standing), indoors_c: d.indoors, outdoors_c: d.outdoors, humidity: d.humidity, degree_days: d.cold, data_gb: r2(d.gb * (down < 1 ? down / 3 : 1)), online_share: down, by_use: silent ? null : d.by_use });
  }
  const rates = PRICES.map((p) => ({ id: id('rt'), ...p, confidence: 'quoted', status: 'active' }));

  // Dinners. The plan for the week is in example.js; this is what was.
  const cooked = recipes.filter((r) => !r.tags.includes('breakfast') && !r.tags.includes('baking')); const meals = [];
  for (let i = MOVED_IN - 2; i > 3; i--) {
    const key = keys[i]; if (chance(key, 'noted') < 0.05 && !isAway(i)) continue; const d = dow(i); const x = chance(key, 'dinner'); const late = d === 5 || d === 6; const label = isAway(i) ? 'Away' : x < (late ? 0.2 : 0.05) ? 'Takeaway' : x < (late ? 0.42 : 0.1) ? 'Out' : x < (late ? 0.46 : 0.22) ? 'Leftovers' : null;
    meals.push({ id: id('m'), on_date: key, meal: 'dinner', recipe_id: label ? null : d === 0 && chance(key, 'roast') < 0.4 ? 'roast-chicken' : pick(cooked, key, 'r').id, label, cook: label ? null : chance(key, 'cook') < 0.56 ? 'alex' : 'sam', servings: 2, status: 'cooked' });
  }

  // Money out. Only what has already gone, and never on a day to come.
  const spend = []; const orders = []; const pay = (i, amount, what, shop, category, x = {}) => { if (!(i > 0 && i <= MOVED_IN) || !amount) return; spend.push({ id: id('sp'), on_date: keys[i], amount: r2(amount), what, shop, category, paid_by: null, order_id: null, bill_id: null, source: 'statement', hidden_from: null, status: 'active', ...x }); };
  const who = (...k) => { const c = chance(...k, 'who'); return c < 0.42 ? 'alex' : c < 0.8 ? 'sam' : null; }; const working = (i) => (dow(i) === 0 ? i - 1 : dow(i) === 6 ? i - 2 : i);
  for (let i = MOVED_IN; i > 0; i--) if (dow(i) === 6 && !isAway(i)) { // the big shop, and what was forgotten
    const key = keys[i]; const week = (season(FOOD, key) / 4.35) * between(0.9, 1.1, key, 'food'); const big = between(0.7, 0.82, key, 'big'); pay(i, pence(week * big, key, 'b'), 'Big shop', 'Supermarket', 'groceries');
    const tops = chance(key, 'tops') < 0.45 ? 3 : 2; share(week * (1 - big), tops, `${key}top`).forEach((v, j) => pay(i - 2 - j * 2 + (chance(key, j) < 0.5 ? 1 : 0), v, 'Top-up', j === 1 ? 'Corner shop' : 'Supermarket', 'groceries', { paid_by: who(key, j) }));
  }
  for (let y = +since.slice(0, 4), m = +since.slice(5, 7); `${y}-${String(m).padStart(2, '0')}` <= today.slice(0, 7); m === 12 ? (y += 1, m = 1) : (m += 1)) {
    const mm = `${y}-${String(m).padStart(2, '0')}`; const len = new Date(Date.UTC(y, m, 0)).getUTCDate(); const first = (Date.parse(today) - Date.parse(`${mm}-01`)) / DAY; const on = (d) => first - d + 1;
    const out = meals.filter((x) => x.on_date.startsWith(mm) && (x.label === 'Out' || x.label === 'Takeaway')); share(OUT[m - 1] * 0.88, Math.max(3, out.length), `${mm}out`).forEach((v, j) => { const x = out[j]; pay(x ? at.get(x.on_date) : on(4 + j * 7), v, x ? (x.label === 'Out' ? 'Dinner out' : 'Takeaway') : 'Lunch', x?.label === 'Out' ? pick(['The Anchor', 'Pizza on the Square', 'The Regal bar'], mm, j) : x ? pick(['Tandoori Nights', 'The Golden Chip'], mm, j) : 'Corner Cafe', 'eating_out', { paid_by: who(mm, j, 'out') }); });
    share(OUT[m - 1] * 0.12, 3, `${mm}cafe`).forEach((v, j) => pay(on(3 + j * 9), v, 'Coffee', 'Corner Cafe', 'eating_out', { paid_by: j % 2 ? 'sam' : 'alex' }));
    for (const [kind, year, most, things] of MONEY) { if (!year[m - 1]) continue; const k = year[m - 1] < 45 ? 1 : most; share(year[m - 1], k, `${mm}${kind}`).forEach((v, j) => {
      const i = on(1 + Math.floor(((j + chance(mm, kind, j)) / k) * len)); if (isAway(i)) return; const [what, shop] = things[Math.floor(chance(mm, kind, j, 'w') * things.length)]; const paid_by = who(mm, kind, j);
      if (shop === 'Amazon' && i > 3 && i <= MOVED_IN) { const o = { id: id('or'), shop, label: what, placed_on: keys[i], arrives_on: keys[i - 1 - Math.floor(chance(mm, j, 'van') * 2)], total: v, status: 'arrived' }; orders.push(o); pay(i, v, what, shop, kind, { paid_by, order_id: o.id }); } else pay(i, v, what, shop, kind, { paid_by });
    }); }
  }
  for (const [md, amount, what, shop, category, paid_by = null, hidden_from = null] of ONCE) pay(last(md), amount, what, shop, category, { paid_by, hidden_from });
  share(620, 7, `${keys[back]}trip`).forEach((v, j) => pay(back + 7 - j, v, pick(['Lunch', 'Tickets', 'Dinner', 'Groceries', 'Boat trip'], j, 'trip'), pick(['Harbour Kitchen', 'Island Ferries', 'The Net Loft'], j, 'trips'), 'holidays', { paid_by: j % 2 ? 'sam' : 'alex' }));

  // Each bill as it was paid, at what it was then. A few are still to be seen.
  const april = keys[last('04-01', 0)]; const was = (b, on) => (b.category === 'energy' ? (on < '2027-01-01' ? 136 : b.amount) : on < april && !['insurance', 'maintenance'].includes(b.category) ? b.previous_amount ?? r2(b.amount / 1.05) : b.amount);
  for (const b of bills) for (const on of dueDays(b, since, keys[1])) pay(working(at.get(on)), was(b, on), b.name, b.provider ?? null, 'bills', { bill_id: b.id, paid_by: { 'Mobile, Alex': 'alex', 'Mobile, Sam': 'sam' }[b.name] ?? null });
  const twice = spend.findLast((s) => s.what === 'Window cleaner' && at.get(s.on_date) > 12); if (twice) { const i = at.get(twice.on_date); pay(i - 2, twice.amount, 'Window cleaner, paid twice', twice.shop, 'bills', { bill_id: twice.bill_id }); pay(i - 11, -twice.amount, 'Window cleaner, the second one back', twice.shop, 'bills', { bill_id: twice.bill_id }); }
  const works = WORKS.map(([md, amount, description, vendor]) => ({ id: id('wk'), spent_on: keys[last(md)], amount, description, vendor, confidence: 'actual' }));

  // Jobs, back from the last time each was done. Some weeks slip, and
  // while they were away nothing was done and nothing was counted late.
  const chore_logs = []; for (const c of chores) {
    let i = at.get(c.last_done_on) ?? 0; let k = 0;
    while (i < MOVED_IN - 6) { const key = keys[i]; const month = +key.slice(5, 7); if (!isAway(i) && (!c.months || c.months.includes(month))) chore_logs.push({ id: id('cl'), chore_id: c.id, done_on: key, done_by: c.assigned_to && chance(key, c.id) < 0.85 ? c.assigned_to : chance(key, c.id, 'w') < 0.45 ? 'alex' : 'sam' }); i += Math.max(1, Math.round(c.every_days * between(0.8, month === 12 ? 1.9 : 1.45, c.id, k++))); }
    if (c.every_days > 2 && c.every_days < 12 && !c.months) chore_logs.push({ id: id('cl'), chore_id: c.id, done_on: keys[back + 3], done_by: null, skipped: true });
  }
  // What was kept up, week by week, with a week off here and there.
  const goal_logs = []; const log = (goal_id, i, value) => goal_logs.push({ id: id('gl'), goal_id, on_date: keys[i], value });
  for (let i = 81; i < MOVED_IN - 20; i++) { if (isAway(i)) { if (i % 2) log('walks', i); continue; } const d = dow(i); const flat = chance(keys[i + d], 'flat') < 0.16; if (!flat && [0, 3, 6].includes(d) && chance(keys[i], 'walk') < 0.82) log('walks', i); if (!flat && [2, 4].includes(d) && chance(keys[i], 'gym') < 0.75) log('gym', i); if (chance(keys[i], 'book') < 0.035) log('books', i, 1); }
  return { days, rates, readings, spend, works, orders, meals, chore_logs, goal_logs };
}
