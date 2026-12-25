// publish.mjs - gather what the website needs, and only that, into a
// folder. Anything not named here is not on the website.
//   node tools/publish.mjs _site
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

const out = process.argv[2] ?? '_site'; const NEEDS = ['index.html', '404.html', 'app', 'data/fixtures', 'data/buildings']; const ALSO = ['manifest.webmanifest', 'sw.js', 'icons', 'app.html', 'assets', 'model3d', 'planner'];
const KEEP = /\.(html|js|css|json|webmanifest|png|svg|woff2|txt)$|LICENSE/; rmSync(out, { recursive: true, force: true }); let n = 0; let size = 0;
const copy = (p) => { const s = statSync(p); if (s.isDirectory()) { for (const f of readdirSync(p)) copy(join(p, f)); return; } if (!KEEP.test(p) || p.includes('/sources/')) return; mkdirSync(dirname(join(out, p)), { recursive: true }); cpSync(p, join(out, p)); n += 1; size += s.size; };
for (const p of NEEDS) { if (!existsSync(p)) { console.error(`The website needs ${p}, and it is not here.`); process.exit(1); } copy(p); } for (const p of ALSO) if (existsSync(p)) copy(p);
console.log(`${out}: ${n} files, ${(size / 1e6).toFixed(1)} MB`);
