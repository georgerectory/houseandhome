// vendor.mjs - rebuild the single-file library bundles in app/vendor.
//
// Run only to change a version: node tools/vendor.mjs <empty work folder>
// It installs the pinned packages there, bundles them, and copies the
// results in. The site itself has no build step; this is the one place a
// bundler runs, and its output is committed so the site never needs it.
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const PINNED = ['preact@11.3.0', 'htm@3.1.1', '@preact/signals@2.12.0', '@supabase/supabase-js@2.121.0', 'three@0.188.0', 'esbuild'];
export const THREE = ['AdditiveBlending', 'Box3', 'BoxGeometry', 'BufferAttribute', 'BufferGeometry', 'CanvasTexture',
  'Color', 'CylinderGeometry', 'DirectionalLight', 'DoubleSide', 'DynamicDrawUsage', 'EdgesGeometry',
  'Float32BufferAttribute', 'GreaterDepth', 'Group', 'HemisphereLight', 'LessEqualDepth', 'LineBasicMaterial',
  'LineSegments', 'LinearFilter', 'LinearSRGBColorSpace', 'Mesh', 'MeshBasicMaterial', 'MeshLambertMaterial',
  'NormalBlending', 'OctahedronGeometry', 'PerspectiveCamera', 'Plane', 'PlaneGeometry', 'Points',
  'PointsMaterial', 'Raycaster', 'SRGBColorSpace', 'Scene', 'ShaderMaterial', 'Sphere', 'SphereGeometry',
  'Sprite', 'SpriteMaterial', 'Vector2', 'Vector3', 'WebGLRenderer'];
const ENTRIES = {
  'ui.js': `export { h, render, Fragment, createContext, createRef, cloneElement } from 'preact';
export { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, useContext, useReducer, useErrorBoundary, useId } from 'preact/hooks';
export { signal, computed, effect, batch, untracked, useSignal, useComputed, useSignalEffect } from '@preact/signals';
import { h } from 'preact';
import htm from 'htm';
export const html = htm.bind(h);`,
  'supabase.js': `export { createClient } from '@supabase/supabase-js';`,
  // Only what is used: a name the drawings need and this list lacks fails
  // the unit test that reads them both.
  'three.js': `export { ${THREE.join(', ')} } from 'three';
${['LineSegments2', 'LineSegmentsGeometry', 'LineMaterial'].map((n) => `export { ${n} } from 'three/addons/lines/${n}.js';`).join('\n')}
export { OrbitControls } from 'three/addons/controls/OrbitControls.js';`,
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
    '--legal-comments=none', `--outfile=${join(out, name)}`], { cwd: dir, stdio: 'inherit' });
}
