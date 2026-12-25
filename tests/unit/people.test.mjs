// People: reaching them, and who looks after what.
import test from 'node:test';
import assert from 'node:assert/strict';
import { findPeople, groupOf, ways, workBy, duties, keeperOf, handOver } from '../../app/modules/people/help.js';

const P = (id, x) => ({ id, name: id, kind: 'contact', status: 'active', ...x });
test('a number is found with or without its spaces, and the closed are not found', () => {
  const l = [P('Rosa', { phone: '07700 900123', relation: 'Mum' }), P('Hollis', { trade: true, relation: 'Plumber' }), P('Old', { status: 'closed', relation: 'Plumber' })];
  assert.deepEqual(findPeople(l, '07700900').map((p) => p.id), ['Rosa']); assert.deepEqual(findPeople(l, 'plumber').map((p) => p.id), ['Hollis']); assert.equal(findPeople(l, '').length, 2);
  assert.equal(groupOf(l[1]), 'trades'); assert.equal(groupOf(P('m', { kind: 'member' })), 'members');
});
test('only what is known is offered, and a landline is not texted', () => {
  assert.deepEqual(ways(P('a', {})), []); assert.deepEqual(ways(P('b', { phone: '01202 496 0123' })).map((w) => w.id), ['call']);
  const w = ways(P('c', { phone: '07700 900123', email: 'c+x@example.com', address: '9 Harbour Street, Sampleport' })); assert.deepEqual(w.map((x) => x.id), ['call', 'text', 'email', 'map']); assert.equal(w[0].href, 'tel:07700900123'); assert.equal(w[2].href, 'mailto:c%2Bx@example.com'); assert.ok(w[3].href.includes('9%20Harbour%20Street'));
});
test('work is any date that names them, newest first, never a cancelled one', () => {
  const p = P('p8', { name: 'Hollis Plumbing' }); const e = [{ title: 'Boiler service', notes: 'Hollis Plumbing', starts_at: 1 }, { title: 'Hollis plumbing, tap', starts_at: 2 }, { title: 'Hollis Plumbing', starts_at: 3, status: 'cancelled' }, { title: 'Dentist', starts_at: 4, people: ['alex'] }]; assert.deepEqual(workBy(p, e).map((x) => x.starts_at), [2, 1]);
});
test('a thing has one keeper, and handing it over takes it from the other', () => {
  const m = [P('a', { looks_after: ['room:kitchen', 'list:bills'] }), P('s', { looks_after: null })];
  assert.equal(keeperOf('room:kitchen', m), 'a'); assert.deepEqual(handOver('room:kitchen', 's', m), [{ id: 'a', looks_after: ['list:bills'] }, { id: 's', looks_after: ['room:kitchen'] }]);
  assert.deepEqual(handOver('room:kitchen', 'a', m), []); assert.deepEqual(handOver('list:bills', null, m), [{ id: 'a', looks_after: ['room:kitchen'] }]);
});
test('only rooms and machines this house has are shared out', () => {
  const d = duties({ rooms: [{ id: 'k', name: 'Kitchen' }] }, [{ kind: 'boiler', status: 'in_use' }, { kind: 'solar', status: 'planned' }]); assert.deepEqual(d[0].items.map((i) => i.label), ['Kitchen', 'Garden']); assert.deepEqual(d[1].items.map((i) => i.label), ['Boiler']);
});
