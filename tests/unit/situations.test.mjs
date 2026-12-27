// The example on a day when something is up: the lists and the running
// house both say so, and nothing else about them is broken by it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SITUATIONS, happening, stepInto } from '../../app/home/situations.js';
import { UNLIKE, onSuchADay } from '../../app/data/example-day.js';
import { example } from '../../app/data/example.js';
import { TABLES } from '../../app/data/tables.js';
import { composeBuilding } from '../../app/engine/building.js';
import { simulate } from '../../app/sim/run.js';
import { DAY, HOUR, MIN, addDays, atClock, dateKey } from '../../app/kernel/time.js';

const J = (p) => JSON.parse(readFileSync(new URL(`../../data/buildings/larch-house/${p}`, import.meta.url))); const home = composeBuilding(J('building.json'), J('stages/post-extension.json'), J('variants/post-extension--lived-in.json'));
const T = '2027-01-14'; const AT = atClock(T, 1100); const of = (id) => SITUATIONS.find((s) => s.id === id);
const live = (id, start = of(id).at ? atClock(of(id).at.slice(0, 10), +of(id).at.slice(11, 13) * 60 + +of(id).at.slice(14)) : AT) => { const sim = happening(simulate(home, { start, days: 8, lazy: true }), of(id)); sim.catchUp(); return sim; };
const lists = (id, day = (of(id).at ?? T).slice(0, 10)) => of(id).change(example(day), day); const kinds = (sim, k) => sim.house.devices.filter((d) => d.kind === k && d.status === 'in_use');

test('each has a name, a line and somewhere to go', () => {
  assert.equal(new Set(SITUATIONS.map((s) => s.id)).size, 16); for (const s of SITUATIONS) { assert.ok(s.title && /\.$/.test(s.says), s.id); assert.match(stepInto(s), new RegExp(`^\\?as=${s.id}(&at=[\\dT:-]+)?#/today$`)); assert.match(s.id, /^[a-z-]{2,20}$/); } assert.ok(UNLIKE.every(of));
});
test('the lists keep their shape, and the ordinary example is left alone', () => {
  const plain = example(T); assert.equal(onSuchADay(null, plain, T), plain); assert.equal(onSuchADay('new', plain, T), plain); assert.equal(onSuchADay('constructor', plain, T), plain); const kept = JSON.stringify(plain);
  for (const s of SITUATIONS) for (const day of [(s.at ?? T).slice(0, 10), '2026-12-27', '2027-07-20']) {
    const all = s.change(day === T ? plain : example(day), day);
    for (const [t, list] of Object.entries(all)) { assert.ok(TABLES[t], t); assert.equal(new Set(list.map((r) => r.id)).size, list.length, `${s.id} ${t} on ${day}`); assert.ok(!/undefined|NaN/.test(JSON.stringify(list)), `${s.id} ${t}`); const cols = TABLES[t].cols; if (cols.length) for (const r of list) if (String(r.id).startsWith('as-')) for (const k of Object.keys(r)) assert.ok(k === 'id' || cols.includes(k), `${s.id} ${t}.${k}`); }
  }
  assert.equal(JSON.stringify(plain), kept);
});
// What the database would refuse is not an edge case: it cannot happen.
const SQL = readdirSync(new URL('../../supabase/schema/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(new URL(`../../supabase/schema/${f}`, import.meta.url), 'utf8')).join('\n');
const needed = (table) => { const m = new RegExp(`create table if not exists public\\.${table} \\(([\\s\\S]*?)\\n\\);`).exec(SQL); return m ? [...m[1].matchAll(/^\s+(\w+)\s+[^,\n]*?not null/gm)].map((x) => x[1]) : []; };
test('no row is one the database would refuse for a blank', () => {
  assert.ok(needed('home_chores').includes('minutes')); for (const s of [{ id: null, change: (a) => a }, ...SITUATIONS]) { const all = s.change(example(T), T); for (const [t, list] of Object.entries(all)) for (const k of needed(TABLES[t].table)) for (const r of list) assert.notEqual(r[k], null, `${s.id} ${t}.${k}`); }
});
test('away: nobody in, no water, and nothing ticked', () => {
  const sim = live('away'); assert.ok(sim.house.people().every((p) => !p.home && !p.approaching)); for (const d of [1, 2, 3]) assert.equal(sim.house.history.daily('litres').get(addDays(T, -d)), 0); assert.ok(kinds(sim, 'lock').every((d) => sim.house.state(d.id).locked)); assert.ok(kinds(sim, 'alarm').every((d) => sim.house.state(d.id).armed === 'away'));
  const all = lists('away'); assert.ok(!all.chore_logs.some((l) => l.done_on > addDays(T, -4))); assert.ok(all.meals.filter((m) => m.on_date > addDays(T, -4) && m.on_date < addDays(T, 3)).every((m) => m.label === 'Away')); assert.ok(all.events.some((e) => e.title === 'Away' && e.all_day));
});
test('a guest uses the house, which does not take her for one of them', () => {
  const sim = live('guest'); assert.equal(sim.house.people().length, 2); const usual = simulate(home, { start: AT, days: 8 }); const y = addDays(T, -1); assert.ok(sim.house.history.daily('litres').get(y) > usual.house.history.daily('litres').get(y)); assert.ok(sim.folk.staying(AT)[0].home); assert.equal(lists('guest').meals.find((m) => m.on_date === T).servings, 3);
});
test('ill, and nights: each is where they would be', () => {
  const ill = live('ill', atClock(T, 700)); assert.equal(ill.folk.where(ill.folk.people[1], atClock(T, 700)).room, ill.folk.rooms.bed); assert.ok(!lists('ill').chores.some((c) => c.assigned_to === 'sam'));
  const sim = live('nights', atClock(T, 780)); const alex = (m, d = 0) => sim.folk.where(sim.folk.people[0], atClock(addDays(T, d), m)); assert.equal(alex(780).what, 'asleep'); assert.equal(alex(120).home, false); assert.equal(alex(1380).home, false); assert.equal(alex(1439).approaching, false, 'midnight is not the way home'); assert.equal(alex(410).approaching, true); assert.equal(alex(1300, 2).home, true);
});
test('a power cut: a gap, one line to say so, and everything back', () => {
  const sim = live('cut'); const gap = sim.house.history.range('watts', AT - 3 * HOUR, AT).filter(([, v]) => v === null).length; assert.ok(gap > 110 && gap < 130, `${gap} minutes`); const said = sim.house.events.filter((e) => /power was off/.test(e.text ?? '')); assert.equal(said.length, 1); assert.match(said[0].text, /2 hours/);
  assert.ok(sim.house.devices.filter((d) => d.status === 'in_use').every((d) => sim.house.state(d.id).online !== false)); assert.ok(sim.house.history.daily('kwh').get(T) > 0.5);
});
test('the internet down: the router says so, no data, no radio, and the house runs', () => {
  const sim = live('offline'); assert.equal(sim.house.state(kinds(sim, 'router')[0].id).up, false); assert.ok(kinds(sim, 'speaker').every((d) => !sim.house.state(d.id).playing)); const last = sim.house.history.range('watts', AT - HOUR, AT).at(-1)[1]; assert.ok(last > 50); assert.equal(sim.house.history.range('down', AT - HOUR, AT - MIN).at(-1)[1], 0);
});
test('a leak: the sensor, the valve, and no more water', () => {
  const sim = live('leak'); assert.ok(kinds(sim, 'leak').some((d) => sim.house.state(d.id).alert)); assert.equal(sim.house.state(kinds(sim, 'stopcock')[0].id).open, false); assert.ok(sim.house.history.range('lpm', AT - 20 * MIN, AT).every(([, v]) => !v)); assert.ok(lists('leak').events.some((e) => /Plumber/.test(e.title)));
});
test('a frost: the coldest night, no boiler, and the rooms cooling', () => {
  const sim = live('frost'); const t = sim.now; const out = sim.house.history.range('outside', t - 10 * HOUR, t).map((x) => x[1]).filter((v) => v !== null); assert.ok(Math.min(...out) < -5 && Math.min(...out) > -12, String(Math.min(...out))); assert.equal(sim.house.state(kinds(sim, 'boiler')[0].id).online, false); assert.ok(sim.faults.has('boiler'));
  const temp = (h) => sim.house.history.range(`temp:${sim.folk.rooms.living}`, t - h * HOUR, t - h * HOUR + 5 * MIN)[0][1]; assert.ok(temp(5) - temp(0.2) > 1.5, `${temp(5)} to ${temp(0.2)}`); assert.equal(sim.house.history.range('gas', t - HOUR, t - MIN).at(-1)[1], 0);
});
test('things that stopped: three say nothing, and one says the same for ever', () => {
  const sim = live('quiet'); const off = sim.house.devices.filter((d) => sim.house.state(d.id).online === false).map((d) => d.kind).sort(); assert.deepEqual(off, ['boiler', 'contact', 'motion']); const stuck = kinds(sim, 'motion').find((d) => d.room === sim.folk.rooms.bath); assert.ok(sim.now - sim.house.state(stuck.id).heard > 2.9 * DAY); assert.notEqual(sim.house.state(stuck.id).online, false);
});
test('a new router: what is on the Wi-Fi is lost, and what is not is not', () => {
  const sim = live('router'); const wifi = sim.house.devices.filter((d) => d.status === 'in_use' && d.joined.by === 'wifi'); const lost = wifi.filter((d) => sim.house.state(d.id).online === false); assert.equal(wifi.length - lost.length, 2); assert.ok(sim.house.devices.filter((d) => d.joined.by !== 'wifi').every((d) => sim.house.state(d.id).online !== false));
  const tries = sim.house.events.filter((e) => /No answer/.test(e.text ?? '')).length; assert.ok(tries < 12, `${tries} times nothing answered`);
});
test('late, leap day, Christmas and too much of everything', () => {
  const late = lists('late'); assert.ok(late.orders.some((o) => o.status === 'placed' && o.arrives_on === addDays(T, -6))); const w = late.bills.find((b) => b.name === 'Water').id; const paid = late.spend.filter((s) => s.bill_id === w).sort((a, b) => a.on_date.localeCompare(b.on_date)).slice(-2); assert.equal(paid[0].amount, paid[1].amount); assert.ok(late.spend.every((s) => s.on_date < T));
  assert.ok(lists('leap').people.some((p) => p.birthday === '1996-02-29')); const c = lists('christmas'); assert.deepEqual(c.meals.filter((m) => m.on_date === '2026-12-25').map((m) => [m.meal, m.servings]), [['lunch', 8], ['dinner', 4]]); const sim = live('christmas'); assert.ok(sim.house.people().every((p) => p.home)); sim.runTo(sim.now + 5 * HOUR); assert.equal(sim.folk.staying(sim.time()).filter((p) => p.home).length, 6); assert.equal(dateKey(sim.time()), '2026-12-25');
  const m = lists('messy'); assert.ok(m.people.length > 70 && m.basket.length > 60 && m.bills.some((b) => b.amount === null)); const h = live('messy').house; assert.ok(kinds({ house: h }, 'lamp').length > 24 && h.devices.some((d) => d.name.length > 60));
});
