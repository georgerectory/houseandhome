// road-view.test.mjs - what Finding a house says beyond the engine's sums.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEPENDS, LIMIT_RESTS, lacks, bestFit, cashOf, cashRange, certainty, chased, checkpointOf, coverage, dryFrom, evidenceOf, fits, found, howFar, joinedTo, leader, lanes, limitOf, loanAt, misses, moves, nextStep, noWhatIfs, ownFigures, parted, priceOf, queryFor, restingOn, restsOn, routesOf, ruleWords, runIn, saleLanes, scaleFor, sketchOf, spread, stops, thisWeek, verdict, whatIfs, workOut } from '../../app/modules/road/help.js';
import { BEHIND, changedBy, feeds, homeOf, joined, waitsOn } from '../../app/modules/road/links.js';
import { control } from '../../app/engine/road-ahead/page/state.js';

const read = () => JSON.parse(readFileSync(new URL('../../data/fixtures/road-ahead.json', import.meta.url))); const data = read(); const TODAY = data.meta.generated; const w = workOut(data, {}); const list = chased(w, TODAY);
const nothing = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, Array.isArray(v) ? [] : v]));

test('a house whose likely price is over the owner\'s limit does not lead', () => {
  const { lead, clear, before } = leader(list); assert.equal(lead.code, 'L02'); assert.equal(clear, true); assert.deepEqual(before.map((b) => b.code), ['L01']); assert.match(before[0].stops[0].text, /^Likely \u00a348k over your limit$/);
});
test('the owner\'s own limit is used before the sums\', and says whose it is', () => {
  assert.deepEqual(limitOf(w.of('L01')), { at: 262000, yours: true }); assert.equal(limitOf(w.of('L02')).yours, false); assert.equal(limitOf(w.of('G01')), null);
  const p = priceOf(w.of('L01')); assert.equal(p.room, p.limit - p.likely); assert.equal(p.guide.kind, 'Guide'); assert.equal(priceOf(w.of('L04')).guide.kind, 'Asking');
});
test('not knowing is never a stop, a fail or a nought', () => {
  const x = { row: { code: 'X', fits: [] }, rules: [{ pass: null, severity: 'block', rule: 'No leasehold', value: null }], now: null, L: null, fit: null }; assert.deepEqual(stops(x), []); assert.equal(verdict(x), 'Not worked out yet'); assert.equal(priceOf({ ...x, row: {} }).room, null); assert.equal(bestFit(x), null);
  const all = w.rows.flatMap((r) => fits(r).map((f) => [r.row, f])); assert.ok(all.some(([row, f]) => !row.fits.some(([c]) => c === f.road) && f.yours === null)); assert.ok(all.every(([row, f]) => f.yours === (row.fits.find(([c]) => c === f.road)?.[1] ?? null)));
});
test('a rule with no figure written down cannot be broken', () => {
  const d = read(); d.variables.find((v) => v.key === 'rules.house1_max_minutes').value = null; const x = workOut(d, {}); assert.ok(x.rows.every((r) => r.rules.every((c) => c.value !== null || c.pass !== false || !/this many/.test(c.rule))));
});
test('what is known is counted, and what is not is named', () => {
  const c = coverage(w.of('L02').row, data.comparables); assert.equal(c.known + c.not.length, c.of); assert.ok(c.not.includes('plot')); assert.equal(coverage({ beds: 0 }).known, 1);
});
test('rules read as sentences', () => {
  assert.equal(ruleWords({ rule: 'House 1 has at least this many bedrooms as found', value: 1 }), 'House 1 has at least 1 bedroom as found'); assert.equal(ruleWords({ rule: 'No leasehold', value: null }), 'No leasehold');
});
test('every price fits the scale, and the scale ends on round figures', () => {
  const prices = list.map((s) => priceOf(s.x)); const s = scaleFor(prices); for (const p of prices) for (const v of [p.guide.at, p.likely, p.limit]) assert.ok(s.at(v) > 0 && s.at(v) < 1); assert.equal(s.lo % 50000, 0); assert.equal(s.hi % 50000, 0); assert.equal(scaleFor([{ guide: null, likely: null, limit: null }]), null);
});
test('the run in ends at the sale, and says what is late', () => {
  const r = runIn(data.pipeline, 'L02', TODAY); assert.equal(r.next.step_key, 't-21'); assert.equal(r.days, 21); assert.equal(r.steps.find((s) => s.sale).x, 1); assert.ok(r.steps.at(-1).x > 1); assert.equal(r.late, 0);
  const later = runIn(data.pipeline, 'L02', '2026-10-08'); assert.equal(later.late, 2); assert.ok(later.today > 0 && later.today < 1); assert.equal(runIn(data.pipeline, 'nobody', TODAY), null);
});
test('this week holds seven days and names the houses, not the lots', () => {
  const week = thisWeek(data, TODAY); assert.ok(week.soon.length && week.soon.every((i) => i.on >= TODAY && i.on <= '2026-10-07')); assert.ok(week.then.on > '2026-10-07'); assert.ok(week.soon.some((i) => i.title === 'Viewing' && /Mill House/.test(i.sub))); assert.ok(week.soon.every((i) => !/lot \d/.test(i.title)));
  assert.deepEqual(thisWeek(nothing, TODAY), { soon: [], then: null }); assert.equal(parted({ what: 'Brook Hall: Auction', lots: [], notes: null, status: 'scheduled' }).title, 'Brook Hall: auction');
});
test('a what-if lives in the address, leaves when put back, and changes nothing stored', () => {
  const before = JSON.stringify(data); const x = workOut(data, { s: 'promotion', rise: '9000', tab: 'roads' }); assert.equal(x.asked, true); assert.deepEqual(x.changes.map((c) => c.control.id), ['rise']); assert.equal(JSON.stringify(data), before); assert.equal(whatIfs({ s: 'promotion', rise: '9000', tab: 'roads' }), 's=promotion&rise=9000'); assert.ok(Object.values(noWhatIfs()).every((v) => v === null));
  const rise = control('rise'); assert.deepEqual(queryFor(rise, w.current.rise, w.current), { rise: null }); assert.equal(queryFor(rise, 9000, w.current).rise, '9000'); assert.equal(w.asked, false);
  const up = x.runs().find((r) => r.road.code === 'H1').head.forever_today; assert.ok(up > w.runs().find((r) => r.road.code === 'H1').head.forever_today); assert.equal(x.plainRuns().find((r) => r.road.code === 'H1').head.forever_today, w.runs().find((r) => r.road.code === 'H1').head.forever_today);
});
test('roads: every stretch follows the last, and the spread holds the road\'s own figure', () => {
  const c = lanes(w); assert.equal(c.lanes.length, 5); for (const l of c.lanes) { l.phases.reduce((at, p) => { assert.ok(Math.abs(p.a - at) < 1e-9 && p.b > p.a); return p.b; }, 0); const s = spread(w, l.code); assert.ok(s.lo <= l.head.forever_today && l.head.forever_today <= s.hi); }
});
test('cash is gone the first month it is below nothing, not the worst one', () => {
  assert.equal(dryFrom([['2029-01', 5], ['2029-02', -1], ['2029-03', -9]]), '2029-02'); assert.equal(dryFrom([['2029-01', 0]]), null); for (const r of w.runs()) { const at = dryFrom(r.result.trace); assert.equal(at !== null, r.head.min_cash < 0, r.road.code); if (at) assert.ok(at <= r.head.min_cash_when); }
});
test('the loan sits beside the mortgage in principle, with the gap', () => {
  const l = loanAt(310000, w.base); assert.equal(l.mip, 262000); assert.equal(l.over, Math.max(0, l.loan - l.mip)); assert.equal(loanAt(null, w.base), null);
});
test('each auction house has a line, a sale joined to the catalogue before it', () => {
  const c = saleLanes(data, TODAY); assert.equal(c.lanes.length, 3); const clover = c.lanes.find((l) => l.name === 'Clover Auctions'); assert.equal(clover.marks.filter((m) => m.kind === 'auction').length, 2); assert.equal(clover.spans.length, 1); for (const l of c.lanes) for (const s of l.spans) assert.ok(s.b > s.a); assert.equal(saleLanes(nothing, TODAY), null);
});
test('ways to live until the next home, or what they are waiting on', () => {
  const r = routesOf(data.variables); assert.deepEqual(r.names, ['Rent', 'Buy and sell on']); assert.equal(r.targets.length, 2); assert.ok(r.targets.every((t) => t.each.length === 2)); assert.equal(routesOf([]), null);
});
test('codes are said as names', () => {
  assert.equal(moves(['H2 forever budget'], data.roads, data.register), 'the forever home on Distant sprint'); assert.equal(moves(data.roads.map((r) => `${r.code} forever budget`), data.roads, data.register), 'the forever home on every road'); assert.equal(moves(['L03 walk-away'], data.roads, data.register), 'the limit on The Old Forge');
});
test('a house is drawn from its listing, and dashed where the listing is silent', () => {
  assert.deepEqual(sketchOf({ property_type: '3-bed detached bungalow', beds: 3 }), { kind: 'low', windows: 3 }); assert.equal(sketchOf({ property_type: 'End-of-terrace house', beds: null }).kind, 'semi'); assert.deepEqual(sketchOf({ property_type: null, beds: null }), { kind: 'unknown', windows: null }); assert.equal(sketchOf({ property_type: '6-bed villa', beds: 9 }).windows, 5);
});
test('found by a word of the name, the place or the code', () => { assert.deepEqual(found(w.rows, 'mill ash').map((x) => x.row.code), ['L01']); assert.equal(found(w.rows, '').length, w.rows.length); assert.deepEqual(found(w.rows, 'nowhere'), []); });
test('an empty database is empty, not broken', () => {
  const e = workOut({ ...nothing, scenarios: [] }, {}); assert.ok(e.missing.length > 0); assert.deepEqual(chased(e, TODAY), []); assert.equal(leader([]), null); assert.equal(lanes(e), null); assert.deepEqual(e.runs(), []);
});
test('houses without the figures still show, saying nothing is worked out', () => {
  const e = workOut({ ...data, variables: [] }, {}); assert.equal(e.rows.length, data.register.length); const l = chased(e, TODAY); assert.ok(l.length > 0 && l.every((s) => s.x.now === null && !s.stops.length)); assert.equal(leader(l).clear, false);
});
test('what an answer rests on is counted exactly, and the house\'s own figures are said apart', () => {
  const count = (keys) => restingOn(keys, w.labels).length; assert.equal(count(DEPENDS.verdict), 15); assert.equal(count(LIMIT_RESTS), 12); assert.equal(count(DEPENDS.walk_away), 11); assert.equal(count(DEPENDS.forever_budget), 51);
  assert.equal(restsOn(DEPENDS.verdict, w.labels, { own: [w.of('L02').row] }), 'None of the 15 figures behind it that apply to every house is confirmed, nor are this house\'s own price, value and work.');
  const sure = { ...w.labels, 'ceiling.hard': { ...w.labels['ceiling.hard'], confidence: 'confirmed' } }; assert.match(restsOn(DEPENDS.verdict, sure), /^1 of the 15 figures .* is confirmed\.$/);
  const guess = { ...w.labels, 'ceiling.hard': { ...w.labels['ceiling.hard'], confidence: 'researched' } }; assert.match(restsOn(DEPENDS.verdict, guess), /^None/); assert.match(restsOn(['a'], { a: { confidence: 'actual' } }, { who: 'road' }), /^All of the 1 figure behind it that applies to every road/);
  // Worked out from two others, so nobody could confirm it; set by hand, it counts.
  assert.equal(restingOn(DEPENDS.forever_budget, { ...w.labels, 'mortgage.house1_max_multiple': { value: 5 } }).length, 52);
  assert.deepEqual(ownFigures(w.of('G01')), []); assert.equal(ownFigures(w.of('L03')).find((f) => f.name === 'Likely to go for').now, '\u00a3350k'); assert.equal(restingOn(['nowhere'], {})[0].now, 'Not known');
});
test('profit at its best, and what the owner\'s own price leaves', () => {
  assert.equal(w.of('L02').now.profit_opt_hi, 121000); const j = w.of('L03').now.judgement; assert.equal(j.walk_away, 520250); assert.equal(j.bid_limit, 360000); assert.equal(Math.round(j.profit_opt / 1000), 26); assert.equal(Math.round(j.cash_left / 1000), -12);
});
test('a rule missed is said in words and kept by its code, and the next step by its day', () => {
  assert.deepEqual(misses(w.of('L06')), [{ code: 'RV-3', text: 'Misses a rule: House 1 has at least 2 bedrooms as found' }]); assert.deepEqual(misses(w.of('L02')), []);
  const step = { next_step: { step: 'Viewing: bring a torch', due_on: '2026-10-07' }, auction_on: '2026-10-21' }; assert.equal(nextStep(step, TODAY), 'Viewing, Wed 7 Oct'); assert.equal(nextStep(step, '2026-10-07'), 'Viewing, today'); assert.match(nextStep(step, '2026-10-08'), /^Viewing, was due Wed 7 Oct$/); assert.equal(nextStep({ next_step: null }, TODAY), null);
});
test('below zero from, and lowest in, are two months on one scale', () => {
  const runs = w.runs(); const r = runs.find((x) => x.road.code === 'GE'); const c = cashOf(r); assert.equal(c.below, '2029-03'); assert.equal(c.when, '2032-03'); assert.ok(c.low < 0);
  const range = cashRange(runs); assert.equal(Math.round(range.lo / 1000) * 1000, Math.min(...runs.map((x) => x.head.min_cash))); for (const x of runs) for (const [, v] of x.result.trace) assert.ok(v >= range.lo && v <= range.hi); assert.deepEqual(cashRange([{ result: { trace: [['2027-01', 5]] } }]), { lo: 0, hi: 5 }); assert.equal(cashRange([]), null);
  assert.deepEqual([true, false, null].map((near) => howFar({ near })), ['Near home', 'Further away', null]);
});
test('a decision says how sure it is, on what, and when it is looked at again', () => {
  assert.deepEqual(['H', 'M', 'L', null].map(certainty), ['High', 'Medium', 'Low', null]); assert.equal(evidenceOf('STATED'), 'you said it'); assert.equal(evidenceOf(null), null);
  assert.equal(checkpointOf('CP1', data.next, TODAY), 'Mon 30 Nov, the broker has answered (CP1)'); assert.equal(checkpointOf('CP1', [], TODAY), 'CP1, no date'); assert.equal(checkpointOf(null, data.next, TODAY), null);
});
test('a figure names every sum it feeds, and the words find exactly those', () => {
  const fed = feeds(data); const of = (key) => fed.get(key).map((f) => f.text); const under = (sum) => data.variables.filter((v) => of(v.key).includes(BEHIND[sum]) || of(v.key).some((f) => f.includes(BEHIND[sum]))).map((v) => v.key).sort();
  assert.deepEqual(under('house'), [...DEPENDS.verdict].sort()); assert.deepEqual(under('road'), restingOn(DEPENDS.forever_budget, w.labels).map((f) => f.key).sort()); assert.ok(under('offer').includes('mortgage.rate') && !under('offer').includes('verdict.strong'));
  assert.deepEqual(of('ceiling.hard'), ['the limit and answer on every house']); assert.deepEqual(of('rules.house1_min_beds'), ['rule RV-3']); assert.deepEqual(of('counterfactual.rent'), []); assert.equal(fed.size, data.variables.length);
});
test('a decision leads to what it changed, and never by half a code', () => {
  assert.deepEqual(changedBy('D-03', data).map((c) => c.text), ['rule RV-2']); assert.deepEqual(changedBy('D-07', data), []);
  const d = read(); d.changes[0].why = 'Decided in D-04'; d.variables[0].source = 'D-041, not this one'; d.signals[0].links = [{ type: 'decision', code: 'D-04', reads: 'Settles' }]; assert.deepEqual(changedBy('D-04', d).map((c) => [c.text, c.more.see]), [['the figure Take-home pay today', 'figures'], ['your words', 'words']]);
  const cp = data.next.find((n) => n.title.startsWith('CP1:')); assert.equal(waitsOn(cp.title, data.decisions)?.checkpoint, 'CP1'); assert.equal(waitsOn('Dentist', data.decisions), null);
});
test('everything named has a home on this screen, or none is offered', () => {
  for (const s of data.signals) for (const l of joined(s, data)) assert.ok(l.path || l.more, `${s.code} ${l.type}`); assert.equal(joinedTo(data.signals.find((s) => s.code === 'S-02'), data)[0].name, 'House 1 is within this many minutes of home (75 minutes)');
  assert.deepEqual(homeOf('listing', 'L03'), { path: 'L03' }); assert.equal(homeOf('evidence', 'E01', data).path, 'L01'); assert.equal(homeOf('evidence', 'gone', data), null); assert.equal(homeOf('something else', 'X'), null); for (const c of data.changes) assert.ok(homeOf(c.entity_type, c.code));
});
test('a figure only the roads need stops the roads, not the houses', () => {
  const w = workOut({ ...data, variables: data.variables.filter((v) => v.key !== 'cash.start_cash') }, {});
  assert.deepEqual(w.missing, []); assert.ok(w.rows.some((x) => x.L)); assert.deepEqual(lacks(w.roadsMissing), ['Cash at the model start']); assert.deepEqual(w.runs(), []); assert.deepEqual(w.heads(), []);
});
