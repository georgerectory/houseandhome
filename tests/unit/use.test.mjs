// What the house used, measured or typed in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { daily, stretches, rateOn, costOf, signature, forWeather, amount, meanOf } from '../../app/domain/use.js';

const at = (on_date, value, x = {}) => ({ meter: 'electricity', on_date, value, unit: 'kwh', ...x });

test('two readings say how much, spread over the days between', () => {
  const d = daily({ readings: [at('2027-01-01', 1000), at('2027-01-11', 1080)] }, '2026-12-31', '2027-01-12');
  assert.equal(d[0].electricity, null); assert.equal(d[1].electricity, 8); assert.deepEqual(d[1].spread, ['electricity']); assert.equal(d.at(-2).electricity, null, 'the day of the last reading is not known yet'); assert.equal(meanOf(d, 'electricity'), 8);
});
test('a measured day wins over a typed one', () => { const d = daily({ readings: [at('2027-01-01', 0), at('2027-01-03', 20)], days: [{ on_date: '2027-01-02', electricity_kwh: 7 }] }, '2027-01-01', '2027-01-02'); assert.deepEqual(d.map((x) => x.electricity), [10, 7]); assert.deepEqual(d[1].spread, []); });
test('a changed meter and a slip of the finger add nothing', () => {
  assert.equal(stretches([at('2027-01-01', 99980), at('2027-01-05', 3, { new_meter: true }), at('2027-01-07', 23)], 'electricity').length, 1);
  assert.equal(stretches([at('2027-01-01', 500), at('2027-01-05', 480)], 'electricity')[0].wrong, true); assert.equal(daily({ readings: [at('2027-01-01', 500), at('2027-01-05', 480)] }, '2027-01-01', '2027-01-04')[0].electricity, null);
});
test('a gas meter in cubic metres is turned into kWh as a bill does it', () => { assert.ok(Math.abs(amount('gas', 1, 'm3') - 11.22) < 0.01); assert.ok(Math.abs(amount('gas', 1, 'ft3') - 31.77) < 0.05); assert.equal(amount('water', 2, 'm3'), 2000); });
test('each day at the price of that day', () => {
  const rates = [{ fuel: 'gas', unit_price: 0.05, standing: 0.3, starts_on: '2026-10-01', confidence: 'actual' }, { fuel: 'gas', unit_price: 0.06, standing: 0.31, starts_on: '2027-01-01', confidence: 'drafted' }];
  assert.equal(rateOn(rates, 'gas', '2026-12-31').unit, 0.05); assert.equal(rateOn(rates, 'gas', '2027-01-01').unit, 0.06); assert.equal(rateOn(rates, 'gas', '2026-01-01').guess, true); assert.equal(rateOn(rates, 'water', '2027-01-01'), null);
  const c = costOf({ on: '2027-01-02', gas: 10, electricity: null, water: null }, rates, ['gas', 'electricity']); assert.ok(Math.abs(c.gas - 0.91) < 1e-9); assert.equal(c.whole, false); assert.equal(c.electricity, null);
});
test('gas against cold finds the slope that was put in', () => {
  const list = Array.from({ length: 60 }, (_, i) => ({ cold: i % 15, gas: 6 + 4 * (i % 15) })); const s = signature(list); assert.ok(Math.abs(s.slope - 4) < 1e-9 && Math.abs(s.base - 6) < 1e-9 && s.fits > 0.999); assert.equal(Math.round(forWeather(s, [{ cold: 10 }])), 46); assert.equal(signature(list.slice(0, 5)), null);
});
