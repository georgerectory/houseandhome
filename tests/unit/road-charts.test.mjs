// Road Ahead's chart builders: pure functions from numbers to markup.
// Run on the invented demo through the real engine, then checked for
// what a reader would be misled by - a bar the wrong length, a phase in
// the wrong month, a lowest point that is not the lowest, text unescaped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { linear, pct, niceCeil, ticks, kilo } from '../../app/engine/road-ahead/charts/scale.js';
import { roadPhases, timeline, shortMonth, KINDS, TRACK_MIN_PX } from '../../app/engine/road-ahead/charts/timeline.js';
import { resolve } from '../../app/engine/road-ahead/page/resolve.js';
import { runAll, } from '../../app/engine/road-ahead/page/model.js';

const D = JSON.parse(readFileSync(new URL('../../data/fixtures/road-ahead.json', import.meta.url), 'utf8'));
const ctx = resolve(D, 'base');
const runs = runAll(ctx);
const noNaN = (html) => assert.ok(!/NaN|undefined|Infinity/.test(html), 'no NaN, undefined or Infinity in the markup');

test('the scale: positions, clamping, round axes, the kit\'s £k', () => {
  assert.equal(linear(0, 200)(50), 25);
  assert.equal(linear(5, 5)(9), 0, 'an empty domain does not divide by zero');
  assert.equal(pct(140), '100.00%');
  assert.equal(pct(-3), '0.00%');
  assert.equal(pct(NaN), '0.00%');
  assert.deepEqual([niceCeil(0.8), niceCeil(3), niceCeil(420000), niceCeil(0)], [1, 5, 500000, 1]);
  assert.deepEqual(ticks(0, 400000, 4), [0, 100000, 200000, 300000, 400000]);
  assert.deepEqual([kilo(418499), kilo(-5200), kilo(null)], ['£418k', '-£5k', '—']);
});

test('a road\'s phases follow its steps: family, renting, each house, the forever home', () => {
  const span = { start: ctx.P['timeline.start'], familyUntil: ctx.P['timeline.family_until'], end: ctx.P['roads.horizon'] };
  const h1 = roadPhases(ctx.roads.find((r) => r.code === 'H1'), span);
  assert.deepEqual(h1.map((p) => p.kind), ['family', 'rent', 'house', 'forever']);
  const buy = ctx.roads.find((r) => r.code === 'H1').stages.find((s) => s.kind === 'buy');
  const sell = ctx.roads.find((r) => r.code === 'H1').stages.find((s) => s.kind === 'sell');
  assert.deepEqual(h1[2].from, buy.at);
  assert.deepEqual(h1[2].to, sell.at);
  assert.deepEqual(h1[3].from, sell.at, 'the forever home is bought with the sale');
  const ge = roadPhases(ctx.roads.find((r) => r.code === 'GE'), span);
  assert.deepEqual(ge.map((p) => p.kind), ['family', 'rent', 'forever'], 'buy once: no House 1');
  assert.equal(shortMonth([2027, 5]), 'May 2027');
});

test('the timeline places every phase inside the axis and says it in words', () => {
  const span = { start: ctx.P['timeline.start'], familyUntil: ctx.P['timeline.family_until'], end: [2031, 12] };
  const lanes = ctx.roads.map((r, i) => ({ code: r.code, name: r.name, series: i + 1, phases: roadPhases(r, span) }));
  const html = timeline(lanes, { start: span.start, end: span.end, caption: 'The roads over time.' });
  noNaN(html);
  assert.equal((html.match(/class="rd-tl__lane /g) ?? []).length, 5);
  for (const [, from, width] of html.matchAll(/--from:([\d.]+)%;--width:([\d.]+)%/g)) {
    assert.ok(Number(from) >= 0 && Number(from) + Number(width) <= 100.01, `${from} + ${width}`);
  }
  assert.match(html, /visually-hidden">Family stay [A-Z][a-z]{2} \d{4} to/);
  // No borders and no clipping: a label sits in its segment only where it fits at the
  // narrowest track, and the key names every kind.
  for (const [, width, label] of html.matchAll(/--width:([\d.]+)%"[^>]*>(?:<span class="rd-tl__seg-label">([^<]+)<\/span>)?<\/span>/g)) {
    if (label) assert.ok((Number(width) / 100) * TRACK_MIN_PX >= label.length * 7 + 10, `${label} in ${width}%`);
  }
  assert.ok(html.includes('rd-tl__seg-label">Forever home<'), 'a long phase is labelled');
  assert.equal((html.match(/class="rd-tl__swatch /g) ?? []).length, KINDS.length);
  assert.ok(!/ title="/.test(html), 'tooltips, not native titles');
  assert.match(html, /data-tip-value="[A-Z][a-z]{2} \d{4} to [A-Z][a-z]{2} \d{4}"/);
});

