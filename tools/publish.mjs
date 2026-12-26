// publish.mjs - gather what the website needs, and only that, into a
// folder. Anything not named here is not on the website. Each version is
// marked by what is in it, and lists its files, so a phone can keep one
// whole version and say when there is another.
//   node tools/publish.mjs _site
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const out = process.argv[2] ?? '_site'; const NEEDS = ['index.html', '404.html', 'manifest.webmanifest', 'sw.js', 'icons', 'app', 'data/fixtures', 'data/buildings'];
const KEEP = /\.(html|js|css|json|webmanifest|png|svg|woff2|txt)$|LICENSE/; const MARK = 'app/version.js'; const files = new Map();
const take = (p) => { if (statSync(p).isDirectory()) { for (const f of readdirSync(p).sort()) take(join(p, f)); return; } if (KEEP.test(p) && !p.includes('/sources/')) files.set(p, readFileSync(p)); };
for (const p of NEEDS) { if (!existsSync(p)) { console.error(`The website needs ${p}, and it is not here.`); process.exit(1); } take(p); }

const hash = createHash('sha256'); for (const [p, body] of files) hash.update(`${p}\0`).update(body); const build = hash.digest('hex').slice(0, 12);
const mark = files.get(MARK).toString(); const marked = mark.replace("export const BUILD = 'here';", `export const BUILD = '${build}';`); if (marked === mark) { console.error(`${MARK} has nowhere to put the mark.`); process.exit(1); } files.set(MARK, Buffer.from(marked));
files.set('files.json', Buffer.from(JSON.stringify({ build, files: [...files.keys()].filter((p) => !['sw.js', '404.html'].includes(p) && !/LICENSE|\.txt$/.test(p)) })));

rmSync(out, { recursive: true, force: true }); let size = 0; for (const [p, body] of files) { mkdirSync(dirname(join(out, p)), { recursive: true }); writeFileSync(join(out, p), body); size += body.length; }
console.log(`${out}: ${files.size} files, ${(size / 1e6).toFixed(1)} MB, version ${build}`);
