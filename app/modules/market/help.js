// help.js - what the Second-hand screens say, worked out from the rows.
//
// Every sum and every rule is the engine's (app/engine/marketplace*),
// which the database is held equal to. What is here is order and words:
// which kind comes first, what a price means to somebody holding the
// thing, and who a find is waiting for. Pure: rows in, plain values out.
import { band, grade, unseenChecks, offerRange, tripWorth, sellerMessage, huntQueue, canBuyNow, alertsToSet, sweepsDue, ledgerTotals, lessons, EVIDENCE_MIN } from '../../engine/marketplace.js';

const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** Whole pounds without pence, so a ladder reads 5, 12, 25. */
export const pounds = (v) => { const n = num(v); if (n === null || Number.isNaN(n)) return 'Not known'; const whole = Math.abs(n - Math.round(n)) < 0.005; return `${n < 0 ? '-' : ''}\u00a3${Math.abs(n).toLocaleString('en-GB', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 })}`; };
/** A ladder is trusted when sold prices stand behind it (the engine's own
 *  rule), not when somebody has nodded at it. */
export const isSet = (p) => ['researched', 'quoted', 'confirmed', 'actual'].includes(p?.price_confidence);
export const about = (p, v) => `${isSet(p) ? '' : 'about '}${pounds(v)}`;

export const LIVE = new Set(['spotted', 'messaged', 'offered', 'agreed']);
export const WHEN = { day_one: 'First night', first_month: 'First month', first_year: 'First year', opportunistic: 'If one turns up' };
export const BAND = { steal: 'A steal', good: 'A good price', fair: 'The going rate', high: 'Too much', over: 'Far too much' };
export const GRADE = { A: 'Sound, and a better one', B: 'Sound', C: 'Not proven', X: 'A no' };
export const HOW = { photo: 'In the photos', ask_seller: 'Ask the seller', in_hand: 'In your hands' };
export const TYPES = { seating: 'Seats', tables: 'Tables', storage: 'Storage', beds: 'Beds', lighting: 'Lamps', mirrors_art: 'Mirrors and pictures', textiles: 'Rugs and cloth', kitchen_dining: 'Kitchen', hearth: 'Hearth', hardware: 'Fittings', garden: 'Garden', decorative: 'Ornament', other: 'Other' };

// --- The price line ----------------------------------------------------
/** The four stretches of the line. A step nobody has priced is left out,
 *  so the line never shows a figure there is none for. */
export function zones(p) {
  const [steal, good, fair, max] = ['price_steal', 'price_good', 'price_fair', 'price_max'].map((k) => num(p?.[k])); if (fair === null) return [];
  const out = []; let from = 0; for (const [id, label, to] of [['steal', 'Steal', steal], ['good', 'Good', good], ['fair', 'Fair', fair]]) if (to !== null) { out.push({ id, label, from, to }); from = to; }
  return [...out, { id: 'over', label: 'Too much', from: fair, to: max !== null && max > fair ? max : fair * 1.5, open: true, top: max !== null && max > fair ? max : null }];
}
/** Where a price falls along it, 0 to 1. Each stretch is drawn the same
 *  length, because the steps are what a reader needs and not the gaps. */
export function along(unit, list) {
  if (unit === null || !list.length) return null; const i = list.findIndex((z) => unit <= z.to); if (i < 0) return 1; const z = list[i];
  return (i + (z.to > z.from ? Math.max(0, (unit - z.from) / (z.to - z.from)) : 1)) / list.length;
}
/** What a hand typed, as pounds. Nothing sensible is nothing. */
export const typed = (s) => { const t = String(s ?? '').replace(/[\u00a3,\s]/g, ''); return /^\d{1,6}(\.\d{0,2})?$/.test(t) ? Number(t) : null; };

// --- Everything, once --------------------------------------------------
const by = (list, key) => { const m = new Map(); for (const r of list ?? []) m.set(r[key], [...(m.get(r[key]) ?? []), r]); return m; };
/** Until there is a house nothing is urgent, so the good price is the
 *  most to pay. A thing for the first night may cost a fair one. */
const patient = (kind, state) => !(state !== 'none' && kind?.tier === 'day_one');
const CARE = (c) => (c.must_pass ? 0 : c.distinction ? 1 : 2);

export function model(d, now) {
  const today = d.meta?.today ?? now; const state = d.house_state ?? 'none'; const rows = (d.mp_board ?? []).filter((b) => b.status !== 'dropped' && b.status !== 'idea');
  const queue = huntQueue(rows, state, today); const place = new Map(queue.map((q) => [q.id, q])); const checks = by((d.mp_checks ?? []).filter((c) => (c.status ?? 'active') === 'active'), 'profile_id'); const makers = d.mp_makers ?? []; const seen = new Map((d.mp_price_evidence ?? []).map((e) => [e.profile_id, e])); const review = by(d.mp_threshold_review, 'profile_id');
  const kinds = rows.map((b) => {
    const q = place.get(b.id); const own = [...(checks.get(b.id) ?? [])].sort((x, y) => CARE(x) - CARE(y) || (x.sort_order ?? 100) - (y.sort_order ?? 100));
    const gate = canBuyNow(b, state);
    return { ...b, rank: q?.queue_rank ?? null, saving: q?.saving_vs_new ?? 0, weeks: q?.weeks_hunted ?? null, fallbackFrom: b.tier === 'day_one' ? q?.fallback_from ?? null : null, fallbackDue: !!q?.fallback_due, early: gate.can ? null : gate.why,
      // The engine's first reason is the tier, which the screen says itself.
      reasons: (q?.reasons ?? []).slice(1).filter((r) => r !== gate.why), standing: q ? (gate.can ? 'wanted' : 'early') : Number(b.wanted_qty) > 0 && Number(b.qty_outstanding) === 0 ? 'have' : 'none',
      left: Number(b.qty_outstanding), checks: own, makers: makers.filter((k) => k.category === b.category), evidence: seen.get(b.id) ?? null, review: review.get(b.id) ?? [] };
  }).sort((a, b) => (a.rank ?? 1e6) - (b.rank ?? 1e6) || Number(b.standing === 'have') - Number(a.standing === 'have') || a.name.localeCompare(b.name));
  const kindOf = new Map(kinds.map((k) => [k.id, k])); const finds = (d.mp_find_ledger ?? []).map((l) => readFind(l, kindOf.get(l.profile_id) ?? null, state, d.mp_brief));
  const verdicts = { buy: 0, offer: 1, watch: 2 }; const who = ['you', 'seller', 'house', 'claude', 'time']; const live = finds.filter((f) => LIVE.has(f.status) && f.verdict !== 'pass').sort((a, b) => who.indexOf(a.waits.who) - who.indexOf(b.waits.who) || (verdicts[a.verdict] ?? 3) - (verdicts[b.verdict] ?? 3) || String(b.seen_on).localeCompare(String(a.seen_on)));
  const bought = finds.filter((f) => f.status === 'bought').sort((a, b) => String(b.bought_on).localeCompare(String(a.bought_on))); const alerts = alertsToSet(queue.map((q) => ({ ...q, profile_id: q.id })), d.mp_searches ?? []);
  // A stand-in was paid for, so it is in what was spent. What it "saved"
  // against the real thing is not a saving, so it is not in that.
  const all = ledgerTotals(finds, d.mp_totals ?? []); const real = ledgerTotals(finds.filter((f) => !f.is_placeholder), d.mp_totals ?? []);
  return { today, state, brief: d.mp_brief ?? null, kinds, due: kinds.filter((k) => k.fallbackDue), finds, live, bought: bought.filter((f) => !f.is_placeholder), standins: bought.filter((f) => f.is_placeholder), down: finds.filter((f) => f.status !== 'bought' && (f.verdict === 'pass' || f.status === 'passed' || f.status === 'lost')),
    makers, grounds: d.mp_grounds ?? [], alerts, sweeps: sweepsDue(d.mp_searches ?? [], today), lessons: lessons(finds, d.mp_grounds ?? []), review: d.mp_threshold_review ?? [], totals: d.mp_totals ?? [], newBuys: d.mp_new_buys ?? [], position: d.mp_budget_position ?? null, beside: d.mp_budget_vs_benchmarks ?? [],
    money: { spent: all.spent, left: all.to_find_good, sure: all.trusted, guess: all.unconfirmed_share, saved: real.saved_vs_new, under: real.saved_vs_fair, n: real.purchases, paid: all.purchases } };
}

/** One listing: the ledger's row, with the offer, the trip, the words to
 *  send and who it is waiting for. */
function readFind(l, kind, state, brief) {
  const calm = patient(kind, state); const offer = kind ? offerRange(l, { patient: calm }) : null; const acting = l.verdict_stands === false ? 'watch' : l.verdict; const open = num(l.opening_offer) ?? offer?.open ?? null; const stop = num(l.max_offer) ?? offer?.stop ?? null; const count = Number(l.quantity ?? 1);
  const trip = l.distance_miles == null ? null : tripWorth({ fair: l.price_fair == null ? null : Number(l.price_fair) * count, price: l.status === 'bought' ? l.paid : open ?? l.asking_price, roundTripMiles: Number(l.distance_miles) * 2, costPerMile: Number(brief?.cost_per_mile ?? 0.45) });
  const f = { ...l, kind, acting, open, stop, trip, count, unseen: l.unseen_checks ?? [] };
  const ask = kind && (l.status === 'spotted' || l.status === 'messaged') && l.verdict && l.verdict !== 'pass'; const how = acting === 'buy' ? 'accept' : acting === 'offer' ? 'offer' : 'ask';
  const waits = waiting(f, kind); const mine = waits.who === 'you' || (l.status === 'messaged' && how !== 'ask');
  // Words to send only when it is ours to send them: not for a thing that
  // waits for the house, nor to somebody who has already been asked.
  return { ...f, waits, message: ask && mine ? sellerMessage(l, how, { patient: calm }) : null };
}

/** Whose move it is, and what the move is. */
export function waiting(f, kind) {
  const n = f.unseen.length; const checks = plural(n, 'check'); const have = kind && kind.standing === 'have' ? ' You already have what you wanted.' : ''; const to = (who, text) => ({ who, text: `${text}${have}` });
  if (f.status === 'agreed') return to('you', n ? `Collect it. ${checks} at the door first.` : 'Collect it.');
  if (f.status === 'offered') return to('seller', f.open === null ? 'An answer to the offer.' : `An answer to ${pounds(f.open)}.`);
  if (f.status === 'messaged') return to('seller', 'A reply.');
  if (!kind) return to('claude', 'What it is, and what one is worth.');
  if (f.verdict_stands === false) return to('you', n ? `A check before it is worth buying. ${f.unseen[0].question}` : 'Another look. What was said of it no longer holds.');
  if (f.acting === 'buy' && kind.early && f.price_band !== 'steal') return to('house', kind.early);
  if (f.acting === 'buy') return to('you', `Go and see it. Pay ${pounds(f.asking_price)}${n ? ` if ${checks} ${n === 1 ? 'passes' : 'pass'}` : ''}${kind.early ? ', and only with somewhere dry to keep it' : ''}.`);
  if (f.acting === 'offer') return to('you', `Offer ${pounds(f.open)}, stop at ${pounds(f.stop)}.`);
  if (n) return to('you', `${checks[0].toUpperCase()}${checks.slice(1)} to settle.`);
  return to('time', f.price_good == null ? 'A better price.' : `A better price: ${pounds(f.price_good)} or less.`);
}
export const WHO = { you: 'Your move', seller: 'With the seller', house: 'Waiting on the house', claude: 'With Claude', time: 'Worth waiting for' };

// --- Standing in front of one ------------------------------------------
/**
 * What to do about the one in front of you: `price` for the lot, `count`
 * in it, `answers` as { checkKey: 'pass' | 'fail' } and the maker whose
 * mark was seen. The band, the grade and the offer are the engine's;
 * `own` is where a find was already told to open and stop.
 */
export function judge({ kind, price, count = 1, answers = {}, maker = null, state = 'none', own = null }) {
  const said = Object.fromEntries(Object.entries(answers).map(([k, answer]) => [k, { answer }])); const unit = price === null ? null : Math.round((price / count) * 100) / 100; const b = band(unit, kind); const g = grade(kind.checks, said, maker); const open = unseenChecks(kind.checks, said); const must = kind.checks.filter((c) => c.must_pass).length;
  const rule = offerRange({ ...kind, quantity: count, asking_price: price, price_band: b }, { patient: patient(kind, state) }); const offer = rule?.kind === 'offer' && own ? { ...rule, open: own.open ?? rule.open, stop: own.stop ?? rule.stop } : rule;
  const proof = !must ? 'Nothing to check it by yet, so nothing is proven.' : g.grade === 'X' ? (maker?.standing === 'avoid' ? `${maker.name} is a maker to avoid.` : `It fails on ${plural(g.reasons.length, 'check')}.`) : open.length === must ? `${plural(must, 'check')} to do.` : open.length ? `${open.length} of ${plural(must, 'check')} still to do.` : g.grade === 'A' ? 'Passes, and it is one of the better ones.' : 'Passes every check.';
  const out = (act, head, text) => ({ act, head, text, unit, band: b, grade: g.grade, open, offer, proof });
  if (g.grade === 'X') return out('leave', 'Leave it', proof); if (price === null) return out(null, null, null); if (b === null) return out(null, 'No prices to judge it by yet', null);
  if (kind.standing === 'have' || kind.standing === 'none') return out('have', BAND[b], kind.standing === 'have' ? 'You already have what you wanted.' : 'None wanted.');
  if (kind.early && !(b === 'steal' && kind.buy_window === 'from_exchange')) return out('early', BAND[b], `Too early to buy. ${kind.early}`);
  if (offer?.kind === 'accept') return out(open.length || !must ? 'check' : 'pay', BAND[b], `${open.length || !must ? `Worth the ${pounds(price)} if it is sound` : `Pay the ${pounds(price)} and take it today`}${kind.early ? ', and only with somewhere dry to keep it' : ''}.`);
  return out('offer', BAND[b], `Offer ${pounds(offer.open)}. Stop at ${pounds(offer.stop)}.`);
}

/** What was looked at, in words to paste to Claude, who keeps it. */
export function forClaude({ name, kind, price, count, answers, maker, j }) {
  const checks = kind.checks.filter((c) => answers[c.key]).map((c) => `- ${c.question} ${answers[c.key] === 'pass' ? 'Passes' : 'Fails'}.`);
  return [`Second-hand: ${name}${count > 1 ? `, ${count} of them` : ''}, ${price === null ? 'no price yet' : `asking ${pounds(price)}`}.`, ...checks, maker && `- Mark seen: ${maker.name}.`, j.open.length ? `Not checked: ${j.open.map((c) => c.question).join(' ')}` : null].filter(Boolean).join('\n');
}

/** What the ladder rests on: how many sold prices, how old, and that an
 *  asking price was not counted. */
export function rests(kind, day) {
  const e = kind.evidence; const n = e?.sold_n ?? 0; const when = kind.captured_on ? `Set ${day(kind.captured_on)}${e?.is_stale ? ', over a year ago' : ''}.` : 'Nobody wrote down when it was set.';
  const now = kind.review.find((r) => r.threshold === 'good');
  const sold = n === 0 ? 'No sold prices behind it yet, so it is an estimate.' : n < EVIDENCE_MIN ? `Only ${plural(n, 'sold price')} from the last two years behind it.` : now ? `${n} sold prices from the last two years now put good nearer ${pounds(now.implied)}.` : `${n} sold prices from the last two years behind it.`;
  return { sold, when, asking: e?.asking_n ? `${plural(e.asking_n, 'asking price')} seen, and not counted: anybody can ask.` : null };
}
/** The steps the sold prices now dispute, side by side. */
export const disputed = (kind) => (kind.review.length ? ['steal', 'good', 'fair', 'max'].map((t) => ({ t, set: num(kind[`price_${t}`]), sold: num(kind.evidence?.[`implied_${t}`]) })).filter((r) => r.set !== null && r.sold !== null && r.t !== 'max') : []);

// --- Finding it --------------------------------------------------------
const tidy = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, ' ');
/** By name, by how sellers misspell it, by what it is, or by a maker. */
export function seek(q, m) {
  const words = tidy(q).split(' ').filter(Boolean); if (!words.length) return null; const has = (...parts) => { const t = parts.flat().map(tidy).join(' '); return words.every((w) => t.includes(w)); };
  return { kinds: m.kinds.filter((k) => has(k.name, k.keywords ?? [], k.misspellings ?? [], TYPES[k.category] ?? '')), makers: m.makers.filter((k) => has(k.name, k.aliases ?? [])), finds: m.finds.filter((f) => LIVE.has(f.status) && f.verdict !== 'pass' && has(f.title)) };
}

/** What a purchase saved, with the fetching counted. A stand-in is not
 *  the thing that was wanted, so it saved nothing. */
export function savings(f) {
  if (f.is_placeholder) return []; const side = (v, what) => { const n = num(v); return n === null ? null : `${pounds(Math.abs(Math.round(n)))} ${n >= 0 ? 'under' : 'over'} ${what}`; };
  return [side(f.saved_vs_fair, 'the going rate'), side(f.saved_vs_new, 'new')].filter(Boolean);
}

// --- Beside what others spend ------------------------------------------
/** Ours is more than every published figure it can be held against. */
export const overAll = (rows) => { const r = rows.filter((x) => x.ratio != null); return r.length > 0 && r.every((x) => x.position === 'above'); };
const COVERS = { furniture: 'furniture only', furnishing: 'everything in it', furnishing_and_decorating: 'decorating as well' };
/** Each published figure and ours for the same ground, on one scale. */
export function besides(rows) {
  const top = Math.max(1, ...rows.flatMap((r) => [r.amount_low, r.amount_mid, r.amount_high, r.ours_good].map(num).filter((v) => v !== null))); const at = (v) => (v === null ? null : v / top);
  return rows.map((r) => { const [low, mid, high, ours] = [r.amount_low, r.amount_mid, r.amount_high, r.ours_good].map(num); return { key: r.key, label: r.label, home: r.home, year: r.published_on ? String(r.published_on).slice(0, 4) : null, covers: COVERS[r.covers] ?? r.covers, position: r.position, ours, theirs: low !== null && high !== null ? `${pounds(low)} to ${pounds(high)}` : pounds(mid ?? low ?? high), a: at(low ?? mid ?? high), b: at(high ?? mid ?? low), us: at(ours) }; });
}
