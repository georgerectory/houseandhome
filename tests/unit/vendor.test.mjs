// Libraries: what the drawings ask of three is what was packed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from '../../app/vendor/three.js';

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'vendor' ? [] : walk(`${d}/${e.name}`)) : e.name.endsWith('.js') ? [`${d}/${e.name}`] : []));
test('every part of three that is used was packed, and nothing else was', () => {
  const used = new Set(['OrbitControls', 'LineSegments2', 'LineSegmentsGeometry', 'LineMaterial']);
  for (const f of walk('app')) for (const [, n] of readFileSync(f, 'utf8').matchAll(/\bTHREE\.([A-Za-z0-9_]+)/g)) used.add(n);
  assert.deepEqual([...used].filter((n) => !(n in THREE)), []); assert.deepEqual(Object.keys(THREE).filter((n) => !used.has(n)), []);
});
test('the versions written down are the versions packed', () => {
  const pinned = /const PINNED = \[(.*?)\]/s.exec(readFileSync('tools/vendor.mjs', 'utf8'))[1]; const said = readFileSync('app/vendor/README.md', 'utf8');
  for (const [, name, version] of pinned.matchAll(/'(@?[^'@]+)@([\d.]+)'/g)) assert.ok(said.split('\n').some((l) => l.includes(name) && l.includes(version)), `${name} ${version}`);
});
