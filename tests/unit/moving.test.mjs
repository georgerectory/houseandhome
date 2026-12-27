// Moving in: the list, what the household's own lists already answer, and
// what matters now. Everything here is invented.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as D from '../../app/domain/moving.js';
import { TABLES } from '../../app/data/tables.js';
import { example } from '../../app/data/example.js';

const TODAY = '2027-03-01'; const ALEX = { id: '7f3c1b2a-9d4e-4c11-8a10-000000000001', name: 'Alex', kind: 'member' }; const SAM = { id: '7f3c1b2a-0000-4c11-8a10-000000000002', name: 'Sam', kind: 'member' };
const empty = (x = {}) => ({ records: [], readings: [], bills: [], logins: [], people: [ALEX, SAM], members: [ALEX, SAM], chores: [], logs: [], events: [], products: [], recipes: [], rates: [], spend: [], setup: [], house: { drawn: false, hub: false, kinds: new Set() }, today: TODAY, ...x });
const row = (x) => ({ id: 'r1', status: 'active', ...x }); const tick = (key, state = 'done', on_date = TODAY) => ({ id: `s-${key}`, key, state, on_date });
const at = (a, key) => D.everyThing(a).find((t) => t.key === key); const keysOn = (day) => tick(D.KEYS_DAY, 'done', day);

test('about sixty to seventy-five things, each in a group and said in plain words', () => {
  const home = D.THINGS.filter((t) => t.group !== 'app'); assert.ok(home.length >= 60 && home.length <= 75, String(home.length)); assert.equal(new Set(D.THINGS.map((t) => t.key)).size, D.THINGS.length);
  const ids = new Set(D.GROUPS.map((g) => g.id)); const kinds = new Set(['fact', 'job', 'date', 'bill', 'person', 'paper']);
  for (const t of D.THINGS) {
    assert.ok(ids.has(t.group) && kinds.has(t.kind), t.key); assert.match(t.title, /^[A-Z][a-z]+ /, t.key); assert.doesNotMatch(t.title, /^(The|A|Your|Is|What|Where)\b/, `${t.key} begins with a verb`);
    assert.ok(t.why && t.why.length < 260, `${t.key} says why`); assert.doesNotMatch(`${t.title} ${t.why}`, /not looked up|%|score|streak|\p{Extended_Pictographic}/iu, t.key); for (const f of [t.fits].flat().filter(Boolean)) assert.ok(D.FITS[f], `${t.key} fits ${f}`);
  }
});

test('the first evening is ten things', () => { assert.deepEqual(D.THINGS.filter((t) => t.group === 'evening').map((t) => t.key), ['meters', 'stop-tap', 'gas-lever', 'fuse-board', 'smoke-alarms', 'co-alarm', 'keys', 'heating', 'alarm', 'two-numbers']); });

test('every way of answering is one that is there', () => {
  const edit = readFileSync(new URL('../../app/home/edit.js', import.meta.url), 'utf8'); const shell = readFileSync(new URL('../../app/shell/registry.js', import.meta.url), 'utf8');
  for (const t of D.THINGS) for (const w of [t.where, ...(t.parts ?? []).map((p) => p.where)].filter(Boolean)) {
    if (w.ask) { const kept = w.keeps('Somewhere'); for (const k of Object.keys(kept)) assert.ok(TABLES[w.list].cols.includes(k), `${t.key}: ${k}`); } else if (w.list) { assert.match(edit, new RegExp(`\\n  ${w.list}: \\{`), t.key); for (const k of Object.keys(w.give)) assert.ok(TABLES[w.list].cols.includes(k), `${t.key}: ${k}`); } else if (w.to) assert.ok(shell.includes(`'${/^#\/([a-z]+)/.exec(w.to)[1]}'`), w.to); else assert.ok(w.say || w.copy, t.key);
  }
});

test('what is asked for in place is then found, so it is never asked again', () => {
  for (const t of D.THINGS.filter((x) => x.where?.ask)) { const kept = row(t.where.keeps(t.where.ask.like)); const a = empty({ [t.where.list]: [kept] }); assert.equal(at(a, t.key).is, 'known', t.key); }
  for (const [key, list, kept] of [['stop-tap', 'records', { title: 'Stopcock: under the sink', kind: 'where' }], ['fuse-board', 'records', { title: 'Consumer unit', kind: 'where', notes: 'Hall cupboard' }], ['mot', 'records', { title: 'Small car', kind: 'mot', ends_on: '2027-09-01' }], ['council-tax', 'bills', { name: 'Council tax', category: 'council_tax' }], ['router', 'logins', { service: 'Broadband and router', where_kept: 'Password manager' }]]) assert.equal(at(empty({ [list]: [row(kept)] }), key).is, 'known', key);
});

test('a form ready filled answers the thing it was opened from', () => {
  const extra = { records: { ends_on: '2028-01-01' }, people: { name: 'Somebody', kind: 'contact' }, chores: {}, readings: { value: 5, on_date: TODAY, unit: 'kwh' } };
  for (const t of D.THINGS.filter((x) => x.where?.list && !x.where.ask && !['locks', 'second-reading', 'birthdays'].includes(x.key))) assert.equal(at(empty({ [t.where.list]: [row({ ...extra[t.where.list], ...t.where.give })] }), t.key).is, 'known', t.key);
});

test('yes is not a place, a closed row is no answer, and the inside tap is not the outside one', () => {
  assert.equal(at(empty({ records: [row({ title: 'Stop tap', kind: 'where' })] }), 'stop-tap').is, 'open'); assert.equal(at(empty({ records: [row({ title: 'Stop tap: under the sink', kind: 'where', status: 'closed' })] }), 'stop-tap').is, 'open');
  const a = empty({ records: [row({ title: 'Outside stop tap: by the gate', kind: 'where' })] }); assert.equal(at(a, 'stop-tap').is, 'open'); assert.equal(at(a, 'outside-tap').is, 'known');
});

test('no code, PIN or password is ever asked for', () => {
  for (const t of D.THINGS) { const w = t.where; if (!/alarm|router|keys/.test(t.key) || !w?.ask) continue; if (w.ask.never) { assert.equal(w.list, 'logins', `${t.key} is kept where no shared screen looks`); assert.match(w.ask.hint, /never/i); } }
  assert.deepEqual(D.THINGS.filter((t) => t.where?.ask?.never).map((t) => t.key), ['keys', 'alarm', 'router']);
  for (const v of ['1234', 'code is 48 21', 'key safe 0-0-0-0']) assert.ok(D.looksLikeCode(v), v); for (const v of ['In the password manager', 'Three sets, one next door', 'Study, 2nd drawer of 3']) assert.equal(D.looksLikeCode(v), null, v);
  for (const t of D.THINGS) assert.doesNotMatch(JSON.stringify([t.where, t.title]), /(what is|type|enter) (the|your) (code|pin|password)/i, t.key);
});

test('two people are two ticks, and one cannot do it for the other', () => {
  const each = D.THINGS.filter((t) => t.each); assert.deepEqual(each.map((t) => t.key), ['licence', 'vote', 'tax-office', 'doctor']);
  const t = D.thing('licence'); const one = tick(D.keyFor(t, ALEX)); assert.equal(at(empty({ setup: [one] }), 'licence').is, 'open'); assert.equal(at(empty({ setup: [one, tick(D.keyFor(t, SAM))] }), 'licence').is, 'done'); assert.equal(at(empty({ setup: [one, tick(D.keyFor(t, SAM), 'not_ours')] }), 'licence').is, 'done');
  assert.equal(at(empty({ setup: [one, tick(D.keyFor(t, SAM))], members: [SAM, ALEX] }), 'licence').is, 'done', 'however the members are sorted');
});

test('every key the database is given is one it takes', () => {
  const ok = /^[a-z0-9-]{2,60}$/; for (const t of D.THINGS) for (const m of [null, ALEX, { id: 'É!?' }]) assert.match(D.keyFor(t, m), ok); for (const f of Object.keys(D.FITS)) assert.match(D.fitKey(f), ok); assert.match(D.KEYS_DAY, ok); assert.notEqual(D.sideOf(ALEX.id), D.sideOf(SAM.id));
});

test('not ours is an answer: it leaves the list, and taking it back returns it', () => {
  const g = (a) => D.groups(D.everyThing(a)).find((x) => x.id === 'evening'); assert.equal(g(empty()).of, 10); assert.equal(g(empty({ setup: [tick('keys', 'not_ours')] })).of, 9); assert.equal(g(empty({ setup: [tick('keys', 'open')] })).of, 10);
  const none = empty({ setup: ['gas', 'boiler', 'fire', 'alarm'].map((f) => tick(D.fitKey(f), 'not_ours')) }); assert.deepEqual(g(none).list.map((t) => t.key), ['meters', 'stop-tap', 'fuse-board', 'smoke-alarms', 'keys', 'heating', 'two-numbers']); assert.deepEqual(at(none, 'meters').parts.map((p) => p.name), ['Electricity', 'Water']);
});

test('renting takes everything an owner does off the list', () => {
  const a = empty({ setup: [tick(D.fitKey('own'), 'not_ours')] }); for (const k of ['stamp-duty', 'home-insurance', 'survey', 'mortgage', 'mortgage-deal', 'title', 'asbestos', 'new-build', 'locks']) assert.equal(at(a, k).is, 'not_ours', k); for (const k of ['stop-tap', 'council-tax', 'contents', 'bins', 'licence', 'neighbours']) assert.equal(at(a, k).is, 'open', k);
});

test('a meter read is kept, though the others are still to do', () => {
  const one = empty({ readings: [row({ meter: 'electricity', value: 100, on_date: TODAY })] }); const m = at(one, 'meters'); assert.equal(m.is, 'open'); assert.ok(m.parts[0].row && !m.parts[1].row);
  assert.equal(at(empty({ readings: ['electricity', 'gas'].map((x) => row({ id: x, meter: x, value: 1, on_date: TODAY })) }), 'meters').is, 'known', 'water may have no meter');
});

test('six dates have a hard end, and none is made up', () => {
  assert.deepEqual(D.THINGS.filter((t) => t.ends).map((t) => t.key).sort(), ['insurance-renewal', 'mortgage-deal', 'new-build', 'post', 'stamp-duty', 'tax-band']); assert.deepEqual(D.hardDates(D.everyThing(empty()), TODAY), []);
  const a = empty({ setup: [keysOn('2026-08-31')], today: '2026-09-01', records: [row({ title: 'Post redirection', kind: 'papers', ends_on: '2026-11-30' }), row({ id: 'r2', title: 'Home insurance', kind: 'insurance', ends_on: '2027-08-20' })], bills: [row({ id: 'b', name: 'Mortgage', category: 'mortgage', deal_ends_on: '2028-08-31' })] });
  assert.deepEqual(D.hardDates(D.everyThing(a), a.today).map((t) => [t.key, t.last]), [['stamp-duty', '2026-09-14'], ['post', '2026-11-30'], ['tax-band', '2027-02-28'], ['insurance-renewal', '2027-08-20'], ['mortgage-deal', '2028-08-31'], ['new-build', '2028-08-31']]);
  assert.ok(!D.hardDates(D.everyThing({ ...a, setup: [...a.setup, tick(D.fitKey('newbuild'), 'not_ours')] }), a.today).some((t) => t.key === 'new-build')); assert.equal(D.monthsOn('2027-12-31', 2), '2028-02-29');
});

test('what matters now follows the day of the keys', () => {
  const now = (a) => D.nowGroup(D.everyThing(a), a).id; assert.equal(now(empty()), 'evening', 'nobody has said when'); assert.equal(now(empty({ setup: [keysOn('2027-04-01')] })), 'before'); assert.equal(now(empty({ setup: [tick(D.KEYS_DAY, 'not_ours')] })), 'before'); assert.equal(now(empty({ setup: [keysOn(TODAY)] })), 'evening'); assert.equal(now(empty({ setup: [keysOn('2026-01-01')] })), 'evening', 'the stop tap still matters a year on');
  const evening = D.THINGS.filter((t) => t.group === 'evening').map((t) => tick(t.key)); assert.equal(now(empty({ setup: [keysOn(TODAY), ...evening] })), 'week', 'when it is done, the next');
  const all = [keysOn('2026-01-01'), ...D.THINGS.flatMap((t) => (t.each ? [tick(D.keyFor(t, ALEX)), tick(D.keyFor(t, SAM))] : [tick(t.key)]))]; assert.equal(now(empty({ setup: all })), 'round');
});

test('what was for before the keys goes when they come, and what still matters stays', () => {
  const a = empty({ setup: [keysOn('2027-02-01')] }); for (const k of ['removals', 'first-box', 'old-devices']) assert.equal(at(a, k).is, 'gone', k); assert.equal(at(a, 'home-insurance').is, 'open'); assert.equal(at(empty({ setup: [keysOn(TODAY)] }), 'first-box').is, 'open', 'not on the day itself');
});

test('what comes round is in order of when, and in a month it can be done', () => {
  const a = empty({ chores: [row({ id: 'c1', title: 'Clear the gutters', every_days: 182, months: [11, 12] }), row({ id: 'c2', title: 'Test the smoke alarms', every_days: 30 })], logs: [{ chore_id: 'c1', done_on: '2026-12-01' }, { chore_id: 'c2', done_on: '2027-02-20' }], records: [row({ title: 'Car MOT', kind: 'mot', ends_on: '2027-03-08' })] });
  assert.deepEqual(D.comesRound(D.everyThing(a), a).map((t) => [t.key, t.on]), [['mot', '2027-03-08'], ['test-alarms', '2027-03-22'], ['gutters', '2027-11-01']]);
});

test('the page for a bad day says where, who, and what is not known', () => {
  const blank = D.whenItGoesWrong(empty()); assert.deepEqual(blank.map((w) => w.id), ['fire', 'gas', 'co', 'water', 'power', 'heat']); assert.ok(blank.every((w) => w.does && w.places.every((p) => p.says === null))); assert.deepEqual(blank.flatMap((w) => w.ring.map((r) => r.phone)), ['999', '0800 111 999', '0800 111 999', '105']);
  const w = D.whenItGoesWrong(empty({ records: [row({ title: 'Stopcock: under the sink', kind: 'where' })], people: [ALEX, row({ name: 'Example Plumbing', relation: 'Plumber', kind: 'contact', trade: true, phone: '01632 960133' })], logins: [row({ service: 'Burglar alarm', where_kept: 'Password manager' })], setup: [tick(D.fitKey('gas'), 'not_ours')] }));
  assert.equal(w.find((x) => x.id === 'water').places[0].says, 'Under the sink'); assert.equal(w.find((x) => x.id === 'water').person.name, 'Example Plumbing'); assert.ok(!w.find((x) => x.id === 'gas').places.some((p) => p.key === 'gas-lever')); assert.doesNotMatch(JSON.stringify(w), /Password manager/, 'nothing kept back is on it');
});

test('the example household answers a good part of it from its own lists', () => {
  const e = example('2027-01-14'); const a = empty({ ...e, logs: e.chore_logs, setup: [], today: '2027-01-14', members: e.people.filter((p) => p.kind === 'member') }); const g = D.groups(D.everyThing(a)); assert.ok(g.reduce((n, x) => n + x.known, 0) >= 25); assert.equal(at(a, 'stop-tap').is, 'known'); assert.equal(at(a, 'council-tax').is, 'known');
});
