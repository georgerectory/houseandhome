// preview.mjs - the app packed into a dozen files that open anywhere:
// the example house and household only, and no way to the database.
//   node tools/preview.mjs <folder>
// The real site is not packed; this is for showing somebody.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { reach } from './reach.mjs';

const out = process.argv[2]; if (!out) { console.error('Which folder?'); process.exit(1); } rmSync(out, { recursive: true, force: true }); const work = mkdtempSync(join(tmpdir(), 'preview-')); const put = (to, text) => { mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, text); };
const front = existsSync('app.html') ? 'app.html' : 'index.html'; const used = [...reach([front])].filter((f) => f.startsWith('app/')); const page = readFileSync(front, 'utf8');
// A screen that is still being drawn is left off the menu, not broken.
const drawn = (id) => existsSync(`app/modules/${id}/view.js`) && !(process.env.SKIP ?? '').split(',').includes(id);
for (const f of used) if (f.endsWith('.js')) {
  let s = readFileSync(f, 'utf8'); s = s.replace(/styles\(import\.meta\.url[^)]*\)/g, 'null').replaceAll('import.meta.url', `new URL(${JSON.stringify(f)}, document.baseURI).href`).replace(/import\('[^']*vendor\/supabase[^']*'\)/g, 'Promise.reject(new Error("Example only."))');
  if (f.endsWith('shell/registry.js')) { s = s.split('\n').filter((l) => { const m = /^\s*M\('\w+', '(\w+)'/.exec(l); return !m || drawn(m[1]); }).join('\n').replace(/view: \(\) => import\(`\.\.\/modules\/\$\{id\}\/view\.js`\)/, 'view: SCREENS[id]'); }
  if (f.endsWith('shell/frame.js')) s = s.replace(/\(\) => import\(`\.\.\/modules\/\$\{id\}\/view\.js`\)/, 'SCREENS[id]');
  if (/SCREENS\[id\]/.test(s)) s = `const SCREENS = { ${readdirSync('app/modules').filter(drawn).map((id) => `${id}: () => import('../modules/${id}/view.js')`).join(', ')} };\n${s}`;
  put(join(work, f), s);
}
if (!existsSync(join(work, 'app/shell/registry.js')) || !/SCREENS\[id\]/.test(readFileSync(join(work, 'app/shell/registry.js'), 'utf8')) || !/SCREENS\[id\]/.test(readFileSync(join(work, 'app/shell/frame.js'), 'utf8'))) { console.error('The way screens are opened has changed: teach this file.'); process.exit(1); }
execFileSync('npx', ['--yes', 'esbuild@0.25.12', join(work, 'app/main.js'), '--bundle', '--format=esm', '--target=es2022', '--legal-comments=inline', '--log-level=warning', `--outfile=${join(out, 'app.js')}`], { stdio: 'inherit' });
const linked = [...page.matchAll(/rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]); const css = [...linked, ...used.filter((f) => f.endsWith('.css') && !linked.includes(f))]; put(join(out, 'app.css'), css.map((f) => `/* ${f} */\n${readFileSync(f, 'utf8').replace(/url\(['"]?[^'")]*\/([^/'")]+\.woff2)['"]?\)/g, "url('$1')")}`).join('\n')); for (const f of used.filter((x) => x.endsWith('.woff2'))) cpSync(f, join(out, f.split('/').pop()));
const house = /key: '([^']+)'/.exec(readFileSync('app/home/runtime.js', 'utf8'))[1]; const [, stage, variant] = /stage: '([^']+)', variant: '([^']+)'/.exec(readFileSync('app/home/runtime.js', 'utf8'));
for (const f of [`data/buildings/${house}/building.json`, `data/buildings/${house}/stages/${stage}.json`, `data/buildings/${house}/variants/${variant}.json`, ...readdirSync('data/fixtures').map((x) => `data/fixtures/${x}`)]) { mkdirSync(dirname(join(out, f)), { recursive: true }); cpSync(f, join(out, f)); }
put(join(out, 'start.js'), `// Example only: nothing here can reach the database.\nglobalThis.__HH_CONFIG__ = { url: '' };\n${readFileSync('app/boot.js', 'utf8')}`);
const ABOUT = 'A working home control app to try, with an invented house and household. A slowly turning line drawing of the house shows lights, heating, Wi-Fi and people; hold a lamp to switch it. Screens for energy, security, shopping, recipes, cleaning rounds, birthdays, bills and renovation projects. Also called a smart home dashboard, home hub or household planner.';
put(join(out, 'index.html'), page.replace(', viewport-fit=cover', '').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, '').replace(/<link rel="(?:stylesheet|manifest|icon|apple-touch-icon)"[^>]*>\n/g, '').replace('<script src="app/boot.js"></script>', '<script src="start.js"></script>\n<link rel="stylesheet" href="app.css">').replace('app/main.js', 'app.js').replace(/<title>[^<]*<\/title>/, `<title>House and Home, to try</title>\n<meta name="claude:search" content="${ABOUT}">`));
// The drawing was measured from a real house. Where it is, is nobody's
// business but its owner's.
const plain = (t) => t.replace(/48-ameysford-road/gi, 'larch-house').replace(/\b48 Ameysford Road[^"';.]*/gi, 'Larch House').replace(/Ameysford Road/gi, 'the road').replace(/Ferndown|Dorset|\bBH22\b[^"]*/gi, 'an example town');
for (const e of readdirSync(out, { recursive: true, withFileTypes: true })) if (e.isFile() && /\.(json|js)$/.test(e.name)) { const f = join(e.parentPath, e.name); writeFileSync(f, plain(readFileSync(f, 'utf8'))); }
renameSync(join(out, 'data/buildings', house), join(out, 'data/buildings/larch-house'));
rmSync(work, { recursive: true, force: true }); const all = readdirSync(out, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name).slice(out.length + 1)); console.log(`${out}: ${all.length} files\n${all.join('\n')}`);
