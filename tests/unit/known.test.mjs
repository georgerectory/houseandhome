// known.test.mjs - what has been found out, turned into something to read,
// and the example answering the same questions as the database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { invented, opened, seek } from '../../app/data/known.js';
import { GROUPS, KINDS, facts, joins, linkWord, ownScreen, plain, quotable } from '../../app/modules/known/say.js';
import { iconPath } from '../../app/ui/icons.js';

const read = (n) => JSON.parse(readFileSync(new URL(`../../data/fixtures/${n}.json`, import.meta.url))); const all = invented(read('road-ahead'), read('demo')); const sql = readFileSync(new URL('../../supabase/schema/92_brain.sql', import.meta.url), 'utf8');
const one = (k, row) => { const { short, long } = facts(row); return [...short, ...long].find((f) => f.k === k); };

test('every kind the database can open has a name, a drawing and a shelf', () => {
  const view = sql.slice(sql.indexOf('create or replace view public.brain_entities'), sql.indexOf('comment on view public.brain_entities is'));
  const types = new Set([...view.matchAll(/^\s*select [a-z_]+\.household_id, '([a-z_]+)'/gm)].map((m) => m[1])); assert.ok(types.size >= 15, [...types].join()); const shelved = new Set(GROUPS.flatMap(([, t]) => t));
  for (const t of types) { assert.ok(KINDS[t], t); assert.ok(KINDS[t][2] === 'info' || iconPath(KINDS[t][2]) !== iconPath('info'), `${t} has no drawing`); assert.ok(shelved.has(t), `${t} is on no shelf`); } assert.equal(shelved.size, Object.keys(KINDS).length);
});
test('figures are said in the units they were written in', () => {
  assert.equal(one('value', { metric: 'median_price', value: 325000 }).value, '\u00a3325,000'); assert.equal(one('value', { metric: 'median_price_m2', value: 3100 }).value, '\u00a33,100 a square metre'); assert.equal(one('value', { metric: 'price_change', value: -4 }).value, '-4%');
  assert.equal(one('value_num', { value_num: 90, unit: 'GBP/year' }).value, '\u00a390 a year'); assert.equal(one('value_num', { value_num: 0.5, unit: 'acre' }).value, '0.5 acres'); assert.equal(one('value_num', { value_num: 2, unit: 'miles' }).value, '2 miles');
  assert.equal(one('rate', { rate: 0.0564 }).value, '5.64%'); assert.equal(one('ltv_max', { ltv_max: 0.95 }).value, '95%'); assert.equal(one('fee', { fee: 1499 }).value, '\u00a31,499'); assert.equal(one('year', { year: 2027 }).value, '2027');
});
test('nothing written is dropped, and only a web address becomes a link', () => {
  const row = { id: 'x', household_id: 'h', claim: 'Short', rationale: 'Long '.repeat(30), retrieved_on: '2026-11-07', url: 'https://www.example.org/a?b=1', attrs: { rail_station: 'Example Halt', empty: null }, bad: 'javascript:alert(1)' }; const { short, long } = facts(row);
  assert.deepEqual([...short, ...long].map((f) => f.k).sort(), ['bad', 'claim', 'rail_station', 'rationale', 'retrieved_on', 'url']); assert.deepEqual(short.filter((f) => f.href).map((f) => f.value), ['example.org']); assert.equal(short.find((f) => f.k === 'retrieved_on').day, '2026-11-07');
});
test('a link reads from the side it is looked at from, each thing once', () => {
  assert.equal(linkWord('supersedes', 'out'), 'Replaces'); assert.equal(linkWord('supersedes', 'in'), 'Replaced by'); assert.equal(linkWord('new_kind', 'in'), 'New kind');
  const j = joins([{ kind: 'about', direction: 'in', id: 1 }, { kind: 'about', direction: 'in', id: 1 }, { kind: 'about', direction: 'out', id: 2 }]); assert.deepEqual(j.map((x) => [x.title, x.list.length]), [['What is said about it', 1], ['About', 1]]);
});
test('titles lose their marks and codes keep theirs', () => { assert.equal(plain('the `work_items` list'), 'The work items list'); assert.equal(quotable('L55'), 'L55'); assert.equal(quotable('cash.start'), null); assert.equal(ownScreen({ type: 'listing', ref: 'L01' }).href, '#/road/L01'); });
test('the example can be searched, opened and followed both ways', () => {
  const l = all.find((x) => x.type === 'listing'); assert.ok(seek(all, l.title).some((x) => x.id === l.id)); assert.deepEqual(seek(all, '   '), []); assert.deepEqual(seek(all, 'zzzz'), []);
  for (const x of all) { const o = opened(all, x.type, x.id); assert.equal(o.title, x.title); for (const y of [...o.links, ...o.points, ...o.holds]) assert.ok(opened(all, y.type, y.id), `${x.id} leads nowhere`); }
  const doc = opened(all, 'document', 'document-plan'); assert.ok(doc.holds.length > 1); assert.equal(opened(all, 'document_section', doc.holds[0].id).points[0].id, 'document-plan'); assert.equal(opened(all, 'listing', 'none'), null);
});
