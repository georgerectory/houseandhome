// gates.mjs - every check there is, in one list, run at once.
//
//   node tools/gates.mjs              all of them
//   node tools/gates.mjs unit app     only these
//
// This is the whole of what is checked: `npm test`, the push gate and
// GitHub all run this file, so what passes here is what passes there.
// Each check is timed, and one that takes over four minutes fails: a
// check too slow to run is a check nobody runs.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, readdirSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const LIMIT = 240_000; const NODE = ['node', '--disable-warning=ExperimentalWarning'];
const pgbin = process.env.PGBIN ?? ['/usr/lib/postgresql'].filter(existsSync).flatMap((d) => readdirSync(d).sort((a, b) => b - a).map((v) => join(d, v, 'bin'))).find((d) => existsSync(join(d, 'initdb')));
// A database of its own, so two runs at once never share one.
const own = mkdtempSync(join(tmpdir(), 'gates-')); chmodSync(own, 0o777); const pg = { PGBIN: pgbin ?? '', PGDIR: join(own, 'pg'), PGSOCK: own, PGPORT: String(5500 + (process.pid % 400)), PGHOST: '', PGPASSWORD: '' };
export const GATES = [
  ['lint', 'How the code is written', [[...NODE, 'tools/lint-frontend.mjs']]],
  ['docs', 'The instructions name only what is there', [[...NODE, 'tools/check-docs.mjs']]],
  ['secrets', 'Nothing private is about to be published', [[...NODE, 'tools/check-secrets.mjs']]],
  ['unit', 'The logic, and the home server', [[...NODE, '--test', 'tests/unit/*.test.mjs']]],
  ['geometry', 'Every drawing is a building', [[...NODE, 'tools/check-geometry.mjs']]],
  ['database', 'The schema, who can see what, and both engines agreeing', [['bash', 'tools/run-sql-tests.sh'], [...NODE, 'tools/parity-check.mjs']], { needs: () => pgbin, why: 'there is no Postgres on this machine' }],
  ['app', 'Every screen, five sizes, both themes', [[...NODE, 'tools/check-app.mjs', 'looks']]],
  ['use', 'What a thumb does, every form, and where every link goes', [[...NODE, 'tools/check-app.mjs', 'hand', 'forms', 'joined']]],
  ['hub', 'The home server, in a browser', [[...NODE, 'tools/check-hub.mjs']]],
  ['offline', 'The website as published, with no connection', [[...NODE, 'tools/check-offline.mjs']]],
  ['road', 'The house-finding sums, on private figures', [[...NODE, 'tools/road-ahead-checksums.mjs']], { needs: () => existsSync('data/road-ahead/kit-extract.json'), why: 'the private figures are not on this machine; the invented ones ran in unit' }],
];
const run = ([cmd, ...args]) => new Promise((done) => { let out = ''; const p = spawn(cmd, args, { env: { ...process.env, ...pg } }); const t = setTimeout(() => { out += '\nStopped: it took more than four minutes.'; p.kill('SIGKILL'); }, LIMIT); p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => { clearTimeout(t); done({ code: code ?? 1, out }); }); p.on('error', (e) => { clearTimeout(t); done({ code: 1, out: e.message }); }); });

const want = process.argv.slice(2); const wrong = want.filter((w) => !GATES.some((g) => g[0] === w)); if (wrong.length) { console.error(`No such check: ${wrong.join(', ')}. There are: ${GATES.map((g) => g[0]).join(', ')}`); process.exit(2); }
const list = GATES.filter((g) => !want.length || want.includes(g[0])); const failed = []; const t0 = Date.now(); const secs = (t) => `${((Date.now() - t) / 1000).toFixed(0)} s`;
async function gate([id, what, steps, { needs, why } = {}]) {
  if (needs && !needs()) { console.log(`skip  ${id.padEnd(9)} ${what}: NOT RUN, ${why}`); return; } const t = Date.now(); let out = '';
  for (const s of steps) { const r = await run(s); out += r.out; if (r.code) { failed.push(id); console.log(`FAIL  ${id.padEnd(9)} ${what} (${secs(t)})\n${(/^(not ok|\s+not ok|FAIL|  NO  |  !!  )/m.test(out) ? out.split('\n').filter((l, i, a) => /^\s*(not ok|FAIL|NO  |!!  |error:|expected:|actual:|\+ |- )/.test(l) || /^\s*(not ok|FAIL)/.test(a[i - 1] ?? '')) : out.split('\n').slice(-40)).slice(0, 80).map((l) => `      ${l}`).join('\n')}`); return; } }
  console.log(`ok    ${id.padEnd(9)} ${what} (${secs(t)})`);
}
// The browser checks take turns; everything else is light enough to run
// beside them.
const BROWSER = ['app', 'use', 'hub', 'offline']; const light = list.filter((g) => !BROWSER.includes(g[0])); const heavy = list.filter((g) => BROWSER.includes(g[0]));
try { await Promise.all([...light.map(gate), (async () => { for (const g of heavy) await gate(g); })()]); } finally { if (existsSync(join(own, 'pg', 'postmaster.pid'))) { const stop = `${pgbin}/pg_ctl -D ${pg.PGDIR} -m immediate stop`; await run(process.getuid?.() === 0 ? ['su', 'postgres', '-c', stop] : ['bash', '-c', stop]); } rmSync(own, { recursive: true, force: true }); }
console.log(failed.length ? `\n${failed.length} failed: ${failed.join(', ')}` : `\nAll good (${secs(t0)})`); process.exit(failed.length ? 1 : 0);
