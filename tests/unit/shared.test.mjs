// shared.test.mjs - a screen on the wall is not a person, and a person who
// has not said which one they are is not a screen on the wall.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

globalThis.document = { documentElement: { dataset: {} } }; globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { household } = await import('../../app/data/session.js'); const { shared, viewer } = await import('../../app/data/mine.js');

test('money and plans are open to anyone signed in, named or not, and shut on a wall', () => {
  household.value = { id: 'h', role: 'owner' }; assert.equal(shared(), false); assert.equal(viewer(), null);
  for (const role of ['panel', 'hub']) { household.value = { id: 'h', role }; assert.equal(shared(), true, role); }
  household.value = { id: 'h', role: 'owner' }; document.documentElement.dataset.panel = 'hall'; assert.equal(shared(), true); assert.equal(viewer(), null); delete document.documentElement.dataset.panel;
});
test('no screen decides that by whether the person has a name', () => {
  const said = 'not shown on a shared screen'; let n = 0;
  for (const m of readdirSync(new URL('../../app/modules/', import.meta.url))) for (const f of readdirSync(new URL(`../../app/modules/${m}/`, import.meta.url)).filter((x) => x.endsWith('.js'))) { const s = readFileSync(new URL(`../../app/modules/${m}/${f}`, import.meta.url), 'utf8'); if (!s.includes(said)) continue; n += 1; assert.match(s, /shared\(\)/, `${m}/${f}`); assert.doesNotMatch(s, /viewer\(\)/, `${m}/${f}`); }
  assert.ok(n >= 4, `only ${n} screens say it`);
});
