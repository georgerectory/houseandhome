// What comes round again, in the diary, in what is typed and in the file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { atClock, clockLabel, dateKey, local } from '../../app/kernel/time.js';
import { roundOn, roundAgain, timesOf } from '../../app/domain/when.js';
import { read } from '../../app/domain/capture.js';
import { calendar } from '../../app/modules/calendar/ics.js';

const at = (key, h, m = 0) => atClock(key, h * 60 + m);
const E = (key, h, x = {}) => ({ id: 'e1', title: 'Pilates', starts_at: at(key, h), ends_at: at(key, h + 1), all_day: false, status: 'planned', repeats: 'week', repeats_until: null, skips: [], ...x });
const TODAY = '2027-01-13'; // a Wednesday

test('a weekly date keeps its hour through both clock changes', () => {
  const all = roundAgain([E('2027-03-23', 19)], '2027-03-20', '2027-11-10');
  assert.ok(all.length > 30); assert.ok(all.every((e) => clockLabel(local(e.starts_at).minutes) === '19:00'), 'seven stays seven'); assert.ok(all.every((e) => e.ends_at - e.starts_at === 3600e3));
  assert.deepEqual([all[0].id, all[0].series, all[0].first, all[1].first], ['e1@2027-03-23', 'e1', true, false]);
});
test('the 31st of a month falls on the last day of a shorter one, and comes back', () => {
  const e = E('2027-01-31', 9, { repeats: 'month' }); assert.deepEqual(roundOn(e, '2027-01-01', '2027-05-31'), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31']);
  assert.deepEqual(roundOn(E('2028-02-29', 9, { repeats: 'year' }), '2028-01-01', '2032-12-31'), ['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']);
});
test('looked up far ahead, it is the same days as counting from the first', () => {
  for (const repeats of ['day', 'week', 'fortnight', 'month', 'year']) { const e = E('2027-01-31', 9, { repeats }); const all = roundOn(e, '2027-01-01', '2031-12-31'); assert.deepEqual(roundOn(e, '2030-03-10', '2031-12-31'), all.filter((k) => k >= '2030-03-10'), repeats); }
});
test('one left out is left out, and it stops when it was told to', () => {
  assert.deepEqual(roundOn(E('2027-01-05', 19, { skips: ['2027-01-12'], repeats_until: '2027-01-26' }), '2027-01-01', '2027-12-31'), ['2027-01-05', '2027-01-19', '2027-01-26']);
});
test('days that run into the window from before it are in it', () => {
  const e = { ...E('2027-01-01', 0), all_day: true, starts_at: at('2027-01-01', 0), ends_at: at('2027-01-03', 23, 59), repeats: 'month' };
  const [x] = roundAgain([e], '2027-02-03', '2027-02-10'); assert.equal(dateKey(x.starts_at), '2027-02-01'); assert.equal(dateKey(x.ends_at), '2027-02-03');
});
test('something that does not repeat is left exactly as it was', () => { const e = E('2027-01-05', 19, { repeats: null }); assert.equal(roundAgain([e], '2027-01-01', '2027-12-31')[0], e); });

test('what is typed is read as it is meant', () => {
  const r = (t) => read(t, { today: TODAY, at: 600 });
  const every = r('Pilates every Tuesday 7pm until 30 June'); assert.deepEqual([every.kind, every.title, every.key, every.minutes, every.repeats, every.until], ['event', 'Pilates', '2027-01-19', 19 * 60, 'week', '2027-06-30']);
  const row = timesOf(every); assert.deepEqual([row.repeats, row.repeats_until], ['week', '2027-06-30']);
  assert.equal(r('Football every other Friday 6pm').repeats, 'fortnight'); assert.equal(r('Dentist Tuesday 3pm').repeats ?? null, null);
  const jo = r("Jo's birthday 3 March 1985"); assert.deepEqual([jo.kind, jo.name, jo.birthday], ['birthday', 'Jo', '1985-03-03']); assert.equal(r("Jo's birthday 3 March").birthday, '1900-03-03');
});

test('the file says it comes round, by the clock on the wall', () => {
  const text = calendar({ events: [E('2027-01-05', 19, { skips: ['2027-01-12'], repeats_until: '2027-06-29' })], stamp: at(TODAY, 10) });
  assert.match(text, /DTSTART;TZID=Europe\/London:20270105T190000/); assert.match(text, /RRULE:FREQ=WEEKLY;UNTIL=20270629T/); assert.match(text, /EXDATE;TZID=Europe\/London:20270112T190000/); assert.match(text, /BEGIN:VTIMEZONE/);
  assert.match(calendar({ events: [E('2027-01-31', 9, { repeats: 'month' })], stamp: 0 }), /FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1/);
  assert.doesNotMatch(calendar({ events: [E('2027-01-31', 9, { repeats: null })], stamp: 0 }), /RRULE|VTIMEZONE/);
});
