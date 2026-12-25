// check-hub.mjs - the hub in a real browser: served, signed in to, a
// lamp switched, a door refused without a PIN. Example house, temporary
// folder, a spare port.
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startHub, readConfig } from '../hub/index.js';
import { browser, SIZES } from './look.mjs';

const dir = mkdtempSync(join(tmpdir(), 'hub-look-')); const shots = process.argv[2]; const hub = await startHub({ folder: dir, config: { ...readConfig(dir), port: 0, host: '127.0.0.1' } }); hub.door.setPassphrase('alex', 'a long enough phrase'); hub.door.setPin('alex', '246810');
const b = await browser(); const p = await (await b.newContext({ viewport: SIZES.ipad, deviceScaleFactor: 1.5, hasTouch: true })).newPage(); const wrong = [];
p.on('console', (m) => { if (m.type() === 'error' && !/status of 409/.test(m.text())) wrong.push(m.text()); }); p.on('pageerror', (e) => wrong.push(`thrown: ${e.message}`)); const ok = (c, what) => { if (!c) wrong.push(what); console.log(`${c ? '  ok  ' : '  NO  '}${what}`); }; const shot = async (n) => { if (shots) await p.screenshot({ path: join(shots, `hub-${n}.png`) }); };
try {
  await p.addInitScript(() => { globalThis.__HH_CONFIG__ = { url: '' }; localStorage.setItem('hh-panel', 'hall'); localStorage.setItem('hh-mode', 'example'); });
  await p.goto(`http://127.0.0.1:${hub.port}/`); await p.fill('input[name=name]', 'alex'); await shot('door'); await p.fill('input[name=passphrase]', 'a long enough phrase'); await p.click('dialog button.btn--main'); await p.waitForSelector('dialog', { state: 'detached' }); await p.waitForTimeout(3000); await shot('today'); ok(await p.locator('.draw canvas').count() === 1 && !(await p.locator('.draw--none').count()), 'the house is drawn');
  const lamp = hub.house.devices.find((d) => d.kind === 'lamp' && d.status === 'in_use'); const was = hub.house.state(lamp.id).on; await p.evaluate(async (id) => { const m = await import('/app/home/control.js'); m.hold(id); }, lamp.id); await p.waitForTimeout(700);
  ok(hub.house.state(lamp.id).on !== was, 'a press in the page switches the lamp in the house'); ok(await p.evaluate(async ([id, v]) => (await import('/app/home/runtime.js')).stateOf(id).on !== v, [lamp.id, was]), 'and the page shows what the lamp said');
  const lock = hub.house.devices.find((d) => d.kind === 'lock'); await p.evaluate(async (id) => { const m = await import('/app/home/control.js'); m.send(id, { locked: false }, { confirmed: true }); }, lock.id); await p.waitForSelector('.pin'); ok(hub.house.state(lock.id).locked, 'a wall panel cannot unlock by itself'); await p.waitForTimeout(350); await shot('pin');
  for (const k of '246810') await p.click(`.pin__key:text-is("${k}")`); await p.click('.pin .btn--main'); await p.waitForSelector('.pin', { state: 'detached' }); await p.waitForTimeout(400); ok(!hub.house.state(lock.id).locked, 'with a PIN it does'); ok(hub.house.commands.some((c) => c.device === lock.id && c.stage === 'applied' && c.who === 'Alex'), 'and the record says who');
  ok(await p.evaluate(async () => (await import('/app/home/runtime.js')).home.value.house.history.daily('kwh').size >= 7), 'the week of readings came across'); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing wider than the screen');
  for (const id of await p.evaluate(async () => { const r = await import('/app/shell/registry.js'); return [...r.PLACES, ...r.MODULES, r.SYSTEM].map((x) => x.id); })) { if (!existsSync(new URL(`../app/modules/${id}/view.js`, import.meta.url))) continue; const n = wrong.length; await p.evaluate((h) => { location.hash = h; }, `#/${id}`); await p.waitForSelector(`[data-screen="${id}"] h1`, { timeout: 8000 }).catch(() => wrong.push(`${id} never opened`)); await p.waitForTimeout(120); if (wrong.length > n) wrong.splice(n, wrong.length, `${id}: ${wrong.slice(n).join('; ')}`); } for (const w of wrong) console.log(`  !!  ${w}`);
} finally { await b.close(); await hub.stop(); rmSync(dir, { recursive: true, force: true }); }
process.exit(wrong.length ? 1 : 0);
