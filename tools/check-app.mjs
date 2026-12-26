// check-app.mjs - every screen, in a real browser, at five sizes and in
// both themes, then the things a thumb does to it. Example data only.
//
//   node tools/check-app.mjs            the lot, about a minute
//   node tools/check-app.mjs bills      one screen
//   node tools/check-app.mjs hand       only what a thumb does
//   node tools/check-app.mjs joined     only what leads where, and what follows what
//
// It fails on: anything written to the console as an error, a page
// wider than its screen, something to press under 24px (or under 40px
// on a touch screen, bar links in a sentence), text cut off, a page
// without exactly one h1, a field that makes a phone zoom, an unnamed
// button, and grey text too faint to read.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AsyncLocalStorage } from 'node:async_hooks';
import { serve, browser } from './look.mjs';

const only = process.argv.slice(2).filter((a) => !a.startsWith('-')); const AT = '2027-01-14T18:20';
const SCREENS = [['phone', 390, 844, true], ['small', 320, 640, true], ['ipad', 820, 1180, true], ['landscape', 1180, 820, true], ['wide', 1440, 900, false]];
let routes = [];
const wrong = new Map(); const bad = (where, what) => { const k = what; if (!wrong.has(k)) wrong.set(k, new Set()); wrong.get(k).add(where); };

/** Runs in the page. Everything it finds wrong with what is showing. */
function inspect(touch) {
  const out = []; const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.opacity !== '0' && !e.closest('.sr, .skip, [hidden], [inert]'); }; const name = (e) => `${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).split(' ')[0]} "${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 30)}"`;
  if (document.documentElement.scrollWidth > innerWidth + 1) { const w = [...document.querySelectorAll('.app__main *')].find((e) => vis(e) && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('[data-scrolls], .layers, .scrolls')); out.push(`wider than the screen${w ? `: ${name(w)}` : ''}`); }
  const h1 = [...document.querySelectorAll('h1')].filter((e) => e.getClientRects().length); if (h1.length !== 1) out.push(`${h1.length} main headings`); if (!document.querySelector('main#main')) out.push('no main landmark');
  for (const e of document.querySelectorAll('a[href], button, input, select, textarea, [role=button], summary')) {
    if (!vis(e) || e.disabled) continue; const r = e.getBoundingClientRect(); const inText = e.tagName === 'A' && e.parentElement.matches('p, li, dd, span') && e.parentElement.textContent.trim().length > e.textContent.trim().length; const grown = ['::before', '::after'].map((q) => getComputedStyle(e, q)).find((q) => q.content !== 'none' && q.position === 'absolute' && getComputedStyle(e).position !== 'static' && parseFloat(q.height) > r.height); const box = grown ? { height: parseFloat(grown.height), width: Math.max(r.width, parseFloat(grown.width)) } : e.matches('input[type=checkbox], input[type=radio], input[type=range]') ? (e.closest('label') ?? e).getBoundingClientRect() : getComputedStyle(e, '::after').position === 'absolute' && getComputedStyle(e, '::after').content !== 'none' && getComputedStyle(e).position === 'static' ? e.offsetParent.getBoundingClientRect() : r; const min = touch ? 40 : 24;
    if (!inText && (box.height < min - 0.5 || box.width < 24)) out.push(`small to press: ${name(e)} ${Math.round(box.width)}x${Math.round(box.height)}`);
    if (!e.matches('input, select, textarea') && !(e.getAttribute('aria-label') || e.textContent.trim() || e.title)) out.push(`no name: ${e.outerHTML.slice(0, 80)}`);
    if (e.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]), select, textarea')) { if (parseFloat(getComputedStyle(e).fontSize) < 16) out.push(`a phone would zoom: ${name(e)}`); if (!(e.labels?.length || e.getAttribute('aria-label') || e.getAttribute('aria-labelledby'))) out.push(`field with no label: ${e.name || e.outerHTML.slice(0, 60)}`); }
  }
  const px = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); const rgb = (c) => { px.clearRect(0, 0, 1, 1); px.fillStyle = c; px.fillRect(0, 0, 1, 1); return px.getImageData(0, 0, 1, 1).data; }; const lum = ([r, g, b]) => { const f = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const seen = new Set();
  for (const e of document.querySelectorAll('.app__main *')) {
    const text = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()); if (!text || !vis(e) || e.closest('svg, canvas, [aria-disabled=true], :disabled, .draw')) continue; const s = getComputedStyle(e);
    if (parseFloat(s.fontSize) < 12) out.push(`tiny text: ${name(e)} ${s.fontSize}`);
    if (s.overflow === 'hidden' && s.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 2 && s.whiteSpace === 'nowrap') out.push(`cut off: ${name(e)}`);
    let b = e; let bg = null; while (b && !bg) { const c = rgb(getComputedStyle(b).backgroundColor); if (c[3] > 250) bg = c; b = b.parentElement; } bg ??= rgb(getComputedStyle(document.body).backgroundColor); const key = `${s.color}|${bg.join()}`; if (seen.has(key)) continue; seen.add(key);
    const a = lum(rgb(s.color)); const c = lum(bg); const ratio = (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05); const big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.6 && +s.fontWeight >= 600); if (ratio < (big ? 3 : 4.5)) out.push(`faint: ${name(e)} ${ratio.toFixed(1)}:1`);
  }
  const ids = [...document.querySelectorAll('[id]')].map((e) => e.id); const twice = ids.find((id, i) => ids.indexOf(id) !== i); if (twice) out.push(`id used twice: ${twice}`); if (/\b(NaN|undefined|null|\[object)\b|Infinity/.test(document.querySelector('.app__main')?.innerText ?? '')) out.push(`nonsense on the page: ${/.{0,24}(NaN|undefined|null|\[object|Infinity).{0,16}/.exec(document.querySelector('.app__main').innerText)[0]}`);
  return out;
}

const web = await serve(); const b = await browser(); const t0 = Date.now(); let looks = 0; let joined = '';
// Each walk says where it had got to, and no walk speaks for another. A
// slow machine is given time: this asks whether a screen opens, not how fast.
const lane = new AsyncLocalStorage(); const PATIENCE = 25_000;
async function open([size, width, height, touch], theme) {
  const ctx = await b.newContext({ viewport: { width, height }, hasTouch: touch, reducedMotion: 'reduce' }); const p = await ctx.newPage(); let at = 'opening';
  p.on('console', (m) => { if (m.type() === 'error') bad(at, `console: ${m.text().slice(0, 200)}`); }); p.on('pageerror', (e) => bad(at, `thrown: ${e.message}`)); p.on('request', (r) => { if (!r.url().startsWith(`http://127.0.0.1:${web.port}`) && !/^(data|blob):/.test(r.url())) bad(at, `asked another site: ${new URL(r.url()).host}`); });
  await p.addInitScript((t) => { globalThis.__HH_CONFIG__ = { url: '' }; localStorage.setItem('hh-mode', 'example'); localStorage.setItem('hh-theme', t); localStorage.setItem('hh-turn', 'off'); }, theme);
  await p.goto(`http://127.0.0.1:${web.port}/${process.env.PAGE ?? 'index.html'}?at=${AT}#/today`); await p.evaluate(async () => { const { caught, home, failed } = await import('/app/home/runtime.js'); const t = Date.now(); while (!(home.value && caught.value >= 1)) { if (failed.value || Date.now() - t > 60_000) throw new Error(failed.value ?? 'the house never caught up'); await new Promise((f) => setTimeout(f, 50)); } await new Promise((f) => setTimeout(f, 60)); });
  return { p, close: () => ctx.close(), at: (x) => { at = x; lane.getStore().at = x; } };
}
/** One page per kind of pointer and theme, resized between looks: the
 *  week behind the house is only lived through once each. */
async function sweep(touch, theme) {
  const sizes = SCREENS.filter((x) => x[3] === touch); const s = await open(sizes[0], theme);
  for (const [size, width, height] of sizes) {
    await s.p.setViewportSize({ width, height });
    for (const id of routes) {
      const where = `${id} ${size} ${theme}`; s.at(where); await s.p.evaluate((h) => { location.hash = h; }, `#/${id}`);
      await s.p.waitForSelector(`.app__main:not(:has([aria-busy=true])) [data-screen="${id}"] h1`, { timeout: PATIENCE }).catch(() => bad(where, 'never finished opening'));
      await s.p.waitForTimeout(100); for (const w of await s.p.evaluate(inspect, touch)) bad(where, w); looks += 1;
    }
  }
  await s.close();
}

/** What a thumb does. */
async function thumb() {
  const s = await open(SCREENS[0], 'dark'); const { p } = s; const ok = (c, what) => { if (!c) bad('by hand', what); }; const st = (id) => p.evaluate(async (i) => (await import('/app/home/runtime.js')).stateOf(i), id);
  s.at('switching a lamp'); await p.evaluate(() => { location.hash = '#/house'; }); await p.waitForSelector('.draw canvas'); const lamp = await p.evaluate(async () => (await import('/app/home/runtime.js')).home.value.house.devices.find((d) => d.kind === 'lamp' && d.status === 'in_use').id); const was = (await st(lamp)).on;
  await p.evaluate(async (id) => (await import('/app/home/control.js')).hold(id), lamp); await p.waitForTimeout(150); ok((await st(lamp)).on === !was, 'holding a lamp switches it'); const undo = p.locator('.toast button', { hasText: 'Undo' }).first(); ok(await undo.count(), 'and offers Undo'); if (await undo.count()) { await undo.click(); await p.waitForTimeout(150); ok((await st(lamp)).on === was, 'Undo puts it back'); }
  s.at('a door'); const lock = await p.evaluate(async () => (await import('/app/home/runtime.js')).home.value.house.devices.find((d) => d.kind === 'lock').id); await p.evaluate(async (id) => (await import('/app/home/control.js')).send(id, { locked: false }), lock); await p.waitForTimeout(150); ok((await st(lock)).locked, 'a lock does not open on a tap');
  s.at('a sheet'); await p.evaluate(async (id) => (await import('/app/home/control.js')).open(id), lamp); await p.waitForSelector('dialog[open]'); for (const w of await p.evaluate(inspect, true)) bad('device sheet phone dark', w); await p.keyboard.press('Escape'); await p.waitForTimeout(400); ok(!(await p.locator('dialog[open]').count()), 'Escape closes a sheet');
  s.at('find'); await p.keyboard.press('/'); await p.waitForSelector('dialog[open] input'); await p.keyboard.type('kitchen'); await p.waitForTimeout(300); ok(await p.inputValue('dialog[open] input') === 'kitchen', 'the search box is ready to type in'); ok(await p.locator('dialog[open] .row__open').count() > 1, 'finding "kitchen" finds things'); for (const w of await p.evaluate(inspect, true)) bad('find phone dark', w);
  s.at('moving about'); for (let i = 0; i < 3 && await p.locator('dialog[open]').count(); i += 1) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); } await p.evaluate(() => { location.hash = '#/bills'; }); await p.waitForSelector('[data-screen=bills] h1'); await p.waitForTimeout(300); { const at = await p.evaluate(() => [document.activeElement?.tagName, document.activeElement?.className, scrollY, !!document.querySelector('dialog[open]')].join()); ok(at.startsWith('H1,') && at.endsWith(',0,false'), `a new screen starts at the top, with its title in focus (${at})`); } await p.evaluate(() => scrollTo(0, 500)); await p.evaluate(() => { location.hash = '#/people'; }); await p.waitForSelector('[data-screen=people] h1'); await p.waitForTimeout(200); await p.goBack(); await p.waitForSelector('[data-screen=bills] h1'); await p.waitForTimeout(500); ok(await p.evaluate(() => Math.abs(scrollY - 500) < 3), 'going back goes to where you were');
  s.at('signing out'); await p.evaluate(() => { location.hash = '#/money'; }); await p.waitForSelector('[data-screen=money] h1'); await p.evaluate(() => { document.documentElement.dataset.before = ''; import('/app/data/session.js').then((m) => m.signOut()); }); await p.waitForSelector('html:not([data-before]) #app h1', { timeout: PATIENCE }).catch(() => bad('by hand', 'signing out loads the page afresh')); ok(await p.evaluate(() => location.hash === '#/'), 'signing out goes back to the start');
  const torn = await (await b.newContext()).newPage(); let served = 0; await torn.addInitScript(() => { globalThis.__HH_CONFIG__ = { url: '' }; }); await torn.route('**/app/shell/frame.js', (r) => { served += 1; return served === 1 ? r.fulfill({ contentType: 'text/javascript', body: 'export const older = 1;' }) : r.continue(); }); await torn.goto(`http://127.0.0.1:${web.port}/`); await torn.waitForSelector('.app__main h1', { timeout: PATIENCE }).catch(() => bad('by hand', 'half of an old version is put right by itself')); await torn.context().close();
  const old = await (await b.newContext()).newPage(); await old.addInitScript(() => { globalThis.__HH_CONFIG__ = { url: '' }; }); await old.goto(`http://127.0.0.1:${web.port}/roadmap.html`); await old.waitForURL(/\/#\/projects\?tab=roadmap$/, { timeout: PATIENCE }).catch(() => bad('by hand', 'an address from the first site opens the screen that took its place')); await old.context().close();
  await s.close();
}
/** One system, not thirty screens. A thing changed in one place has
 *  changed in all of them, and every link leads to what it names. */
async function together() {
  const s = await open(SCREENS[0], 'light'); const { p } = s; p.setDefaultTimeout(PATIENCE); const ok = (c, what) => { if (!c) bad('joined up', what); };
  const to = async (hash) => { await p.evaluate((h) => { location.hash = h; }, hash); await p.waitForSelector(`.app__main:not(:has([aria-busy=true])) [data-screen="${/^#\/([a-z-]*)/.exec(hash)[1] || 'today'}"] h1`, { timeout: PATIENCE }); await p.waitForTimeout(80); }; const says = (sel = '.app__main') => p.locator(sel).first().innerText(); const line = async (id) => { await to('#/household'); return says(`.app__main a[href="#/${id}"], .app__main .row:has(a[href="#/${id}"])`); }; const n = (t) => +(/\d+/.exec(t)?.[0] ?? 0);
  s.at('a job ticked on Today'); const due = n(await line('chores')); await to('#/today'); const job = p.locator('.app__main section', { has: p.locator('h2', { hasText: 'Jobs' }) }).locator('.row').first(); const title = (await job.locator('.row__title').innerText()).trim(); const pressing = await p.evaluate(async (t) => { const { rows, today } = await import('/app/data/store.js'); const { need } = await import('/app/domain/chores.js'); const c = rows('chores').find((x) => x.title === t); return c.kind !== 'admin' && need(c, rows('chore_logs'), today()) >= 1 ? 1 : 0; }, title); await job.locator('[role=checkbox]').click(); await p.waitForTimeout(120); const after = n(await line('chores')); ok(after === due - pressing, `"${title}" ticked on Today is not counted off in Jobs`);
  const room = await p.evaluate(async (t) => { const { rows } = await import('/app/data/store.js'); const { home } = await import('/app/home/runtime.js'); const { roomsFor } = await import('/app/domain/chores.js'); const c = rows('chores').find((x) => x.title === t); return c && roomsFor(c, home.value.building)[0]?.id; }, title); if (room) { await to(`#/house?room=${room}`); const row = p.locator('.row', { has: p.locator('.row__title', { hasText: title }) }).first(); if (await row.count()) ok(/Done today/.test(await row.innerText()), `"${title}" ticked on Today does not show as done in its room`); }
  s.at('something added from Find'); const list = n(await line('shopping')); await p.keyboard.press('/'); await p.waitForSelector('dialog[open] input'); await p.keyboard.type('buy marmalade'); await p.keyboard.press('Enter'); await p.waitForTimeout(150); await p.keyboard.press('Escape'); await p.waitForTimeout(100); await p.keyboard.press('Escape'); await p.waitForTimeout(300); ok(n(await line('shopping')) === list + 1, 'a thing added from Find is not counted in Shopping'); await to('#/shopping'); ok(/marmalade/i.test(await says()), 'nor is it on the list'); await to('#/today'); ok((await says()).includes(`${list + 1} to buy`), 'nor on Today');
  s.at('a date put in the calendar'); await to('#/calendar'); await p.locator('.calendar-top input').fill('Damp survey today 11pm'); await p.keyboard.press('Enter'); await p.waitForTimeout(150); await to('#/today'); ok(/Damp survey/.test(await says()), 'a date put in the calendar is not on Today'); await p.keyboard.press('/'); await p.waitForSelector('dialog[open] input'); await p.keyboard.type('damp survey'); await p.waitForTimeout(200); ok(/Damp survey/.test(await says('dialog[open] .sched')), 'nor in Find'); await p.keyboard.press('Escape'); await p.waitForTimeout(100); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  s.at('a link inside a sheet'); await to('#/goals/trips'); await p.locator('dialog[open] a', { hasText: 'Weekend by the sea' }).click(); await p.waitForTimeout(500); ok(await p.evaluate(() => location.hash.startsWith('#/calendar?event=') && document.querySelector('dialog[open] h2')?.innerText === 'Weekend by the sea'), 'a goal does not open the date that goes towards it'); await p.locator('dialog[open] a', { hasText: 'Weekends away' }).click(); await p.waitForTimeout(500); ok(await p.evaluate(() => location.hash === '#/goals/trips' && document.querySelector('dialog[open] h2')?.innerText === 'Weekends away'), 'and the date does not lead back to the goal');
  s.at('a lamp switched from its room'); const lamp = await p.evaluate(async () => { const h = (await import('/app/home/runtime.js')).home.value; const d = h.house.devices.find((x) => x.kind === 'lamp' && x.status === 'in_use'); return { id: d.id, room: d.room, name: d.name, on: h.house.state(d.id).on }; }); await to(`#/house?room=${lamp.room}`); await p.locator('.row', { has: p.locator('.row__title', { hasText: lamp.name }) }).locator('[role=switch]').first().click(); await p.waitForTimeout(200); await to('#/lights'); ok(await p.evaluate(async (l) => (await import('/app/home/runtime.js')).stateOf(l.id).on !== l.on, lamp), 'a lamp switched in its room is still as it was on Lights');
  await s.close();
}
/** Every sort of link from every sort of screen, however deep: it opens,
 *  and on the thing it names. */
async function follow() {
  const sort = (h) => h.replace(/=[^&]*/g, '=').replace(/^(#\/[a-z-]+)\/[^/?]+/, '$1/x'); const seen = new Set(); const ways = new Set(); const queue = all.map((id) => ({ h: `#/${id}`, from: 'the menu' })); let tried = 0; const until = Date.now() + 150_000;
  const { p, at, close } = await open(SCREENS[0], 'light'); p.setDefaultTimeout(PATIENCE);
  let was = 'opening'; while (queue.length && Date.now() < until) {
    const { h, from } = queue.shift(); tried += 1; at(`${from} to ${h}`);
    await p.evaluate((x) => { location.hash = x; }, h); const id = /^#\/([a-z-]*)/.exec(h)[1] || 'today'; const here = await p.waitForSelector(`.app__main:not(:has([aria-busy=true])) [data-screen="${id}"] h1`).then(() => true, () => false); await p.waitForTimeout(70);
    if (!here) bad(`${from} to ${h}, after ${was}`, `a link leads nowhere: ${await p.evaluate(() => `${location.hash}, showing ${document.querySelector('[data-screen]')?.dataset.screen ?? 'nothing'}${document.querySelector('.app__main [aria-busy=true]') ? ', still waiting' : ''}`)}`); else if (await p.evaluate(() => /^(Not here|Nothing here)|moved or never was|is not in this handbook/im.test(document.querySelector('.app__main').innerText))) bad(`${from} to ${h}`, 'a link leads to something that is not there');
    else for (const x of await p.$$eval('.app__main a[href^="#/"], dialog[open] a[href^="#/"]', (l) => l.map((a) => a.getAttribute('href')))) { const way = `${sort(h)} ${sort(x)}`; if (!seen.has(x) && !ways.has(way)) { seen.add(x); ways.add(way); queue.push({ h: x, from: h }); } }
    was = h;
  }
  await close();
  if (queue.length) console.log(`     ${queue.length} links not reached in the time`); joined = `, ${tried} links followed`;
}
const first = await lane.run({}, () => open(SCREENS[0], 'dark')); const all = await first.p.evaluate(async () => { const r = await import('/app/shell/registry.js'); return [...r.PLACES, ...r.MODULES, r.SYSTEM].map((x) => x.id); }); await first.close();
const built = (id) => existsSync(join(process.env.ROOT ?? fileURLToPath(new URL('..', import.meta.url)), `app/modules/${id}/view.js`)); routes = all.filter((id) => (!only.length || only.includes(id)) && built(id)); for (const id of all.filter((x) => !built(x))) bad(id, 'on the menu, and there is no screen for it');
const jobs = !routes.length ? [] : [true, false].flatMap((touch) => ['dark', 'light'].map((t) => () => sweep(touch, t))); if (!only.length || only.includes('hand')) jobs.unshift(thumb); if (!only.length || only.includes('joined')) jobs.unshift(together, follow); const lanes = Array.from({ length: Math.max(2, Math.min(4, +(process.env.LANES ?? 4))) }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await lane.run({ at: 'opening' }, () => j().catch((e) => bad(`the check itself, ${lane.getStore().at}`, e.message.split('\n').slice(0, 3).join(' ')))); }); await Promise.all(lanes); await b.close(); web.close();
for (const [what, where] of wrong) console.log(`FAIL ${what}\n     ${[...where].slice(0, 4).join(', ')}${where.size > 4 ? ` and ${where.size - 4} more` : ''}`); 
console.log(`\nApp: ${looks} looks at ${routes.length} screens${joined} in ${Math.round((Date.now() - t0) / 1000)} s, ${wrong.size ? `${wrong.size} things wrong` : 'nothing wrong'}`); process.exit(wrong.size ? 1 : 0);
