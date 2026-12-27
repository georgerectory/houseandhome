// The one box for everything, about money already spent and meters read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { read, sayRead } from '../../app/domain/capture.js';
import { dayIn, readPast } from '../../app/domain/when.js';
import { occasions } from '../../app/domain/dates.js';

const today = '2027-01-14'; const r = (t, x = {}) => read(t, { today, at: 1100, ...x });
const spent = (t, x) => { const y = r(t, x); return y.kind === 'spend' ? [y.row.amount, y.row.what, y.row.category ?? null, y.row.on_date] : y.kind; };

test('a payment is read as one, with its day and what sort of thing it was', () => {
  assert.deepEqual(spent('spent 12.50 at the bakery'), [12.5, 'Bakery', 'groceries', today]);
  assert.deepEqual(spent('paid 40 for petrol yesterday'), [40, 'Petrol', 'transport', '2027-01-13']);
  assert.deepEqual(spent('I spent \u00a31,240 on a sofa last Saturday'), [1240, 'Sofa', null, '2027-01-09']);
  assert.deepEqual(spent('Paid the window cleaner \u00a315'), [15, 'Window cleaner', null, today]);
  assert.deepEqual(spent('spent 9.99 netflix'), [9.99, 'Netflix', 'bills', today]);
  assert.deepEqual(spent('spent 80p on sweets'), [0.8, 'Sweets', null, today]);
  assert.deepEqual(spent('paid 65.20 to the dentist on 20 December'), [65.2, 'Dentist', 'care', '2026-12-20']);
});
test('the same shop is the same sort of thing as last time', () => {
  assert.deepEqual(spent('spent 30 at Hobbs', { past: [{ what: 'Hobbs', category: 'clothes', on_date: '2026-11-01' }] }), [30, 'Hobbs', 'clothes', today]);
});
test('money not yet paid, minutes, and a payment with nothing said are not payments', () => {
  for (const t of ['pay 40 for petrol', 'spent 20 minutes on the garden', 'paid 2 bills', 'spent 12.50', 'paid 40 for petrol every week', 'ask who paid 40']) assert.notEqual(r(t).kind, 'spend', t);
});
test('a meter reading is read as one, in the unit that meter counts', () => {
  assert.deepEqual(r('electricity meter 4512'), { kind: 'readings', row: { meter: 'electricity', value: 4512, unit: 'kwh', on_date: today }, low: null });
  assert.deepEqual(r('gas reading 3107.4').row, { meter: 'gas', value: 3107.4, unit: 'm3', on_date: today });
  assert.equal(r('gas reading 3107.4', { readings: [{ meter: 'gas', value: 3000, unit: 'ft3', on_date: '2026-12-01' }] }).row.unit, 'ft3');
  assert.equal(r('electric night reading 1,204').row.meter, 'electricity_night');
  assert.deepEqual([r('water meter 211 yesterday').row.on_date, r('water meter 211 yesterday').row.value], ['2027-01-13', 211]);
});
test('a reading below the last one says so', () => {
  const low = r('electricity meter 4512', { readings: [{ meter: 'electricity', value: 4600, unit: 'kwh', on_date: '2027-01-01' }] }); assert.equal(low.low, 4600); assert.match(sayRead(low, () => 'today'), /4,512, today\. Less than last time, 4,600/);
});
test('a meter in the diary, and water for the plants, stay what they were', () => {
  assert.equal(r('gas meter reading Tuesday 3pm').kind, 'event'); assert.equal(r('read the gas meter').kind, 'inbox'); assert.equal(r('water the plants every 3 days').kind, 'chore');
});
test('what was read is said back in words', () => {
  assert.equal(sayRead(r('spent 12.50 at the bakery'), () => 'today'), 'Spent: \u00a312.50, Bakery, today. Food shopping'); assert.equal(sayRead(r('gas reading 3107.4'), () => 'today'), 'Gas meter: 3,107.4, today');
});
test('a day gone by is the last one, never the next', () => {
  assert.equal(readPast('on Thursday', today).key, '2027-01-07'); assert.equal(readPast('20 December', today).key, '2026-12-20'); assert.equal(readPast('three weeks ago', today).key, '2026-12-24'); assert.equal(readPast('29 February', today).key, '2024-02-29'); assert.equal(readPast('nothing said', today).said, false);
});
test('a birthday on 29 February with no year is kept as that day, and has no age', () => {
  assert.equal(dayIn('29 February'), '02-29'); assert.equal(dayIn('31 April'), null);
  const b = r('Jo\'s birthday 29 February'); assert.equal(b.birthday, '1896-02-29');
  const [o] = occasions({ people: [{ id: 'jo', name: 'Jo', birthday: b.birthday }], today }); assert.deepEqual([o.on, o.turning], ['2027-02-28', null]);
});
