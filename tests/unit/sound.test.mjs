import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groups, sayRooms } from '../../app/modules/sound/sums.js';

const S = { a: { playing: true, title: 'One', artist: 'X' }, b: { playing: true, title: 'Two', artist: 'X' }, c: { playing: true, title: 'Two', artist: 'X' }, d: { playing: false, title: 'Two', artist: 'X' }, e: { playing: true, title: 'Two', artist: 'Y' } };
test('rooms on one tune are one group, the largest first, and a quiet one is in none', () => { const g = groups(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id })), (id) => S[id]); assert.deepEqual(g.map((x) => [x.title, x.artist, x.list.map((d) => d.id).join('')]), [['Two', 'X', 'bc'], ['One', 'X', 'a'], ['Two', 'Y', 'e']]); });
test('rooms are listed as they would be said', () => { assert.deepEqual([[], ['Den'], ['Den', 'Hall'], ['Den', 'Hall', 'Snug']].map(sayRooms), ['', 'Den', 'Den and Hall', 'Den, Hall and Snug']); });
