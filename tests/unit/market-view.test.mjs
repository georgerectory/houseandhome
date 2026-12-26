// market-view.test.mjs - what the Second-hand screen tells somebody
// standing in front of a thing. The engine's own rules are tested in
// marketplace.test.mjs; this is the order, the words and the line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { along, besides, disputed, forClaude, judge, model, overAll, pounds, rests, savings, seek, typed, waiting, zones } from '../../app/modules/market/help.js';
import { SHAPE, shapeOf } from '../../app/modules/market/drawn.js';

const demo = JSON.parse(readFileSync(new URL('../../data/fixtures/marketplace.json', import.meta.url), 'utf8')); const m = model(demo, '2026-06-01'); const kind = (k) => m.kinds.find((x) => x.key === k); const find = (t) => m.finds.find((f) => f.title.startsWith(t));
const P = { price_steal: 40, price_good: 80, price_fair: 130, price_max: 200 };

test('a wait that has gone on long enough says so, with what to do instead, and only once there is a house', () => {
  assert.equal(m.due.length, 0); assert.equal(kind('sofa').weeks, 13); assert.equal(kind('sofa').fallbackFrom, '2026-04-26'); const sold = model({ ...demo, house_state: 'exchanged' }, '2026-06-01'); assert.deepEqual(sold.due.map((k) => k.key).sort(), ['lamps', 'sofa']); for (const k of sold.due) assert.ok(k.fallback && k.weeks > 0);
});
test('a purchase says what it saved, and a stand-in saved nothing', () => {
  assert.deepEqual(savings(find('Pine chest')), ['\u00a355 under the going rate', '\u00a3575 under new']); assert.deepEqual(savings(find('Small wool rug')), []); assert.deepEqual(savings({ saved_vs_fair: -5, saved_vs_new: null }), ['\u00a35 over the going rate']);
});
test('only when ours is above every published figure is that said', () => { const r = (position, ratio = 1) => ({ position, ratio }); assert.ok(overAll([r('above'), r('above')])); assert.ok(!overAll([r('above'), r('within')])); assert.ok(!overAll([r('above', null)])); assert.ok(!overAll([])); });
test('a price falls where the steps say it does', () => {
  const z = zones(P); assert.deepEqual(z.map((x) => x.id), ['steal', 'good', 'fair', 'over']); assert.equal(along(40, z), 0.25); assert.equal(along(60, z), 0.375); assert.equal(along(80, z), 0.5); assert.equal(along(130, z), 0.75); assert.equal(along(165, z), 0.875); assert.equal(along(5000, z), 1); assert.equal(along(0, z), 0); assert.equal(along(null, z), null);
  assert.deepEqual(zones({ price_good: 80, price_fair: 130 }).map((x) => [x.id, x.from, x.to]), [['good', 0, 80], ['fair', 80, 130], ['over', 130, 195]]); assert.deepEqual(zones({ price_good: 80 }), []);
});
test('what a hand types is a price or nothing', () => { assert.deepEqual(['75', '£1,200', ' 4.50 ', '', 'abc', '-5', '1.234', '7.'].map(typed), [75, 1200, 4.5, null, null, null, null, 7]); assert.deepEqual([5, 1200, 5.4, null].map(pounds), ['£5', '£1,200', '£5.40', 'Not known']); });

test('the list is the order it is wanted, then what is found, then the rest', () => {
  assert.deepEqual(m.kinds.slice(0, 3).map((k) => k.key), ['sofa', 'chest', 'lamps']); assert.deepEqual(m.kinds.map((k) => k.rank), [1, 2, 3, 4, 5, 6, 7, null, null, null]); assert.deepEqual(m.kinds.slice(7).map((k) => [k.key, k.standing]), [['cutlery', 'have'], ['mirror', 'have'], ['hooks', 'none']]);
});

test('in front of one: price, checks and mark together say what to do', () => {
  const lamp = kind('lamps'); const all = Object.fromEntries(lamp.checks.map((c) => [c.key, 'pass'])); const at = (price, x = {}) => judge({ kind: lamp, price, state: 'none', ...x });
  assert.equal(at(null).head, null); assert.equal(at(10).act, 'check'); assert.match(at(10).text, /if it is sound/); assert.equal(at(10, { answers: all }).act, 'pay'); assert.equal(at(10, { answers: all }).text, 'Pay the £10 and take it today.');
  // Two for 30 is 15 each: over the 12 that is good, so offer three quarters of good and stop at good.
  const two = at(30, { count: 2, answers: all }); assert.deepEqual([two.unit, two.band, two.offer.open, two.offer.stop], [15, 'fair', 18, 24]); assert.equal(two.text, 'Offer £18. Stop at £24.');
  const failed = at(5, { answers: { [lamp.checks[0].key]: 'fail' } }); assert.deepEqual([failed.act, failed.head], ['leave', 'Leave it']);
  const chest = kind('chest'); assert.equal(judge({ kind: chest, price: 30, maker: chest.makers.find((x) => x.standing === 'avoid') }).act, 'leave');
  // With no house, a big thing is for a steal with somewhere dry, or not yet.
  assert.equal(judge({ kind: chest, price: 75 }).act, 'early'); assert.match(judge({ kind: chest, price: 40 }).text, /somewhere dry/); assert.equal(judge({ kind: kind('mirror'), price: 10 }).text, 'You already have what you wanted.'); assert.equal(judge({ kind: kind('hooks'), price: 10 }).text, 'None wanted.');
});

test('a find already told where to open keeps to it', () => { const f = find('Red wool rug'); const j = judge({ kind: f.kind, price: 220, answers: {}, own: { open: f.open, stop: f.stop } }); assert.equal(j.text, 'Offer £90. Stop at £180.'); });

test('every find says whose move it is', () => {
  const who = (t) => find(t).waits.who; assert.deepEqual([who('Brass column'), who('Red wool'), who('Mahogany chest'), who('Box of mixed')], ['you', 'seller', 'house', 'claude']); assert.equal(find('Brass column').waits.text, 'Go and see it. Pay £5 if 1 check passes.'); assert.match(find('Gilt wall').waits.text, /already have/); assert.match(find('Oak mantel').waits.text, /Does it run when wound/);
  assert.equal(find('Mahogany chest').message, null, 'nothing is promised to a seller for a thing with nowhere to go'); assert.equal(find('Box of mixed').message, null); assert.match(find('Brass column').message, /£5/);
  assert.equal(waiting({ status: 'spotted', acting: 'watch', unseen: [], price_good: 25 }, kind('clock')).text, 'A better price: £25 or less.');
});

test('a stand-in was paid for, and saved nothing', () => { assert.deepEqual([m.money.spent, m.money.paid, m.money.n], [241, 6, 5]); assert.deepEqual([m.money.under, m.money.saved], [159, 1784]); assert.equal(m.standins.length, 1); });

test('a price says what it rests on, and never counts an asking price', () => {
  const day = (d) => d; assert.match(rests(kind('sofa'), day).sold, /No sold prices/); assert.match(rests(kind('sofa'), day).asking, /1 asking price seen, and not counted/); assert.match(rests(kind('rug'), day).sold, /Only 2 sold prices/); assert.match(rests(kind('rug'), day).when, /over a year ago/); assert.match(rests(kind('chest'), day).sold, /8 sold prices .* nearer £147/);
  assert.deepEqual(disputed(kind('chest')).map((r) => [r.t, r.set, r.sold]), [['steal', 40, 73], ['good', 80, 147], ['fair', 130, 169]]); assert.deepEqual(disputed(kind('rug')), []);
});

test('found by name, by how it is misspelt, by sort and by maker', () => { assert.deepEqual(seek('chester draws', m).kinds.map((k) => k.key), ['chest']); assert.deepEqual(seek('lamp', m).kinds.map((k) => k.key), ['lamps']); assert.equal(seek('goodwright', m).makers.length, 1); assert.ok(seek('storage', m).kinds.some((k) => k.key === 'chest')); assert.equal(seek('  ', m), null); assert.equal(seek('piano', m).kinds.length, 0); });

test('ours and theirs share one scale', () => { const r = besides(demo.mp_budget_vs_benchmarks); assert.deepEqual(r.map((x) => x.theirs), ['£1,500 to £4,000', '£400', '£12,000']); assert.equal(r[2].b, 1); assert.ok(Math.abs(r[0].us - 1823 / 12000) < 1e-9); for (const x of r) for (const v of [x.a, x.b, x.us]) assert.ok(v >= 0 && v <= 1); });

test('every kind has something drawn for it, and every drawing is whole', () => {
  for (const s of Object.values(SHAPE)) { assert.equal(s.length, 2); for (const d of s) assert.match(d, /^M/); assert.ok(!/undefined|NaN/.test(s.join(''))); }
  assert.deepEqual(['Roll-arm sofa', 'Side table', 'Dining chairs', 'Bedside table', 'Double bed', 'Garden bench', 'Chest of drawers', 'Table lamps', 'Copper pans'].map((name) => shapeOf({ name })), ['sofa', 'side', 'chair', 'side', 'bed', 'stool', 'chest', 'lamp', 'pan']); assert.equal(shapeOf({ name: 'Something', category: 'garden' }), 'stone'); assert.equal(shapeOf({}), 'other');
});

test('nothing on the list, and nothing bought, is not a fault', () => { const e = model({ meta: { today: '2026-06-01' } }, '2026-06-01'); assert.deepEqual([e.kinds, e.finds, e.live, e.money.spent], [[], [], [], 0]); });
test('what is copied for Claude says what was seen and what was not', () => { const k = kind('chest'); const answers = { carcass: 'pass' }; const t = forClaude({ name: k.name, kind: k, price: 75, count: 1, answers, maker: null, j: judge({ kind: k, price: 75, answers }) }); assert.match(t, /asking £75/); assert.match(t, /solid timber\? Passes/); assert.match(t, /Not checked: Are the drawers dovetailed/); });
test('the line ends at the top price, when there is one', () => { assert.equal(zones(P).at(-1).top, 200); assert.equal(zones({ price_good: 80, price_fair: 130 }).at(-1).top, null); assert.equal(judge({ kind: kind('lamps'), price: 41 }).band, 'over'); });
