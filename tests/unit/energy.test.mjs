import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHistory } from '../../app/kernel/history.js';
import { MIN, HOUR, atClock, addDays } from '../../app/kernel/time.js';
import { priceAt, priced, whole, quarters, hours, running, usual, usualBy, cheapest, drawing, savings, nightWater, sum } from '../../app/modules/energy/sums.js';
import { dayCost, days, only } from '../../app/domain/energy.js';

const TODAY = '2027-01-14'; const near = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`);
const T = { electricity: { unit: 0.25, standing: 0.5 }, gas: { unit: 0.05, standing: 0.3 }, water: { perLitre: 0.004, standing: 0.1 } };
/** A house that draws 1 kW and burns 2 kW of gas, for `n` days and up to `m` minutes of today. */
function steady(n, m = 0) { const h = createHistory(); const from = atClock(addDays(TODAY, -n), 0); const to = atClock(TODAY, m); for (let t = from; t < to; t += MIN) { h.add('watts', t, 1000); h.add('gas', t, 2); h.add('lpm', t, 0); } return h; }

test('a steady kilowatt is a quarter of a unit each quarter hour, and one an hour', () => {
  const h = steady(1, 90); const q = quarters(h, 'electricity', addDays(TODAY, -1)); assert.equal(q.length, 96); near(q.reduce((a, x) => a + x[1], 0), 24);
  const by = hours(quarters(h, 'electricity', TODAY, atClock(TODAY, 90))); near(by[0], 1); near(by[1], 0.5); assert.equal(by[5], null, 'an hour not lived yet is not a nought');
});

test('a day of it costs its units and its standing charges, to the penny', () => {
  const key = addDays(TODAY, -1); const line = running(steady(1), T, key); near(line[0][1], 0.9); near(line.at(-1)[1], 24 * 0.25 + 48 * 0.05 + 0.9);
  near(sum(dayCost({ kwh: 24, gas: 48, litres: 0 }, T)), line.at(-1)[1]);
});

test('a fuel with no price or no meter is left out, never free', () => {
  const house = { devices: [{ kind: 'elec_meter', status: 'in_use' }, { kind: 'gas_meter', status: 'planned' }, { kind: 'water_meter', status: 'in_use' }] };
  assert.deepEqual(Object.keys(priced(house, { electricity: T.electricity, gas: T.gas })), ['electricity']); assert.deepEqual(dayCost({ kwh: 2, gas: 9 }, { electricity: T.electricity }), { electricity: 1 });
  near(running(steady(1), { electricity: T.electricity }, addDays(TODAY, -1)).at(-1)[1], 6.5); const h = steady(1); h.addDaily('kwh', atClock(TODAY, 60), 2); near(days(h, T, TODAY, 1)[0].total, 1);
  const none = days(steady(1), T, TODAY, 1)[0]; assert.deepEqual([none.kwh, none.gas, none.litres, none.cost], [null, null, null, {}], 'a day nobody read is not a day of nothing');
});

test('the usual day is made of whole days only', () => {
  const h = steady(3, 600); assert.equal(whole(h, addDays(TODAY, -1)), true); assert.equal(whole(h, TODAY), false); assert.equal(whole(h, addDays(TODAY, -4)), false);
  const u = usual(h, T, TODAY); assert.equal(u.n, 3); near(u.total, 9.3); near(usualBy(u, atClock(TODAY, 0), atClock(TODAY, 720)), 0.9 + 4.2, 0.01); assert.equal(usual(createHistory(), T, TODAY), null);
});

test('a night price is found across midnight, and a flat one has no best hour', () => {
  const N = { ...T, electricity: { ...T.electricity, rates: [{ from: '23:30', to: '05:30', unit: 0.07 }] } }; const at = (m) => priceAt(N, 'electricity', atClock(TODAY, m));
  assert.deepEqual([at(23 * 60), at(23 * 60 + 30), at(60), at(330)], [0.25, 0.07, 0.07, 0.25]); const b = cheapest(N, atClock(TODAY, 1080)); near(b.price, 0.07); assert.equal(b.from, atClock(TODAY, 23 * 60 + 30)); assert.equal(cheapest(T, atClock(TODAY, 0)), null);
});

test('what is drawing adds up to the meter', () => {
  const s = { kettle: { watts: 2000 }, router: { watts: 14 }, cam: { watts: 6 }, tv: { watts: 0.5 } }; const d = (id, kind) => ({ id, kind, name: id, status: 'in_use' });
  const r = drawing({ devices: [d('kettle', 'kettle'), d('router', 'router'), d('cam', 'camera'), d('tv', 'tv'), d('m', 'elec_meter')] }, 2100, (id) => s[id]);
  near(r.list.reduce((a, x) => a + x.watts, 0) + r.idle.watts + r.rest, 2100); assert.equal(r.list.find((x) => x.id === 'network').count, 2); assert.equal(r.idle.count, 1);
  s.kettle.online = false; assert.ok(!drawing({ devices: [d('kettle', 'kettle')] }, 100, (id) => s[id]).list.length, 'one that has stopped answering is not still boiling');
});

test('nothing is advised from a house with no whole day behind it', () => {
  assert.deepEqual(savings({ house: { devices: [], history: steady(0, 600) }, tariff: T, t: atClock(TODAY, 600) }), []);
  const list = savings({ house: { devices: [], history: steady(7, 600) }, tariff: { electricity: T.electricity }, t: atClock(TODAY, 600) }); near(list.find((x) => x.id === 'always').week, (24 * 365 * 0.25) / 52, 0.05);
});

test('water that never stops at night is a leak, and no reading is neither', () => {
  const h = createHistory(); for (let t = atClock(TODAY, 0); t < atClock(TODAY, 360); t += MIN) h.add('lpm', t, t % HOUR === 0 ? 6 : 0.3); near(nightWater(h, TODAY), 0.3); assert.equal(nightWater(createHistory(), TODAY), null);
});
test('a cost with a fuel missing says which it has', () => { const c = dayCost({ kwh: 2, gas: null, litres: null }, T); assert.equal(only(Object.keys(c)), ', electricity only'); assert.equal(only(Object.keys(dayCost({ kwh: 2, gas: 1, litres: null }, T))), ', electricity and gas only'); assert.equal(only(Object.keys(dayCost({ kwh: 2, gas: 1, litres: 1 }, T))), ''); });
