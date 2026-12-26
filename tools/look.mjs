// look.mjs - one picture of one screen, from the real browser.
//   node tools/look.mjs '#/bills' phone light [out.png] [--at 2027-01-14T18:20] [--do "js"] [--full] [--wait 4000]
// Sizes: phone, small, ipad, wide. Prints any console error, and says if
// the page is wider than the screen. Example data only, never the
// database.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = fileURLToPath(new URL('..', import.meta.url)); const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
export const serve = (from = process.env.ROOT ?? root) => new Promise((done) => { const s = createServer(async (q, r) => { try { let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p === '/') p = '/index.html'; const b = await readFile(join(from, p)); r.writeHead(200, { 'content-type': TYPE[extname(p)] ?? 'application/octet-stream' }); r.end(b); } catch { const lost = await readFile(join(from, '404.html')).catch(() => 'no'); r.writeHead(404, { 'content-type': 'text/html' }); r.end(lost); } }); s.listen(0, '127.0.0.1', () => done({ port: s.address().port, close: () => s.close() })); });
export const SIZES = { phone: { width: 390, height: 844 }, small: { width: 320, height: 640 }, ipad: { width: 820, height: 1180 }, wide: { width: 1440, height: 900 } };
export async function browser() { let pw; try { pw = await import('playwright'); } catch { pw = createRequire('/')('playwright'); } const { chromium } = pw.default ?? pw; return chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2); const opt = (n) => { const i = args.indexOf(n); if (i < 0) return null; const [, v] = args.splice(i, 2); return v; }; const has = (n) => { const i = args.indexOf(n); if (i < 0) return false; args.splice(i, 1); return true; };
  const at = opt('--at') ?? '2027-01-14T18:20'; const act = opt('--do'); const wait = +(opt('--wait') ?? 4500); const full = has('--full'); const [route = '#/', size = 'phone', theme = 'dark', out = `/tmp/look-${process.pid}.png`] = args;
  const web = await serve(); const b = await browser(); const p = await (await b.newContext({ viewport: SIZES[size], deviceScaleFactor: 1.5, hasTouch: size !== 'wide' })).newPage();
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|GroupMarker/.test(m.text())) console.log(`${m.type()}: ${m.text().slice(0, 400)}`); }); p.on('pageerror', (e) => console.log(`thrown: ${e.message}\n${e.stack?.split('\n').slice(1, 3).join('\n')}`));
  await p.addInitScript((t) => { globalThis.__HH_CONFIG__ = { url: '' }; localStorage.setItem('hh-theme', t); localStorage.setItem('hh-turn', 'off'); }, theme);
  await p.goto(`http://127.0.0.1:${web.port}/${process.env.PAGE ?? 'index.html'}?at=${at}${route}`); await p.waitForTimeout(wait); if (act) { await p.evaluate(act); await p.waitForTimeout(1200); }
  await p.screenshot({ path: out, fullPage: full }); const [w, i, t] = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.title]); console.log(`${out}  "${t}"${w > i ? `  TOO WIDE: ${w} on ${i}` : ''}`); await b.close(); web.close();
}
