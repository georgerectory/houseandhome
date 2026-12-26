// check-offline.mjs - the website as it is published: it opens with no
// connection, a newer version says so and is one press away, and half a
// version is never used. Example data only.
//   node tools/check-offline.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve, browser } from './look.mjs';

const site = mkdtempSync(join(tmpdir(), 'site-')); const wrong = []; const ok = (c, what) => { if (!c) wrong.push(what); }; const t0 = Date.now(); const LONG = 25_000;
execFileSync('node', ['tools/publish.mjs', site]); const web = await serve(site); const b = await browser(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
await ctx.addInitScript(() => { globalThis.__HH_CONFIG__ = { url: '' }; localStorage.setItem('hh-mode', 'example'); localStorage.setItem('hh-turn', 'off'); }); const p = await ctx.newPage(); p.setDefaultTimeout(LONG);
const url = `http://127.0.0.1:${web.port}/`; const here = async (id) => p.waitForSelector(`.app__main:not(:has([aria-busy=true])) [data-screen="${id}"] h1`).then(() => true, () => false); const until = async (fn, ms = LONG) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await p.evaluate(fn).catch(() => false)) return true; await p.waitForTimeout(200); } return false; }; const kept = () => until(async () => (await import(`${location.origin}/app/shell/updates.js`)).kept.value); const go = (id) => p.evaluate((h) => { location.hash = h; }, `#/${id}`);
try {
  await p.goto(url); ok(await here('today'), 'the published site opens'); ok(await kept(), 'it keeps itself on the device');
  await ctx.setOffline(true); await p.reload(); ok(await here('today'), 'it opens again with no connection');
  for (const id of ['shopping', 'recipes', 'projects', 'known', 'house']) { await go(id); ok(await here(id), `${id} opens with no connection, never having been opened before`); }
  await p.waitForSelector('.draw canvas').catch(() => ok(false, 'the house is drawn with no connection'));

  // A newer version, one file of which will not come: nothing changes.
  await ctx.setOffline(false); const list = JSON.parse(readFileSync(join(site, 'files.json'))); const file = join(site, 'app/version.js'); const text = readFileSync(file, 'utf8');
  writeFileSync(join(site, 'files.json'), JSON.stringify({ build: 'half', files: [...list.files, 'app/not-there.js'] })); writeFileSync(file, text.replace(list.build, 'half')); await p.reload(); await here('house'); await p.waitForTimeout(6000); await p.reload(); await here('house');
  ok(await p.evaluate(async () => (await import(`${location.origin}/app/version.js`)).BUILD) === list.build, 'half of a new version is not used');
  writeFileSync(join(site, 'files.json'), JSON.stringify({ build: 'second', files: list.files })); writeFileSync(file, text.replace(list.build, 'second')); await p.reload(); await p.getByRole('button', { name: 'Open it' }).first().click(); ok(await until(async () => (await import(`${location.origin}/app/version.js`)).BUILD === 'second'), 'a newer version opens when asked');
  ok(await p.getByRole('button', { name: 'Open it' }).count() === 0, 'and stops saying so');
} catch (e) { wrong.push(e.message.split('\n').slice(0, 3).join(' ')); }
await b.close(); web.close(); rmSync(site, { recursive: true, force: true }); for (const w of wrong) console.log(`FAIL ${w}`); console.log(`\nWith no connection: ${wrong.length ? `${wrong.length} things wrong` : 'nothing wrong'}, ${Math.round((Date.now() - t0) / 1000)} s`); process.exit(wrong.length ? 1 : 0);
