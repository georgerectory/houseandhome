// vendor.mjs - rebuild the single-file library bundles in app/vendor.
//
// Run only to change a version: node tools/vendor.mjs <empty work folder>
// It installs the pinned packages there, bundles them, and copies the
// results in. The site itself has no build step; this is the one place a
// bundler runs, and its output is committed so the site never needs it.
import { execFileSync } from 'node:child_process';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const PINNED = ['preact@11.3.0', 'htm@3.1.1', '@preact/signals@2.12.0', '@supabase/supabase-js@2.121.0', 'three@0.169.0', 'esbuild'];
const ENTRIES = {
  'ui.js': `export { h, render, Fragment, createContext, createRef, cloneElement } from 'preact';
export { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, useContext, useReducer, useErrorBoundary, useId } from 'preact/hooks';
export { signal, computed, effect, batch, untracked, useSignal, useComputed, useSignalEffect } from '@preact/signals';
import { h } from 'preact';
import htm from 'htm';
export const html = htm.bind(h);`,
  'supabase.js': `export { createClient } from '@supabase/supabase-js';`,
  'three-lines.js': ['LineSegments2', 'LineSegmentsGeometry', 'LineMaterial']
    .map((n) => `export { ${n} } from './node_modules/three/examples/jsm/lines/${n}.js';`).join('\n'),
};

const work = process.argv[2];
if (!work) { console.error('Usage: node tools/vendor.mjs <empty work folder>'); process.exit(1); }
const dir = resolve(work);
const out = resolve(new URL('../app/vendor/', import.meta.url).pathname);
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'package.json'), '{"name":"vendor","private":true,"type":"module"}');
execFileSync('npm', ['i', '--silent', ...PINNED], { cwd: dir, stdio: 'inherit' });
for (const [name, source] of Object.entries(ENTRIES)) {
  writeFileSync(join(dir, `entry-${name}`), source);
  execFileSync('npx', ['esbuild', `entry-${name}`, '--bundle', '--format=esm', '--minify', '--platform=browser',
    '--external:three', '--legal-comments=none', `--outfile=${join(out, name)}`], { cwd: dir, stdio: 'inherit' });
  const file = join(out, name);
  writeFileSync(file, readFileSync(file, 'utf8').replaceAll('from"three"', 'from"./three.module.min.js"'));
}
