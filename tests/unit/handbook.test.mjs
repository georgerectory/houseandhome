// A document's plain text, turned back into something to read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SYSTEM, contents, find, inOrder, marked, parse, sentence, tableOf } from '../../app/modules/handbook/read.js';

const d = JSON.parse(readFileSync(new URL('../../data/fixtures/demo.json', import.meta.url), 'utf8')); const lines = (s) => s.split('\n');
test('a table is put back when the lines prove there is one', () => {
  const t = tableOf(lines('WHAT\nWHERE\nWater\nKitchen\nGas\nMeter box')); assert.deepEqual(t.head, ['What', 'Where']); assert.deepEqual(t.rows, [['Water', 'Kitchen'], ['Gas', 'Meter box']]);
  const c = tableOf(lines('Item\nLow\nHigh\nPrice\n100k\n£120k\nSpare\n7%\n10%')); assert.equal(c.figures, true); assert.deepEqual(c.rows[1], ['Spare', '7%', '10%']);
});
test('anything less than certain stays the words that were written', () => {
  assert.equal(tableOf(lines('WHAT\nWHERE\nWater\nKitchen\nGas')), null); assert.equal(tableOf(lines('Do this.\nThen this.\nThen that.\nThen stop.')), null);
  assert.deepEqual(parse('SPRING\nGutters and slates\nAUTUMN\nBoiler').map((b) => b.kind), ['head', 'text', 'head', 'text']); assert.deepEqual(parse('- one\n- two')[0].items, ['one', 'two']); assert.equal(parse('A line broken\nto fit the page.')[0].text, 'A line broken to fit the page.'); assert.deepEqual(parse(null), []);
});
test('no word of any section is lost', () => { const flat = (s) => s.toLowerCase().replace(/[^a-z0-9£%]/g, ''); for (const s of [...d.document_sections, ...SYSTEM]) assert.equal(flat(parse(s.body).map((b) => (b.kind === 'table' ? [...b.head, ...b.rows.flat()].join('') : b.items?.join('') ?? b.text)).join('')), flat(s.body), s.title); });
test('parts keep the written order and every section is reached once', () => {
  const all = [...d.document_sections, ...SYSTEM]; const order = inOrder(all); assert.equal(order.length, all.length); assert.equal(new Set(order.map((s) => s.id)).size, all.length); assert.equal(contents(all).at(-1).label, 'How this works'); assert.equal(sentence('PART A'), 'Part A'); assert.equal(sentence('GETTING IN'), 'Getting in');
});
test('a search needs every word, puts titles first and marks what it found', () => {
  const s = [{ id: 'a', title: 'Damp', body: 'a cold wall' }, { id: 'b', title: 'Wall ties', body: 'x' }]; assert.deepEqual(find(s, 'wall').map((x) => x.s.id), ['b', 'a']); assert.deepEqual(find(s, 'cold damp').map((x) => x.s.id), ['a']); assert.deepEqual(find(s, ' '), []);
  assert.deepEqual(marked('A cold Wall', 'wall'), [{ t: 'A cold ', on: false }, { t: 'Wall', on: true }]); assert.equal(marked('a (b)', '(b)').at(-1).on, true);
});
