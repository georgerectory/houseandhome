// spend.js - what went out, from the three places that know: what was
// typed or read from a statement, the bills, and the work on the house.
//
// One payment is counted once. A bill counts on the day it fell due until
// the payment itself turns up, and then the payment counts and the bill
// does not. An order counts the day it was placed unless its payment has.
// What a figure rests on goes with it: `paid` really left the account,
// `due` is a bill nobody has seen paid.
import { addDays, daysBetween } from '../kernel/time.js';
import { sure } from './bills.js';
import { within } from './period.js';

/** What money goes on, in the order it is listed. `tint` is its colour in
 *  every chart, whatever is shown beside it. Six is as many as anybody
 *  can tell apart, so they go to what a home spends most on: eating out
 *  and going out share one, and what has none is drawn as the rest. */
export const KINDS_OF_SPEND = [
  ['bills', 'Bills', 1], ['groceries', 'Food shopping', 2], ['eating_out', 'Eating out', 5], ['fun', 'Going out and fun', 5], ['home', 'Things for the home', 3], ['works', 'Work on the house', 0], ['transport', 'Getting about', 6], ['holidays', 'Holidays', 4],
  ['presents', 'Presents', 0], ['clothes', 'Clothes', 0], ['care', 'Health and care', 0], ['pets', 'Pets', 0], ['other', 'Everything else', 0],
].map(([id, name, tint]) => ({ id, name, tint }));
export const kindOf = (id) => KINDS_OF_SPEND.find((k) => k.id === id) ?? KINDS_OF_SPEND.at(-1);

// What a payee's name gives away. Shops people know, then plain words.
const GUESS = [
  ['groceries', /tesco|sainsbury|\basda\b|morrisons|\baldi\b|\blidl\b|ocado|waitrose|co-?op\b|iceland|marks ?& ?spencer|m&s food|supermarket|grocer|butcher|baker|bakery|fishmonger|farm shop|corner shop|\bspar\b/],
  ['bills', /council|energy|octopus|british gas|\bedf\b|e\.?on\b|ovo\b|scottish ?power|water\b|broadband|virgin media|\bsky\b|\bbt\b|vodafone|\bo2\b|\bee\b|\bthree\b|giffgaff|tv licen|insurance|aviva|admiral|direct line|mortgage|\brent\b|dvla|netflix|spotify|disney|amazon prime|icloud|gym|membership/],
  ['transport', /petrol|fuel|diesel|\bshell\b|\bbp\b|\besso\b|texaco|rail|train|\btfl\b|\bbus\b|taxi|uber(?! ?eats)|\bbolt\b|parking|ringgo|justpark|\bmot\b|garage|kwik|halfords|charge ?point|podpoint|toll/],
  ['eating_out', /restaurant|cafe|caf\u00e9|coffee|costa\b|starbucks|pret\b|greggs|mcdonald|\bkfc\b|nando|pizza|deliveroo|just ?eat|uber ?eats|\bpub\b|\binn\b|\barms\b|bistro|kitchen|takeaway|curry|chippy|fish bar/],
  ['holidays', /airbnb|booking\.com|hotel|easyjet|ryanair|jet2|\btui\b|british airways|airline|cottage|campsite|youth hostel|eurostar|ferries|ferry/],
  ['care', /pharmacy|chemist|\bboots\b|superdrug|dentist|dental|optician|specsavers|hairdress|barber|salon|physio|\bspa\b/],
  ['pets', /\bvets?\b|veterinary|pets at home|\bpet\b|kennel|cattery/],
  ['clothes', /\bnext\b|primark|h&m|\bzara\b|uniqlo|clothing|clothes|shoes|clarks|asos|vinted|tk ?maxx|\bgap\b/],
  ['fun', /cinema|odeon|\bvue\b|theatre|ticket|concert|museum|national trust|steam|nintendo|playstation|books?\b|waterstones|bowling|climbing|swim/],
  ['home', /ikea|b ?& ?q|screwfix|toolstation|wickes|homebase|dunelm|john lewis|argos|currys|hobbycraft|garden centre|hardware|timber|travis perkins|furniture|robert dyas/],
  ['presents', /present|gift|florist|flowers|moonpig|card factory|jewell/],
];
/** What a payment was probably for: the same shop's last one, or what its
 *  name gives away. Null when nothing says. */
export function guessKind(words, past = []) { const k = plain(words); const same2 = past.filter((s) => s.status !== 'closed' && k && plain(s.shop ?? s.what) === k).sort((a, b) => (a.on_date < b.on_date ? 1 : -1))[0]; if (same2 && same2.category !== 'other') return same2.category; const low = String(words ?? '').toLowerCase(); return GUESS.find(([, r]) => r.test(low))?.[0] ?? null; }

/** Shops an order of food comes from. Anything else is for the home. */
const FOOD = /supermarket|grocer|tesco|sainsbury|asda|morrisons|aldi|lidl|ocado|waitrose|co-?op|butcher|baker|veg/i;
const open = (r) => r.status !== 'closed' && r.status !== 'cancelled'; const near = (a, b, days) => Math.abs(daysBetween(a, b)) <= days;
const same = (a, b) => Math.abs(a - b) < 0.005; const plain = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Every day a bill has fallen due from `from` to `to`, going back from
 *  the next one. Before it began, or with no day known, there are none. */
export function dueDays(b, from, to) {
  const day = b.due_day ?? (b.next_due_on ? +b.next_due_on.slice(8) : null); const months = { monthly: 1, variable: 1, quarterly: 3, biannual: 6, annual: 12 }[b.cadence ?? 'monthly']; const out = []; const begins = [from, b.starts_on].filter(Boolean).sort().at(-1); const ends = [to, b.ends_on].filter(Boolean).sort()[0];
  if (b.cadence === 'weekly') { if (!b.next_due_on) return []; let k = b.next_due_on; const n = Math.ceil(daysBetween(ends, k) / 7); k = addDays(k, -7 * n); for (; k >= begins; k = addDays(k, -7)) if (k <= ends) out.unshift(k); return out; }
  if (!months || !day || (!b.next_due_on && months > 1)) return out; const anchor = b.next_due_on ?? `${to.slice(0, 8)}01`; const a = +anchor.slice(0, 4) * 12 + +anchor.slice(5, 7) - 1; const end = +ends.slice(0, 4) * 12 + +ends.slice(5, 7) - 1;
  for (let m = a - Math.ceil((a - end) / months) * months, n = 0; n < 600; m -= months, n += 1) { const y = Math.floor(m / 12); const mm = (m % 12) + 1; const k = `${y}-${String(mm).padStart(2, '0')}-${String(Math.min(day, new Date(Date.UTC(y, mm, 0)).getUTCDate())).padStart(2, '0')}`; if (k < begins) break; if (k <= ends && !(b.free_months ?? []).includes(mm)) out.unshift(k); }
  return out;
}

/** Every payment from `from` to `to`, newest first: { id, on, amount,
 *  what, shop, kind, by, is: 'paid' | 'due', sure, from: which list }. */
export function ledger({ spend = [], bills = [], orders = [], works = [] }, from, to) {
  const paid = spend.filter((s) => open(s) && s.on_date >= from && s.on_date <= to).map((s) => ({ id: s.id, on: s.on_date, amount: s.amount, what: s.what, shop: s.shop ?? null, kind: kindOf(s.category).id, by: s.paid_by ?? null, is: 'paid', sure: true, from: 'spend', bill: s.bill_id ?? null }));
  const all = spend.filter(open); const out = [...paid];
  for (const b of bills) {
    if (b.is_active === false && !b.ends_on) continue; if (b.amount === null || b.amount === undefined) continue;
    const mine = all.filter((s) => s.bill_id === b.id); const gap = b.cadence === 'weekly' ? 3 : 12;
    for (const on of dueDays(b, from, to)) if (!mine.some((s) => near(s.on_date, on, gap))) out.push({ id: `${b.id}/${on}`, on, amount: b.amount, what: b.name, shop: b.provider ?? null, kind: 'bills', by: null, is: 'due', sure: sure(b), from: 'bills', bill: b.id });
  }
  for (const o of orders) if (open(o) && o.total > 0 && o.placed_on >= from && o.placed_on <= to && !all.some((s) => s.order_id === o.id || (same(s.amount, o.total) && plain(s.shop ?? s.what).includes(plain(o.shop)) && near(s.on_date, o.placed_on, 6)))) out.push({ id: o.id, on: o.placed_on, amount: o.total, what: o.label ?? 'An order', shop: o.shop, kind: FOOD.test(o.shop ?? '') ? 'groceries' : 'home', by: null, is: 'paid', sure: true, from: 'orders', bill: null });
  for (const w of works) if (w.spent_on >= from && w.spent_on <= to) out.push({ id: w.id, on: w.spent_on, amount: w.amount, what: w.description, shop: w.vendor ?? null, kind: 'works', by: null, is: 'paid', sure: true, from: 'works', bill: null });
  return out.sort((a, b) => (a.on === b.on ? Math.abs(b.amount) - Math.abs(a.amount) : a.on < b.on ? 1 : -1));
}

export const total = (list) => list.reduce((a, x) => a + x.amount, 0);
/** How much of a total is a bill nobody has confirmed. */
export const unsure = (list) => total(list.filter((x) => !x.sure));
/** { kind: amount }, for one stretch. */
export const byKind = (list) => list.reduce((o, x) => { o[x.kind] = (o[x.kind] ?? 0) + x.amount; return o; }, {});
/** One column for each bin, each split by kind. */
export const columns = (list, bins) => bins.map((b) => { const mine = list.filter((x) => x.on >= b.from && x.on <= b.to); return { ...b, parts: byKind(mine), total: total(mine), n: mine.length }; });
/** What moved most between two stretches: [{ kind, now, was, by }]. */
export function moved(now, was) { const a = byKind(now); const b = byKind(was); return [...new Set([...Object.keys(a), ...Object.keys(b)])].map((kind) => ({ kind, now: a[kind] ?? 0, was: b[kind] ?? 0, by: (a[kind] ?? 0) - (b[kind] ?? 0) })).sort((x, y) => Math.abs(y.by) - Math.abs(x.by)); }
/** Who was paid, most first: a name is matched in small letters. */
export function byShop(list) { const m = new Map(); for (const x of list) { const name = x.shop || x.what; const k = plain(name); const r = m.get(k) ?? { name, value: 0, n: 0 }; r.value += x.amount; r.n += 1; m.set(k, r); } return [...m.values()].sort((a, b) => b.value - a.value); }
/** Whether a stretch was written down well enough to compare with. One
 *  with bills alone, because nobody was typing yet, is not. */
export const told = (list) => list.some((x) => x.from === 'spend');
export { within };
