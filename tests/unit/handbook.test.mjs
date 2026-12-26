// A document's plain text, turned back into something to read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SURE, SYSTEM, contents, find, here, inOrder, leadsTo } from '../../app/modules/handbook/read.js';
import { marked, parse, sentence, tableOf } from '../../app/ui/reading.js';
import { TRUSTED } from '../../app/engine/format.js';
import { isOpen, jobsOf } from '../../app/home/plans/plan.js';

const d = JSON.parse(readFileSync(new URL('../../data/fixtures/demo.json', import.meta.url), 'utf8')); const lines = (s) => s.split('\n');
test('a table is put back when the lines prove there is one', () => {
  const t = tableOf(lines('WHAT\nWHERE\nWater\nKitchen\nGas\nMeter box')); assert.deepEqual(t.head, ['What', 'Where']); assert.deepEqual(t.rows, [['Water', 'Kitchen'], ['Gas', 'Meter box']]);
  const c = tableOf(lines('Item\nLow\nHigh\nPrice\n100k\n£120k\nSpare\n7%\n10%')); assert.equal(c.figures, true); assert.deepEqual(c.rows[1], ['Spare', '7%', '10%']);
});
test('anything less than certain stays the words that were written', () => {
  assert.equal(tableOf(lines('WHAT\nWHERE\nWater\nKitchen\nGas')), null); assert.equal(tableOf(lines('Do this.\nThen this.\nThen that.\nThen stop.')), null);
  assert.deepEqual(parse('SPRING\nGutters and slates\nAUTUMN\nBoiler').map((b) => b.kind), ['head', 'text', 'head', 'text']); assert.deepEqual(parse('- one\n- two')[0].items, ['one', 'two']); assert.equal(parse('A line broken\nto fit the page.')[0].text, 'A line broken to fit the page.'); assert.deepEqual(parse(null), []);
});
test('the page on how sure a figure is says what the sums do', () => {
  const [t] = parse(SYSTEM.find((s) => s.id === 'how-sure').body); assert.equal(t.kind, 'table'); assert.equal(t.rows.length, SURE.length); SURE.forEach(([key, name], i) => assert.deepEqual(t.rows[i].slice(0, 2), [name, TRUSTED.has(key) ? 'Yes' : 'No'], key)); for (const key of TRUSTED) assert.ok(SURE.some(([k]) => k === key), key); assert.equal(t.rows.find((r) => r[0] === 'Quoted')[1], 'Yes');
});
test('where things are leaves nothing out, and what is on the list agrees with Projects', () => {
  const [where, list] = here(d); const said = where.table.rows.flat().join('; '); for (const x of [...d.assets, ...d.storage]) assert.ok(said.includes(x.name), x.name); for (const s of d.storage) assert.ok(said.includes(s.label_code)); assert.ok(where.table.rows.every((r) => r.length === where.table.head.length));
  const { live, parked } = jobsOf(d.items); const n = (name) => list.counts.find(([k]) => k === name)[1]; const buys = d.items.filter((i) => i.kind === 'purchase' && isOpen(i)).length; assert.equal(n('Parked'), parked.length); assert.equal(n('Things to buy'), buys); assert.equal(list.counts.reduce((s, [, k]) => s + k, 0), live.length + parked.length + buys); assert.deepEqual(here({ items: [], assets: [], storage: [], rooms: [] }), []);
});
test('a section leads to what it is about', () => {
  for (const s of SYSTEM) assert.ok(leadsTo(s, d).length, s.id); const off = leadsTo(d.document_sections.find((s) => s.title === 'Where everything turns off'), d); assert.ok(off.some((x) => x.title === 'Kitchen' && /room=Kitchen$/.test(x.href))); assert.ok(off.some((x) => /register$/.test(x.href) && x.title.includes('Boiler'))); assert.deepEqual(leadsTo({ title: 'Nothing', body: 'at all' }, d), []);
});
test('no word of any section is lost', () => { const flat = (s) => s.toLowerCase().replace(/[^a-z0-9£%]/g, ''); for (const s of [...d.document_sections, ...SYSTEM]) assert.equal(flat(parse(s.body).map((b) => (b.kind === 'table' ? [...b.head, ...b.rows.flat()].join('') : b.items?.join('') ?? b.text)).join('')), flat(s.body), s.title); });
test('parts keep the written order and every section is reached once', () => {
  const all = [...d.document_sections, ...SYSTEM]; const order = inOrder(all); assert.equal(order.length, all.length); assert.equal(new Set(order.map((s) => s.id)).size, all.length); assert.equal(contents(all).at(-1).label, 'How this works'); assert.equal(sentence('PART A'), 'Part A'); assert.equal(sentence('GETTING IN'), 'Getting in');
});
test('a search needs every word, puts titles first and marks what it found', () => {
  const s = [{ id: 'a', title: 'Damp', body: 'a cold wall' }, { id: 'b', title: 'Wall ties', body: 'x' }]; assert.deepEqual(find(s, 'wall').map((x) => x.s.id), ['b', 'a']); assert.deepEqual(find(s, 'cold damp').map((x) => x.s.id), ['a']); assert.deepEqual(find(s, ' '), []);
  assert.deepEqual(marked('A cold Wall', 'wall'), [{ t: 'A cold ', on: false }, { t: 'Wall', on: true }]); assert.equal(marked('a (b)', '(b)').at(-1).on, true);
});

test('notes kept beside the code are set too: headings, bars, steps and marks', () => {
  const b = parse('## The order\n\n| Area | What it is |\n|---|---|\n| Roof | **First**, before `gutters` |\n| Walls | Lime | not cement |\n\n1. Strip\n2. Mend\n\n---\n- [x] Slates\n- [ ] Lead\n> Said by the owner');
  assert.deepEqual(b.map((x) => x.kind), ['head', 'table', 'steps', 'list', 'text']); assert.deepEqual(b[1].head, ['Area', 'What it is']);
  assert.deepEqual(b[1].rows, [['Roof', 'First, before gutters'], ['Walls', 'Lime | not cement']]); assert.deepEqual(b[2].items, ['Strip', 'Mend']); assert.deepEqual(b[3].items, ['Done: Slates', 'To do: Lead']); assert.equal(b[4].text, 'Said by the owner');
  assert.equal(parse('2027. A year')[0].kind, 'text');
});
