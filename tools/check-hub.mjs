// check-hub.mjs - the hub in a real browser: served, signed in to, a
// lamp switched, a door refused without a PIN, an offered rule accepted
// and another declined. Example house, temporary folder, spare ports.
import http from 'node:http';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startHub, readConfig } from '../hub/index.js';
import { browser, SIZES } from './look.mjs';

// Something to stand in for the database: it goes on offering the same
// two rules whatever was answered, as the real one may for an hour.
const OFFERS = [
  { id: 'offer-yes', key: 'lamps-late', kind: 'rule', name: 'Lamps off, late', why: 'Asked for in the check.', body: { when: [{ type: 'time', at: '23:50' }], then: [{ type: 'set', target: { kind: 'lamp' }, set: { on: false } }] } },
  { id: 'offer-no', key: 'fan-noon', kind: 'rule', name: 'Fan at noon', why: 'Asked for in the check.', body: { when: [{ type: 'time', at: '12:00' }], then: [{ type: 'set', target: { kind: 'fan' }, set: { on: true } }] } },
];
let asks = 0; const cloud = http.createServer((q, r) => { r.setHeader('content-type', 'application/json'); if (q.url.startsWith('/auth/')) r.end('{"access_token":"x","expires_in":3600}'); else { if (q.url.startsWith('/rest/v1/home_rules')) asks += 1; r.end(JSON.stringify(q.url.startsWith('/rest/v1/home_rules') ? OFFERS : [])); } }); await new Promise((f) => { cloud.listen(0, '127.0.0.1', f); });
const dir = mkdtempSync(join(tmpdir(), 'hub-look-')); const shots = process.argv[2]; let ahead = 0; const start = () => startHub({ folder: dir, now: () => Date.now() + ahead, config: { ...readConfig(dir), port: 0, host: '127.0.0.1', cloud: { url: `http://127.0.0.1:${cloud.address().port}`, household: 'h', property: 'p' } } });
/** An hour passes, so the hub goes and asks again. */
const anHour = async () => { const n = asks; ahead += 61 * 60_000; hub.step(); for (let i = 0; i < 200 && asks === n; i++) await new Promise((f) => { setTimeout(f, 20); }); await new Promise((f) => { setTimeout(f, 300); }); return asks > n; };
let hub = await start(); hub.door.setPassphrase('alex', 'a long enough phrase'); hub.door.setPin('alex', '246810');
const b = await browser(); const p = await (await b.newContext({ viewport: SIZES.ipad, deviceScaleFactor: 1.5, hasTouch: true })).newPage(); const wrong = [];
p.on('console', (m) => { if (m.type() === 'error' && !/status of 409/.test(m.text())) wrong.push(m.text()); }); p.on('pageerror', (e) => wrong.push(`thrown: ${e.message}`)); const ok = (c, what) => { if (!c) wrong.push(what); console.log(`${c ? '  ok  ' : '  NO  '}${what}`); }; const shot = async (n) => { if (shots) await p.screenshot({ path: join(shots, `hub-${n}.png`) }); };
try {
  await p.addInitScript(() => { globalThis.__HH_CONFIG__ = { url: '' }; localStorage.setItem('hh-panel', 'hall'); localStorage.setItem('hh-mode', 'example'); });
  await p.goto(`http://127.0.0.1:${hub.port}/`); await p.fill('input[name=name]', 'alex'); await shot('door'); await p.fill('input[name=passphrase]', 'a long enough phrase'); await p.click('dialog button.btn--main'); await p.waitForSelector('dialog', { state: 'detached' }); await p.waitForTimeout(3000); await shot('today'); ok(await p.locator('.draw canvas').count() === 1 && !(await p.locator('.draw--none').count()), 'the house is drawn');
  const lamp = hub.house.devices.find((d) => d.kind === 'lamp' && d.status === 'in_use'); const was = hub.house.state(lamp.id).on; await p.evaluate(async (id) => { const m = await import('/app/home/control.js'); m.hold(id); }, lamp.id); await p.waitForTimeout(700);
  ok(hub.house.state(lamp.id).on !== was, 'a press in the page switches the lamp in the house'); ok(await p.evaluate(async ([id, v]) => (await import('/app/home/runtime.js')).stateOf(id).on !== v, [lamp.id, was]), 'and the page shows what the lamp said');
  const lock = hub.house.devices.find((d) => d.kind === 'lock'); await p.evaluate(async (id) => { const m = await import('/app/home/control.js'); m.send(id, { locked: false }, { confirmed: true }); }, lock.id); await p.waitForSelector('.pin'); /* What was asked and not how the lock stands: one of the pretend people may be coming in with a key. */ const unlocked = () => hub.house.commands.filter((c) => c.device === lock.id && c.settings?.locked === false && c.stage === 'applied').length; ok(unlocked() === 0, 'a wall panel cannot unlock by itself'); await p.waitForTimeout(350); await shot('pin');
  for (const k of '246810') await p.click(`.pin__key:text-is("${k}")`); await p.click('.pin .btn--main'); await p.waitForSelector('.pin', { state: 'detached' }); await p.waitForTimeout(400); ok(unlocked() === 1, 'with a PIN it does'); ok(hub.house.commands.some((c) => c.device === lock.id && c.stage === 'applied' && c.who === 'Alex'), 'and the record says who');
  ok(await p.evaluate(async () => (await import('/app/home/runtime.js')).home.value.house.history.daily('kwh').size >= 7), 'the week of readings came across'); { const had = hub.house.events.length; await p.waitForTimeout(250); ok(await p.evaluate(async () => (await import('/app/home/runtime.js')).home.value.house.events.length) >= had, `and all ${had} events`); } ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing wider than the screen');
  for (const id of await p.evaluate(async () => { const r = await import('/app/shell/registry.js'); return [...r.PLACES, ...r.MODULES, r.SYSTEM].map((x) => x.id); })) { if (!existsSync(new URL(`../app/modules/${id}/view.js`, import.meta.url))) continue; const n = wrong.length; await p.evaluate((h) => { location.hash = h; }, `#/${id}`); await p.waitForSelector(`[data-screen="${id}"] h1`, { timeout: 8000 }).catch(() => wrong.push(`${id} never opened`)); await p.waitForTimeout(120); if (wrong.length > n) wrong.splice(n, wrong.length, `${id}: ${wrong.slice(n).join('; ')}`); } 
  // On somebody's own device: the wall panel above is not offered anything.
  const q = await (await b.newContext({ viewport: SIZES.phone, deviceScaleFactor: 2, hasTouch: true })).newPage(); q.on('pageerror', (e) => wrong.push(`thrown: ${e.message}`)); await q.addInitScript(() => { globalThis.__HH_CONFIG__ = { url: '' }; localStorage.setItem('hh-mode', 'example'); });
  await q.goto(`http://127.0.0.1:${hub.port}/#/automations`); await q.fill('input[name=name]', 'alex'); await q.fill('input[name=passphrase]', 'a long enough phrase'); await q.click('dialog button.btn--main'); await q.waitForSelector('[data-screen="automations"] h1'); await q.waitForTimeout(1500);
  const offer = (name) => q.locator('.automations__offer', { hasText: name }); const press = async (name, word) => { await offer(name).getByRole('button', { name: word }).click(); await offer(name).waitFor({ state: 'detached', timeout: 4000 }).catch(() => {}); return !(await offer(name).count()); };
  ok(await anHour() && await q.locator('.automations__offer').count() === 2, 'both offers reach a page already open'); if (shots) await q.screenshot({ path: join(shots, 'hub-offers.png') });
  ok(await p.evaluate(async () => (await import('/app/home/from-hub.js')).hub.value.offers.length) === 0, 'and never the wall panel');
  ok(await press('Lamps off, late', 'Accept') && hub.house.rules.find((r) => r.id === 'lamps-late')?.enabled === true, 'Accept puts the rule in the house, switched on'); ok(await q.evaluate(async () => (await import('/app/home/runtime.js')).home.value.house.rules.some((r) => r.id === 'lamps-late' && r.enabled)), 'and in the page');
  ok(await press('Fan at noon', 'Decline') && !hub.house.rules.some((r) => r.id === 'fan-noon'), 'Decline adds nothing'); ok(await anHour() && !(await q.locator('.automations__offer').count()), 'neither comes back when the hub asks again, though both are still offered');
  await q.reload(); await q.waitForSelector('[data-screen="automations"] h1'); await q.waitForTimeout(1500); ok(!(await q.locator('.automations__offer').count()), 'nor when the page is opened again');
  await hub.stop(); hub = await start(); ok(await anHour() && !hub.keep.get('offers', []).length, 'nor after the hub has been restarted'); for (const w of wrong) console.log(`  !!  ${w}`);
} finally { await b.close(); await hub.stop(); cloud.close(); rmSync(dir, { recursive: true, force: true }); }
process.exit(wrong.length ? 1 : 0);
