// The calendar's sums: reading a line, which days are clear, where a job
// goes, and a calendar file another program will accept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ahead, busyWith, daysIn, fitDays, fits, moved, otherMonth, place, readLine, runsOf, span, timesOf, weeks, year } from '../../app/modules/calendar/sums.js';
import { calendar, fold, fileName } from '../../app/modules/calendar/ics.js';
import { goodDays } from '../../app/domain/dates.js';
import { atClock, daysBetween, dowOf, HOUR, MIN } from '../../app/kernel/time.js';

const T = '2027-01-14'; // a Thursday
const read = (text, x = {}) => readLine(text, { today: T, at: 1100, ...x });
const ev = (key, from, hours, x = {}) => ({ id: 'e1', title: 'Lunch', status: 'planned', starts_at: atClock(key, from * 60), ends_at: atClock(key, from * 60) + hours * HOUR, all_day: false, ...x });

test('a line with a day and a time', () => {
  const r = read('Dentist Tuesday 3pm'); assert.deepEqual([r.title, r.key, r.minutes, r.length, r.need], ['Dentist', '2027-01-19', 900, null, false]);
  assert.equal(read('swim tomorrow 7.30am').minutes, 450); assert.equal(read('swim tomorrow 7.30am').title, 'Swim'); assert.equal(read('   '), null);
});
test('how long, said three ways', () => {
  assert.deepEqual([read('Lunch Sat 1-3pm').minutes, read('Lunch Sat 1-3pm').length], [780, 120]);
  assert.deepEqual([read('Walk Sat 11-1pm').minutes, read('Walk Sat 11-1pm').length], [660, 120]);
  const r = read('Hedge Sunday 10am for 2 hours'); assert.deepEqual([r.title, r.minutes, r.length], ['Hedge', 600, 120]); assert.equal(read('Call Sat 9am for half an hour').length, 30);
});
test('days away are whole days, the last one included', () => {
  for (const [text, from, to, n] of [['Away 7 to 14 Aug', '2027-08-07', '2027-08-14', 8], ['Holiday 28 Jul to 4 Aug', '2027-07-28', '2027-08-04', 8], ['Away 28 Dec to 2 Jan', '2027-12-28', '2028-01-02', 6]]) { const r = read(text); const t = timesOf(r); assert.equal(r.days, n); assert.deepEqual(span(t), { from, to }); assert.equal(t.all_day, true); }
  assert.deepEqual(span(timesOf(read('Skip hire', { day: '2027-01-23' }))), { from: '2027-01-23', to: '2027-01-23' });
  // Over the clocks going forward a day is still a day.
  assert.deepEqual(span(timesOf(read('Away 27 to 29 Mar'))), { from: '2027-03-27', to: '2027-03-29' });
});
test('no day: it asks, unless one is chosen or the time settles it', () => {
  assert.equal(read('Plumber').need, true); assert.equal(read('Plumber', { day: '2027-02-02' }).key, '2027-02-02'); assert.equal(read('Plumber today').need, false); assert.equal(read('Plumber 14 Jan').need, false);
  assert.equal(read('Tea 5pm').key, '2027-01-15'); assert.equal(read('Tea 8pm').key, T);
});
test('moving keeps the length', () => {
  const e = ev('2027-01-16', 9.25, 0.75); const m = moved(e, read('x Monday 4pm')); assert.equal(m.starts_at, atClock('2027-01-18', 960)); assert.equal(m.ends_at - m.starts_at, 45 * MIN);
  const day = moved(e, read('x Monday')); assert.equal(day.starts_at, atClock('2027-01-18', 555)); assert.equal(day.all_day, false);
  const trip = { ...timesOf({ key: '2027-01-30', minutes: null, days: 2 }) }; assert.deepEqual(span(moved(trip, read('x 6 Feb'))), { from: '2027-02-06', to: '2027-02-07' });
});

const clearOf = (events, days = 60, weather = null) => goodDays({ events, today: T, days, weather });
test('clear days come in runs', () => {
  const runs = runsOf(clearOf([], 90)); assert.deepEqual([runs[0].key, runs[0].to], ['2027-01-16', '2027-01-17']); const easter = runs.find((r) => r.key === '2027-03-26'); assert.equal(easter.to, '2027-03-29'); assert.equal(easter.days.length, 4);
});
test('outside work is kept off a wet day, and nothing is offered twice', () => {
  const sky = (t) => ({ dryHours: new Date(t).getUTCDay() === 0 ? 1 : 7 }); const jobs = [{ id: 'a', setting: 'indoor', duration_max_minutes: 360 }, { id: 'b', setting: 'outdoor', duration_max_minutes: 300 }, { id: 'c', setting: 'indoor', duration_max_minutes: 240 }];
  const days = clearOf([], 9, sky); const got = fitDays(days, jobs); assert.deepEqual(got.map((d) => [d.key, d.jobs.map((j) => j.id)]), [['2027-01-16', ['a']], ['2027-01-17', ['c']]]);
  const [run] = runsOf(days); assert.deepEqual(fits(run, jobs).map((j) => j.id), ['a', 'b', 'c']); assert.equal(fits({ ...run, days: [run.days[1]] }, jobs).some((j) => j.id === 'b'), false);
});
test('a job goes in the first gap it fits, or takes whole days', () => {
  const events = [ev('2027-01-16', 9.25, 0.75), ev('2027-01-16', 13, 3)]; const [run] = runsOf(clearOf(events)); const at = (m, x = {}) => place(events, run, { duration_max_minutes: m, ...x });
  assert.equal(at(90).starts_at, atClock('2027-01-16', 600)); assert.equal(at(240).starts_at, atClock('2027-01-16', 960)); assert.equal(at(480).starts_at, atClock('2027-01-17', 540));
  const long = at(720); assert.equal(long.all_day, true); assert.deepEqual(span(long), { from: '2027-01-16', to: '2027-01-17' });
});
test('the days ahead: empty working days are left out, a finished thing goes', () => {
  const events = [ev(T, 9, 1), ev('2027-01-16', 13, 3, { id: 'e2' }), { ...ev('2027-01-30', 0, 1, { id: 'e3', title: 'Away' }), ...timesOf({ key: '2027-01-30', minutes: null, days: 2 }) }];
  const list = ahead({ events, clear: clearOf(events), today: T, now: atClock(T, 1100), days: 25, bills: [{ on: '2027-01-16', bill: { id: 'b', name: 'Lunch', amount: 5 } }, { on: '2027-01-21', bill: { id: 'c', name: 'Water', amount: 41 } }] });
  assert.deepEqual(list.map((d) => [d.key, d.to, d.items.map((x) => x.kind).join()]), [[T, T, ''], ['2027-01-16', '2027-01-16', 'event'], ['2027-01-17', '2027-01-17', ''], ['2027-01-21', '2027-01-21', 'bill'], ['2027-01-23', '2027-01-24', ''], ['2027-01-30', '2027-01-30', 'event'], ['2027-02-06', '2027-02-07', '']]);
  assert.equal(list[1].clear, 9); assert.equal(list[1].items[0].b.amount, 5);
});
test('the year accounts for every day once', () => {
  const clear = clearOf([ev('2027-01-16', 9, 10)], 366); const y = year(T, clear); assert.equal(y.length, 12); assert.deepEqual([y[0].id, y[11].id], ['2027-01', '2027-12']); assert.equal(y[0].today, 13);
  const gone = (m) => m.bars.filter((b) => b.is === 'gone').reduce((a, b) => a + b.to - b.from, 0); assert.equal(gone(y[0]), 13); for (const m of y) { const line = m.bars.reduce((a, b) => a + b.to - b.from, 0); assert.equal(line + m.clear, m.days); }
  assert.equal(y[0].clear, 5); assert.deepEqual(y[2].runs.map((r) => r.n), [4]); assert.ok(Math.abs(y[2].runs[0].at * 31 - 27) < 1e-9);
});
test('months, Monday first', () => {
  assert.equal(daysIn('2028-02'), 29); assert.equal(otherMonth('2027-01', -1), '2026-12'); assert.equal(otherMonth('2027-12', 1), '2028-01');
  for (const id of ['2027-01', '2027-02', '2027-03', '2027-08']) { const w = weeks(id); assert.ok(w.every((r) => r.length === 7 && dowOf(r[0]) === 1)); assert.ok(w[0].includes(`${id}-01`) && w.at(-1).includes(`${id}-${daysIn(id)}`)); const all = w.flat(); all.forEach((k, i) => i && assert.equal(daysBetween(all[i - 1], k), 1)); }
  assert.equal(weeks('2027-02').length, 4);
});
test('what is in the way leaves out what blocks nothing', () => { assert.deepEqual(busyWith([ev(T, 13, 1), ev(T, 8.5, 0.5, { kind: 'seasonal', title: 'Bins out' }), ev(T, 21, 1, { title: 'Late' })], T), ['Lunch 13:00']); });

test('the calendar file is to the letter', () => {
  const text = calendar({ stamp: atClock(T, 0), events: [ev('2027-07-03', 13, 2, { title: 'Lunch, then a walk; bring caf\u00e9 cups', location: 'The long way round by the river and back again through the wood', notes: 'One\nTwo' }), { id: 'e9', title: 'Away', ...timesOf({ key: '2027-01-30', minutes: null, days: 2 }) }, ev(T, 9, 1, { status: 'cancelled', title: 'Gone' })], occasions: [{ key: 'birthday-p1-2027', title: 'Rosa\'s birthday', on: '2027-02-02', kind: 'birthday' }, { key: 'mothers-day-2027', title: 'Mother\'s Day', on: '2027-03-07', kind: 'other' }] });
  assert.ok(text.endsWith('END:VCALENDAR\r\n')); assert.ok(text.split('\r\n').every((l) => Buffer.byteLength(l) <= 75 && !l.includes('\n'))); const flat = text.replace(/\r\n /g, '');
  // Summer: one in the afternoon here is noon in UTC.
  assert.match(flat, /DTSTART:20270703T120000Z\r\nDTEND:20270703T140000Z/); assert.match(flat, /SUMMARY:Lunch\\, then a walk\\; bring caf\u00e9 cups/); assert.match(flat, /DESCRIPTION:One\\nTwo/);
  assert.match(flat, /DTSTART;VALUE=DATE:20270130\r\nDTEND;VALUE=DATE:20270201/); assert.ok(!flat.includes('Gone')); assert.equal(flat.match(/RRULE:FREQ=YEARLY/g).length, 1); assert.match(flat, /UID:birthday-p1@houseandhome/);
});
test('a folded line never cuts a letter in half', () => { const line = `SUMMARY:${'\u00e9'.repeat(100)}`; const out = fold(line).split('\r\n'); assert.ok(out.length > 2 && out.every((l) => Buffer.byteLength(l) <= 75)); assert.equal(out.map((l, i) => (i ? l.slice(1) : l)).join(''), line); assert.equal(fileName('Caf\u00e9: lunch!', atClock(T, 0)), 'cafe-lunch-2027-01-14.ics'); });
