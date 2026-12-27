// What is on the screen is what the database has, plus what it has not
// answered for yet. A save that fails takes only itself away.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.location ??= { search: '' };
let copies = 0; const phone = () => import(`../../app/data/store.js?phone=${++copies}`);
// So many turns, not so much time: on a busy machine the pretend database
// and the test slow down together, and nothing overtakes anything.
const wait = async (turns) => { for (let i = 0; i < turns; i++) await new Promise((r) => { setTimeout(r, 1); }); };
/** A database two phones can share. `fail` and `slow` are asked per call. */
function shared(start, { fail = () => false, slow = () => 0 } = {}) {
  const lists = structuredClone(start); const log = []; const TABLE = { basket: 'home_basket', events: 'scheduled_events' };
  const go = async (op, t, id, body) => { await wait(slow(op, t, body)); if (fail(op, t, body)) throw new Error('No answer from the database.'); log.push(t); if (op === 'insert') (lists[t] ??= []).push(structuredClone(body)); else Object.assign(lists[t].find((r) => r.id === id), body); };
  return { lists, api: { read: async (t, id) => structuredClone((lists[t] ?? []).filter((r) => !id || r.id === id)), insert: (t, row) => go('insert', t, row.id, row), update: (t, id, c) => go('update', t, id, c), changed: async (since) => ({ at: log.length, tables: since === null ? [] : [...new Set(log.slice(since))].map((t) => TABLE[t] ?? t) }) } };
}
const MILK = { basket: [{ id: 'b1', label: 'Milk', state: 'wanted', quantity: 1 }] };
const listen = (s) => { const said = []; s.whenWriteFails((e) => said.push(e.message)); return said; };

test('two changes with no signal are both put back, and it says so', async () => {
  const s = await phone(); const said = listen(s); const d = shared(MILK, { fail: () => true }); await s.openLive(d.api); s.patch('basket', 'b1', { quantity: 4 }); s.patch('basket', 'b1', { state: 'bought' });
  assert.deepEqual([s.byId('basket', 'b1').quantity, s.byId('basket', 'b1').state], [4, 'bought'], 'shown at once'); await wait(20); assert.deepEqual(s.rows('basket'), MILK.basket); assert.equal(said.length, 2); assert.equal(s.pendingWrites.value, 0);
});
test('one that fails takes only itself away', async () => {
  const s = await phone(); listen(s); let n = 0; const d = shared(MILK, { fail: () => ++n === 1 }); await s.openLive(d.api); s.patch('basket', 'b1', { quantity: 4 }); s.patch('basket', 'b1', { state: 'bought' }); await wait(20);
  assert.deepEqual(s.byId('basket', 'b1'), { id: 'b1', label: 'Milk', state: 'bought', quantity: 1 }); assert.deepEqual(d.lists.basket, s.rows('basket'));
});
test('a new line that was never saved does not stay, whatever was done to it since', async () => {
  const s = await phone(); const said = listen(s); const d = shared(MILK, { fail: (op) => op === 'insert', slow: () => 5 }); await s.openLive(d.api); const a = s.add('basket', { label: 'Eggs' }); s.patch('basket', a.row.id, { quantity: 6 });
  assert.equal(await a.sent, false); await wait(20); assert.equal(s.rows('basket').length, 1); assert.equal(said.length, 1, 'said once'); assert.equal(s.pendingWrites.value, 0);
});
test('quick taps land in the order they were made, however slow the first is', async () => {
  const s = await phone(); let n = 0; const d = shared(MILK, { slow: () => (++n === 1 ? 25 : 1) }); await s.openLive(d.api); s.patch('basket', 'b1', { quantity: 2 }); s.patch('basket', 'b1', { quantity: 3 }); await wait(50); assert.equal(d.lists.basket[0].quantity, 3); assert.equal(s.byId('basket', 'b1').quantity, 3);
});
test('undoing a new line before it is saved closes it once it is', async () => {
  const s = await phone(); const d = shared(MILK, { slow: () => 5 }); await s.openLive(d.api); const a = s.add('basket', { label: 'Eggs' }); a.undo(); await wait(40); assert.equal(d.lists.basket[1].state, 'dropped'); assert.equal(s.byId('basket', a.row.id).state, 'dropped');
});
test('what one phone buys, the other sees when it next looks', async () => {
  const a = await phone(); const b = await phone(); const d = shared(MILK); await a.openLive(d.api); await b.openLive(d.api); a.patch('basket', 'b1', { state: 'bought' }); await wait(10); assert.equal(b.byId('basket', 'b1').state, 'wanted');
  assert.equal(await b.catchUp(), true); assert.equal(b.byId('basket', 'b1').state, 'bought'); assert.equal(await b.catchUp(), false, 'and reads nothing when nothing has changed');
});
test('looking again does not lose what is still being saved', async () => {
  const a = await phone(); const b = await phone(); const d = shared(MILK, { slow: (op, t, c) => (c.quantity ? 40 : 1) }); await a.openLive(d.api); await b.openLive(d.api); a.patch('basket', 'b1', { state: 'bought' }); await wait(10); b.patch('basket', 'b1', { quantity: 5 }); await b.catchUp();
  assert.deepEqual([b.byId('basket', 'b1').state, b.byId('basket', 'b1').quantity], ['bought', 5]); await wait(60); assert.deepEqual([d.lists.basket[0].state, d.lists.basket[0].quantity], ['bought', 5]);
});
test('undo leaves alone what somebody else has changed since', async () => {
  const a = await phone(); const b = await phone(); const d = shared({ events: [{ id: 'e1', title: 'Dinner', starts_at: 18 }] }); await a.openLive(d.api); await b.openLive(d.api); const mine = a.patch('events', 'e1', { starts_at: 19 }); await wait(10); await b.catchUp(); b.patch('events', 'e1', { starts_at: 20 }); await wait(10);
  await mine.undo(); await wait(10); assert.equal(d.lists.events[0].starts_at, 20); assert.equal(a.byId('events', 'e1').starts_at, 20);
});
test('a list that did not load is named, and is asked for again', async () => {
  const s = await phone(); const d = shared(MILK); let down = true; const read = d.api.read; d.api.read = async (t, id) => { if (down && t === 'basket') throw new Error('timeout'); return read(t, id); }; await s.openLive(d.api); assert.deepEqual(Object.keys(s.missing.value), ['basket']);
  down = false; await s.catchUp(); assert.deepEqual(s.missing.value, {}); assert.equal(s.rows('basket').length, 1);
});
test('a plan changed in conversation is named, and the lists are left alone', async () => {
  const s = await phone(); const d = shared(MILK); let plans = []; let read = 0; const api = { ...d.api, read: async (t, id) => { read += 1; return d.api.read(t, id); }, changed: async (x) => ({ ...(await d.api.changed(x)), plans }) };
  await s.openLive(api); assert.deepEqual(s.plansMoved.value, []); read = 0; plans = ['house']; assert.equal(await s.catchUp(), true); assert.deepEqual(s.plansMoved.value, ['house']); assert.equal(read, 0);
});
const silent = () => Object.assign(new Error('No answer from the database.'), { unanswered: true });
/** The same database, down a line that is cut until `up`. */
function patchy(start) { const d = shared(start); let up = false; const via = (fn) => async (...a) => { if (!up) throw silent(); return fn(...a); }; return { ...d, api: Object.fromEntries(Object.entries(d.api).map(([k, fn]) => [k, via(fn)])), mend: () => { up = true; }, cut: () => { up = false; } }; }
test('with no answer a change stays as it was made, is counted, and is sent when there is one', async () => {
  const s = await phone(); const said = listen(s); const d = patchy(MILK); d.mend(); await s.openLive(d.api); d.cut(); s.patch('basket', 'b1', { state: 'bought' }); s.add('basket', { label: 'Eggs' }); await wait(10);
  assert.deepEqual([s.byId('basket', 'b1').state, s.rows('basket').length, s.held.value, said.length], ['bought', 2, 2, 0]); assert.equal(await s.catchUp(), false); assert.equal(s.unheard.value, true);
  d.mend(); await s.catchUp(); await wait(10); assert.deepEqual([s.held.value, s.pendingWrites.value, s.unheard.value], [0, 0, false]); assert.deepEqual(d.lists.basket.map((r) => [r.label, r.state]), [['Milk', 'bought'], ['Eggs', 'wanted']]);
});
test('a new line saved without an answer is not saved twice', async () => {
  const s = await phone(); listen(s); const d = shared(MILK); let n = 0; const api = { ...d.api, insert: async (t, row) => { n += 1; await d.api.insert(t, row); if (n === 1) throw silent(); } }; await s.openLive(api); const a = s.add('basket', { label: 'Eggs' }); await wait(10); assert.equal(s.held.value, 1);
  s.sendAgain(); assert.equal(await a.sent, true); assert.equal(n, 1); assert.equal(d.lists.basket.length, 2);
});
test('what was waiting is still there after the page is closed, and goes with whoever signs out', async () => {
  const kept = {}; globalThis.localStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; }, removeItem: (k) => { delete kept[k]; } };
  try {
    const d = patchy(MILK); d.mend(); const a = await phone(); await a.openLive(d.api, 'me'); d.cut(); a.patch('basket', 'b1', { quantity: 3 }); a.add('basket', { label: 'Eggs' }); await wait(10); d.mend();
    const other = await phone(); await other.openLive(d.api, 'somebody else'); await wait(10); assert.equal(d.lists.basket[0].quantity, 1, 'never under another name');
    const b = await phone(); await b.openLive(d.api, 'me'); await wait(10); assert.deepEqual(d.lists.basket.map((r) => [r.label, r.quantity]), [['Milk', 3], ['Eggs', 1]]); assert.deepEqual(kept, {}); assert.equal(b.pendingWrites.value, 0);
    d.cut(); b.patch('basket', 'b1', { quantity: 5 }); await wait(10); assert.ok(kept['hh-held/me']); b.forgetHeld(); assert.deepEqual(kept, {});
  } finally { delete globalThis.localStorage; }
});
test('opened with no connection it shows what it last read, and changes made to it are kept', async () => {
  const d = patchy(MILK); d.mend(); const a = await phone(); await a.openLive(d.api, 'me'); d.cut(); a.patch('basket', 'b1', { quantity: 9 }); await wait(10); const shelf = structuredClone(a.toKeep()); assert.equal(shelf.lists.basket[0].quantity, 1, 'only what the database said');
  const b = await phone(); b.openKept(d.api, 'me', shelf); assert.equal(b.rows('basket')[0].label, 'Milk'); assert.equal(b.unheard.value, true); b.patch('basket', 'b1', { state: 'bought' }); await wait(10); assert.equal(b.held.value, 1); d.mend(); await b.catchUp(); await wait(10); assert.equal(d.lists.basket[0].state, 'bought');
});
test('a refused change can be tried again, words and all', async () => {
  const s = await phone(); let again = null; s.whenWriteFails((e, a) => { again = a; }); let no = true; const d = shared(MILK, { fail: () => no }); await s.openLive(d.api); s.add('basket', { label: 'Eggs' }); await wait(10); assert.equal(s.rows('basket').length, 1); no = false; again(); await wait(10); assert.equal(d.lists.basket[1].label, 'Eggs'); assert.equal(s.rows('basket').length, 2);
});
test('undo puts back a list, though a list read back is another list', async () => {
  const s = await phone(); const d = shared({ events: [{ id: 'e1', title: 'Lunch', people: ['a'] }] }); await s.openLive(d.api); const m = s.patch('events', 'e1', { people: ['a', 'b'] }); await wait(10); await m.undo(); await wait(10); assert.deepEqual(d.lists.events[0].people, ['a']);
});

/** The same database, which also takes a hundred at a time. */
function byHundreds(opts) {
  const d = shared({ spend: [] }, opts); const calls = [];
  d.api.insertMany = async (t, list) => { calls.push(list.length); await wait(1); if (opts?.lost?.(calls.length)) throw new Error('No answer from the database.'); (d.lists[t] ??= []).push(...structuredClone(list)); };
  d.api.updateMany = async (t, ids, c) => { await wait(1); for (const r of d.lists[t]) if (ids.includes(r.id)) Object.assign(r, c); };
  return { ...d, calls };
}
const PAID = (n) => Array.from({ length: n }, (_, i) => ({ what: `Shop ${i}`, amount: i + 1, on_date: '2027-01-02', category: 'other' }));
test('a year of payments goes a hundred to a call, and one Undo closes them all', async () => {
  const s = await phone(); const said = listen(s); const d = byHundreds(); await s.openLive(d.api); const a = s.addMany('spend', PAID(250));
  assert.equal(s.rows('spend').length, 250, 'shown at once'); await a.sent; assert.deepEqual(d.calls, [100, 100, 50]); assert.equal(d.lists.spend.length, 250); assert.equal(s.pendingWrites.value, 0); assert.equal(said.length, 0);
  const open = s.rows('spend')[0].status; await a.undo(); assert.ok(open !== s.rows('spend')[0].status, 'closed, not removed'); assert.equal(d.lists.spend.filter((r) => r.status === open).length, 0); assert.equal(d.lists.spend.length, 250);
});
test('a hundred that did not arrive is sent one at a time, and only the bad one is lost', async () => {
  const s = await phone(); const said = listen(s); const d = byHundreds({ lost: (n) => n === 1, fail: (op, t, b) => b.what === 'Shop 3' }); await s.openLive(d.api); const a = s.addMany('spend', PAID(120)); await a.sent; await wait(40);
  assert.equal(d.lists.spend.length, 119); assert.equal(s.rows('spend').length, 119); assert.equal(said.length, 1, 'said once'); assert.equal(new Set(d.lists.spend.map((r) => r.id)).size, 119, 'nobody twice');
});
