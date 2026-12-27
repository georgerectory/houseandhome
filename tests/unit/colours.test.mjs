// The colour tokens, checked as colours rather than as text: words read
// on every surface, a line in a chart can be told from the one beside it
// by somebody who is colour blind, and day and night name the same set.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const CSS = readFileSync(new URL('../../app/ui/tokens.css', import.meta.url), 'utf8');
const block = (selector) => { const at = CSS.indexOf(`${selector} {`); assert.ok(at >= 0, `no ${selector} block`); return Object.fromEntries([...CSS.slice(at, CSS.indexOf('\n}', at)).matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/g)].map((m) => [m[1], m[2]])); };
const THEMES = { night: block(':root'), day: block(":root[data-theme='light']") };

const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const contrast = (a, b) => { const [hi, lo] = [a, b].map((x) => { const [r, g, bl] = linear(x); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; }).sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
function oklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b); const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b); const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
// Machado et al. 2009, at full severity.
const SEES = {
  'a reader who misses red': [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  'a reader who misses green': [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
};
const apart = (a, b, M) => { const see = (x) => { const v = linear(x); return oklab(M ? M.map((row) => Math.min(1, Math.max(0, row[0] * v[0] + row[1] * v[1] + row[2] * v[2]))) : v); }; const [p, q] = [see(a), see(b)]; return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const PAPERS = ['ground', 'sheet', 'raised']; const SERIES = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'];

test('day and night name the same colours', () => { assert.deepEqual(Object.keys(THEMES.day).sort(), Object.keys(THEMES.night).sort()); });

test('words read on every surface', () => {
  for (const [name, t] of Object.entries(THEMES)) {
    for (const k of ['ink', 'ink-2', 'ink-3', 'ok', 'warn', 'alarm', 'light', 'heat', 'power', 'water', 'network', 'security', 'sound', 'clean', 'works']) for (const p of PAPERS) assert.ok(contrast(t[k], t[p]) >= 4.5, `${name}: ${k} on ${p} is ${contrast(t[k], t[p]).toFixed(2)} to 1`);
    assert.ok(contrast(t['lamp-ink'], t.lamp) >= 7, `${name}: words on a lit button`); assert.ok(contrast(t.ink, t['alarm-ground']) >= 7, `${name}: words on an alarm`);
    for (const k of ['focus', 'edge']) for (const p of PAPERS) assert.ok(contrast(t[k], t[p]) >= 3, `${name}: ${k} on ${p} is ${contrast(t[k], t[p]).toFixed(2)} to 1`);
  }
});

test('a chart line stands off the page, and apart from its neighbour for a colour-blind reader', () => {
  for (const [name, t] of Object.entries(THEMES)) {
    for (const k of SERIES) for (const p of PAPERS) assert.ok(contrast(t[k], t[p]) >= 3, `${name}: ${k} on ${p} is ${contrast(t[k], t[p]).toFixed(2)} to 1`);
    SERIES.forEach((k, i) => {
      const next = SERIES[i + 1]; if (next) for (const [who, M] of Object.entries(SEES)) assert.ok(apart(t[k], t[next], M) >= 8, `${name}: ${k} and ${next} are ${apart(t[k], t[next], M).toFixed(1)} apart to ${who}`);
      for (const o of SERIES.slice(i + 1)) assert.ok(apart(t[k], t[o]) >= 12, `${name}: ${k} and ${o} are ${apart(t[k], t[o]).toFixed(1)} apart`);
    });
  }
});
