// situations.mjs - every screen on a phone, on every day when something is
// up in the example (app/home/situations.js).
//
//   node tools/situations.mjs                 all of them
//   node tools/situations.mjs offline leak    only these
//
// It fails on an error, a page that runs off the side, nonsense words, a
// screen with nothing on it, and a screen that says the opposite of what
// is happening. One browser, and two pages at most.
import { writeFileSync } from 'node:fs';
import { serve, browser } from './look.mjs';
import { SITUATIONS } from '../app/home/situations.js';

const args = process.argv.slice(2); const i = args.indexOf('--keep'); const keep = i < 0 ? null : args.splice(i, 2)[1];
const list = SITUATIONS.filter((s) => !args.length || args.includes(s.id)); if (!list.length || args.some((a) => !SITUATIONS.some((s) => s.id === a))) { console.log(`Only these: ${SITUATIONS.map((s) => s.id).join(', ')}`); process.exit(1); }
const AT = '2027-01-14T18:20'; const PATIENCE = 30_000; const wrong = new Map(); const bad = (where, what) => wrong.set(what, [...(wrong.get(what) ?? []), where]); const said = {};

/** What must be found on a screen, and what may be on none of them. The
 *  one looking is Alex, except at the panel, where it is nobody. */
const MUST = {
  away: [['today', /Alex and Sam are out/]], offline: [['network', /Internet down/], ['today', /Internet down/]], leak: [['today', /Water by the kitchen sink/], ['security', /Water shut off/]],
  frost: [['climate', /not answering/i], ['today', /Boiler not answering/]], quiet: [['climate', /not answering/i], ['security', /not answering/i]], router: [['network', /not answering|Not heard/i]], leap: [['occasions', /Ines/]], christmas: [['calendar', /Christmas lunch/]], guest: [['calendar', /Rosa staying/]],
};
const NEVER = {
  all: [/Record player needle/], away: [/\b(Alex|Sam) (is )?(home|in)\b(?! bed)/, /Everybody is in/], offline: [/Internet up/], leak: [/Water on\b/], frost: [/Heating \d+ of/, /The radiator is on/], quiet: [/Heating \d+ of/], cut: [/Not answering/],
  panel: [/Pottery course/, /Winter boots/, /\b(Alex|Sam) (is|are) (out|in|home)\b(?! bed)/, /\u00a3\d[\d,]*(\.\d\d)? (a month|a year|left)/],
};

const web = await serve(); const b = await browser(); const began = Date.now(); let looks = 0;
async function walk(s) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce', timezoneId: 'Europe/London' }); const p = await ctx.newPage(); let at = `${s.id}: opening`; const words = (said[s.id] = {});
  p.on('console', (m) => { if (m.type() === 'error') bad(at, `console: ${m.text().slice(0, 200)}`); }); p.on('pageerror', (e) => bad(at, `thrown: ${e.message}`));
  await p.addInitScript(() => { globalThis.__HH_CONFIG__ = { url: '' }; localStorage.setItem('hh-mode', 'example'); localStorage.setItem('hh-turn', 'off'); });
  try {
    await p.goto(`http://127.0.0.1:${web.port}/?as=${s.id}&at=${s.at ?? AT}#/bills`);
    const routes = await p.evaluate(async () => { const { caught, home, failed } = await import('/app/home/runtime.js'); const t = Date.now(); while (!(home.value && caught.value >= 1)) { if (failed.value || Date.now() - t > 60_000) throw new Error(failed.value ?? 'the house never caught up'); await new Promise((f) => setTimeout(f, 50)); } const { PLACES, MODULES, SYSTEM } = await import('/app/shell/registry.js'); return [...PLACES, ...MODULES, SYSTEM].map((x) => x.id); });
    for (const id of routes) {
      at = `${s.id}: ${id}`; await p.evaluate((h) => { location.hash = h; }, `#/${id}`);
      await p.waitForSelector(`.app__main:not(:has([aria-busy=true])) [data-screen="${id}"] h1`, { timeout: PATIENCE }).catch(() => bad(at, 'never finished opening')); await p.waitForTimeout(60);
      const got = await p.evaluate(() => { const main = document.querySelector('.app__main'); const wide = document.documentElement.scrollWidth > innerWidth + 1; const by = wide && [...main.querySelectorAll('*')].find((e) => e.getClientRects().length && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('[data-scrolls], .layers, .scrolls')); return { text: main?.innerText ?? '', all: document.body.innerText, wide, by: by ? `${by.tagName.toLowerCase()}.${String(by.className?.baseVal ?? by.className).split(' ')[0]}` : '' }; });
      looks += 1; words[id] = got.text; if (got.wide) bad(at, `wider than the screen${got.by && `: ${got.by}`}`); if (got.text.trim().split(/\s+/).length < 5) bad(at, 'nothing on it');
      const odd = /.{0,30}(\bNaN\b|\bundefined\b|\bnull\b|\[object|Infinity|Invalid Date).{0,20}/.exec(got.text); if (odd) bad(at, `nonsense: ${odd[0]}`);
      for (const no of [...NEVER.all, ...(NEVER[s.id] ?? [])]) { const hit = no.exec(got.all); if (hit) bad(at, `says "${hit[0]}"`); }
    }
    for (const [id, yes] of MUST[s.id] ?? []) if (!yes.test(words[id] ?? '')) bad(`${s.id}: ${id}`, `does not say ${yes}`);
  } catch (e) { bad(at, `stopped: ${e.message.split('\n')[0].slice(0, 160)}`); }
  await ctx.close();
}
const todo = [...list]; await Promise.all([0, 1].map(async () => { for (let s = todo.shift(); s; s = todo.shift()) await walk(s); }));
await b.close(); web.close(); if (keep) writeFileSync(keep, JSON.stringify(said));
for (const [what, where] of wrong) console.log(`  ${what}\n      ${where.slice(0, 6).join(', ')}${where.length > 6 ? ` and ${where.length - 6} more` : ''}`);
console.log(`Situations: ${looks} looks at ${list.length} days, ${wrong.size ? `${wrong.size} things wrong` : 'nothing wrong'}, ${Math.round((Date.now() - began) / 1000)}s`); process.exit(wrong.size ? 1 : 0);
