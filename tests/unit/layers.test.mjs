// layers.test.mjs - each part of the app reaches only the parts below it.
//
// app/README.md has the table. A sum that imports a screen, or a kernel
// that knows about the page, is a knot somebody unties later.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname, normalize, relative } from 'node:path';
import { leftOver } from '../../tools/reach.mjs';

const MAY = {
  kernel: ['kernel'], sim: ['kernel', 'sim'], engine: ['engine', 'vendor'], domain: ['kernel', 'domain'], data: ['kernel', 'domain', 'vendor', 'data'],
  ui: ['kernel', 'vendor', 'ui'], scene: ['kernel', 'engine', 'vendor', 'scene'], home: ['kernel', 'sim', 'engine', 'domain', 'data', 'ui', 'scene', 'vendor', 'home', 'shell/words.js', 'shell/router.js'],
  shell: ['kernel', 'sim', 'engine', 'domain', 'data', 'ui', 'scene', 'home', 'vendor', 'shell', 'modules/today', 'version.js'],
};
const files = readdirSync('app', { recursive: true }).map(String).filter((f) => f.endsWith('.js') && !f.startsWith('vendor')); const code = (f) => readFileSync(join('app', f), 'utf8');
const imports = (f) => [...code(f).matchAll(/^\s*(?:import|export)\s[^'"\n]*from\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]/gm)].map((m) => relative('app', normalize(join('app', dirname(f), m[1] ?? m[2]))));

test('no layer reaches into one above it', () => {
  const wrong = [];
  for (const f of files) {
    const [layer, id] = f.split('/'); if (!f.includes('/')) continue;
    for (const to of imports(f)) {
      const fine = layer === 'modules' ? !to.startsWith('modules/') || to.startsWith(`modules/${id}/`) || to.startsWith('modules/house/') : MAY[layer]?.some((a) => to === a || to.startsWith(`${a}/`)) || (f === 'data/example-year.js' && ['sim/weather.js', 'sim/prices.js'].includes(to));
      if (!fine) wrong.push(`${f} -> ${to}`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('the sums know nothing about a page, a network or a clock', () => {
  const wrong = [];
  for (const f of files.filter((x) => /^(kernel|sim|domain)\//.test(x))) { const t = code(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''); for (const r of [/\bdocument\./, /\bwindow\./, /\bfetch\(/, /\blocalStorage\b/, /\bDate\.now\(\)/, /\bMath\.random\(\)/]) if (r.test(t)) wrong.push(`${f} uses ${r.source.replaceAll('\\b', '').replaceAll('\\', '')}`); }
  assert.deepEqual(wrong, []);
});

test('every import is a file that is there, by its exact name', () => {
  const there = new Set(readdirSync('app', { recursive: true }).map(String)); const wrong = []; for (const f of files) for (const to of imports(f)) if (!there.has(to)) wrong.push(`${f} -> ${to}`); assert.deepEqual(wrong, []);
});

// What each file gives, and what each takes. A name used and never brought
// in breaks a screen only when somebody opens it.
const given = (f) => { const t = code(f); return new Set([...[...t.matchAll(/(?:^|;\s*)export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+(\w+)/gm)].map((m) => m[1]), ...[...t.matchAll(/(?:^|;\s*)export\s*\{([^}]*)\}/gm)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(/\s+as\s+/).at(-1)).filter(Boolean)), ...[...t.matchAll(/^export\s*\*\s*from\s*['"](\.[^'"]+)['"]/gm)].flatMap((m) => [...given(relative('app', normalize(join('app', dirname(f), m[1]))))])]); };
test('every name brought in is one that the other file gives', () => {
  const wrong = []; for (const f of files) for (const m of code(f).matchAll(/^\s*import\s*(?:\w+\s*,\s*)?\{([^}]*)\}\s*from\s*['"](\.[^'"]+)['"]/gm)) { const to = relative('app', normalize(join('app', dirname(f), m[2]))); if (to.startsWith('vendor')) continue; const has = given(to); for (const n of m[1].split(',').map((x) => x.trim().split(/\s+as\s+/)[0]).filter(Boolean)) if (!has.has(n)) wrong.push(`${f}: ${n} from ${to}`); }
  assert.deepEqual(wrong, []);
});
test('a name another file gives is brought in before it is used', () => {
  const names = new Set(files.flatMap((f) => [...given(f)])); const wrong = [];
  for (const f of files) {
    const t = code(f).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$|\s\/\/ .*$/gm, ''); const used = new Set([...t.matchAll(/(?<![\w.$'"/#-])(\w+)\(|<\$\{(\w+)\}|(?<![\w.$'"/#-])(\w+)\.value\b|(?<![\w.$'"/#-])([A-Z][A-Z_]+)[.[]/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? m[4]).filter((n) => names.has(n)));
    // Anywhere it is given a meaning: an import, a declaration, an argument.
    for (const n of used) if (!new RegExp(`(?:const|let|function\\*?|class|as)\\s+${n}\\b|[({,\\[:]\\s*(?:\\.\\.\\.)?${n}\\s*(?:=[^=>]|[,})\\]])|\\b${n}\\s*=>|(?:const|let)\\s[^;]*\\b${n}\\s*=[^=]|(?<![.\\w])${n}\\([^()]*\\)\\s*\\{`).test(t)) wrong.push(`${f}: ${n}`);
  }
  assert.deepEqual(wrong, []);
});

test('no two files wait for each other', () => {
  // A screen that waits for its stylesheet, and imports a file that
  // imports it back, never opens once the app is packed into one file.
  const done = new Set(); const path = []; const rings = []; const see = (f) => { if (done.has(f)) return; if (path.includes(f)) { rings.push([...path.slice(path.indexOf(f)), f].join(' -> ')); return; } path.push(f); for (const to of files.includes(f) ? imports(f) : []) see(to); path.pop(); done.add(f); };
  for (const f of files) see(f); assert.deepEqual(rings, []);
});

test('every file in the app is opened by something', () => { assert.deepEqual(leftOver().left, []); });
