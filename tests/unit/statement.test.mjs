import test from 'node:test';
import assert from 'node:assert/strict';
import { billFor, cells, dayOf, mark, payee, poundsOf, readStatement } from '../../app/domain/statement.js';
import { guessKind } from '../../app/domain/spend.js';

const T = '2027-01-14';
test('cells: quotes, commas inside them, and other separators', () => { assert.deepEqual(cells('a,"b, ""c""",d\r\n1,2,3\n'), [['a', 'b, "c"', 'd'], ['1', '2', '3']]); assert.deepEqual(cells('a;b\n1,5;2'), [['a', 'b'], ['1,5', '2']]); });
test('days as banks write them, in British order', () => { assert.equal(dayOf('03/01/2027'), '2027-01-03'); assert.equal(dayOf('3 Jan 27'), '2027-01-03'); assert.equal(dayOf('2027-01-03 09:30:11'), '2027-01-03'); assert.equal(dayOf('31/02/2027'), null); assert.equal(dayOf('Balance'), null); });
test('amounts', () => { assert.equal(poundsOf('\u00a31,234.50'), 1234.5); assert.equal(poundsOf('(12.50)'), -12.5); assert.equal(poundsOf('-3'), -3); assert.equal(poundsOf('5.00 DR'), -5); assert.equal(poundsOf('n/a'), null); });
test('who was paid, without the bank\'s words or anybody\'s numbers', () => {
  assert.equal(payee('CARD PAYMENT TO TESCO STORES 3425 ON 13 JAN'), 'Tesco Stores'); assert.equal(payee('DIRECT DEBIT TO NORTHERN WATER REF 12345678'), 'Northern Water'); assert.equal(payee('J SMITH 20-11-43 12345678'), 'J Smith 20-11-43'.replace(' 20-11-43', '')); assert.equal(payee('Corner Cafe'), 'Corner Cafe');
});
test('a guess at what it was for: the same shop before, then its name', () => { assert.equal(guessKind('Tesco Stores'), 'groceries'); assert.equal(guessKind('Uber Eats'), 'eating_out'); assert.equal(guessKind('Uber'), 'transport'); assert.equal(guessKind('The Old Mill', [{ what: 'The Old Mill', category: 'fun', on_date: '2026-12-01' }]), 'fun'); assert.equal(guessKind('Zxq Ltd'), null); });

const TWO = 'My Account\nBalance,100.00\n\nDate,Transaction type,Description,Paid out,Paid in,Balance\n02 Jan 2027,Payment,TESCO STORES 3425,\u00a354.10,,\u00a31\n03 Jan 2027,Payment,TESCO STORES 3425,,\u00a36.00,\u00a31\n04 Jan 2027,Credit,ACME LTD SALARY,,"\u00a32,000.00",\u00a31\n05 Jan 2027,Transfer,To savings,\u00a3200.00,,\u00a31\n05 Jan 2027,Direct Debit,RIVER BROADBAND,\u00a332.00,,\u00a31\nTotal,,,,,\n';
const BILLS = [{ id: 'bb', name: 'Broadband', provider: 'River Broadband', amount: 32, cadence: 'monthly', due_day: 5, confidence: 'confirmed' }];
test('two columns of money, headings half way down', () => {
  const r = readStatement(TWO, { today: T, bills: BILLS }); assert.deepEqual(r.rows.map((x) => [x.on_date, x.amount, x.what, x.category, x.bill_id]), [['2027-01-02', 54.1, 'Tesco Stores', 'groceries', null], ['2027-01-03', -6, 'Tesco Stores', 'groceries', null], ['2027-01-05', 32, 'River Broadband', 'bills', 'bb']]);
  assert.deepEqual(r.left, { in: 1, moved: 1, here: 0, wrong: 1 }); assert.deepEqual([r.from, r.to], ['2027-01-02', '2027-01-05']); assert.ok(!JSON.stringify(r).includes('3425'));
});
test('the same file twice adds nothing, and neither does what was typed', () => {
  const first = readStatement(TWO, { today: T, bills: BILLS }); const past = first.rows.map((r, i) => ({ ...r, id: `p${i}`, status: 'active' })); const again = readStatement(TWO, { today: T, bills: BILLS, past }); assert.equal(again.rows.length, 0); assert.equal(again.left.here, 3);
  assert.equal(readStatement(TWO, { today: T, past: [{ id: 't', on_date: '2027-01-01', amount: 54.1, what: 'food', status: 'active' }] }).left.here, 1);
  assert.equal(readStatement(TWO, { today: T, bills: BILLS, past: past.map((p) => ({ ...p, status: 'closed' })) }).rows[0].was, 'p0');
});
test('one column of money, by an account and by a card', () => {
  const a = readStatement('Date,Name,Amount,Category\n02/01/2027,Corner Cafe,-4.50,Eating out\n02/01/2027,Corner Cafe,-4.50,Eating out\n03/01/2027,Wages,1500,Income\n', { today: T }); assert.equal(a.rows.length, 2); assert.notEqual(a.rows[0].ref, a.rows[1].ref); assert.equal(a.card, false);
  const c = readStatement('Date,Description,Amount\n02/01/2027,CORNER CAFE,4.50\n03/01/2027,TESCO,20.00\n04/01/2027,PAYMENT RECEIVED - THANK YOU,-300.00\n05/01/2027,TESCO,5\n', { today: T }); assert.equal(c.card, true); assert.deepEqual(c.rows.map((x) => x.amount), [4.5, 20, 5]); assert.equal(c.left.moved, 1);
});
test('no headings at all', () => { assert.equal(readStatement('14/01/2027,ALDI 77 LEEDS,-20.00,900.00\n', { today: T }).rows[0].category, 'groceries'); });
test('a file that is not one says so', () => { assert.match(readStatement('%PDF-1.4 x', { today: T }).trouble, /PDF/); assert.match(readStatement('hello', { today: T }).trouble, /CSV/); assert.match(readStatement('Date,Name,Amount\n', { today: T }).trouble, /no payment/); });
test('a mark fits what the database takes', () => { assert.match(mark('x'), /^[a-z0-9-]{8,80}$/); assert.notEqual(mark('ab'), mark('ba')); });
test('a bill is known by its name, its day and its amount', () => { assert.equal(billFor(BILLS, 'River Broadband', 32, '2027-01-06').id, 'bb'); assert.equal(billFor(BILLS, 'River Broadband', 90, '2027-01-06'), null); assert.equal(billFor(BILLS, 'Corner Cafe', 32, '2027-01-06'), null); });
