import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHistory } from '../../app/kernel/history.js';
import { HOUR, atClock, addDays } from '../../app/kernel/time.js';
import { fullDays, goes, perGo, fridgeSaid } from '../../app/modules/appliances/sums.js';

const TODAY = '2027-01-14'; const T = atClock(TODAY, 1100); const d = { id: 'dish', kind: 'dishwasher', name: 'Dishwasher' }; const ev = (at, active) => ({ type: 'change', device: 'dish', at, active });
function make(state) { const history = createHistory(); const events = [{ type: 'start', at: atClock(addDays(TODAY, -3), 600) }]; for (const n of [2, 1]) { const at = atClock(addDays(TODAY, -n), 1140); events.push(ev(at, true), ev(at + 2 * HOUR, false)); history.setDaily('device:dish', addDays(TODAY, -n), 1.024); } return { events, history, state: () => state }; }

test('only days the record covers from midnight are counted, and never today', () => { assert.deepEqual(fullDays(make({}), T), [addDays(TODAY, -2), addDays(TODAY, -1)]); assert.deepEqual(fullDays({ events: [] }, T), []); });
test('one go costs what is left after a day of doing nothing is taken off', () => {
  const g = perGo(make({ phase: 'idle', watts: 1 }), d, T); assert.deepEqual([g.days, g.times], [2, 2]); assert.ok(Math.abs(g.each - 1) < 1e-9); assert.ok(Math.abs(g.kwh - 2.048) < 1e-9);
  assert.equal(perGo(make({ phase: 'running', watts: 1200 }), d, T).each, null, 'busy, so what it draws idle cannot be read');
});
test('each go is found, and one still running is marked', () => { const h = make({ phase: 'running' }); h.events.push(ev(T - HOUR, true)); const l = goes(h, d, T); assert.equal(l.length, 3); assert.equal(l.at(-1).now, true); });
test('a fridge is judged at five degrees, and not at all before it has spoken', () => { assert.equal(fridgeSaid({ heard: null, temp: 19 }), 'No reading'); assert.equal(fridgeSaid({ heard: 1, temp: 5 }), 'Cold enough'); assert.match(fridgeSaid({ heard: 1, temp: 5.1 }), /Too warm/); assert.equal(fridgeSaid({ heard: 1, temp: 4, open: true }), 'Door open'); });
