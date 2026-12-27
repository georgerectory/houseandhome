// acts.js - everything a press can do to the list. Each says what it did
// and can be taken back.
import { add, patch, together, rows, byId, today } from '../../data/store.js';
import { me, mode } from '../../data/session.js';
import { now } from '../../data/now.js';
import { dateKey } from '../../kernel/time.js';
import { say as toast } from '../../ui/kit.js';
import { cost, onList } from '../../domain/shopping.js';
import { aisleOf, asProduct, sameName } from '../../domain/larder.js';
import { askAgain, asUsual, names, split } from './sums.js';

const product = (it) => rows('products').find((p) => p.id === it.product_id) ?? null;
const low = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
/** The same thing written down on another phone: this press settles it. */
const twins = (it) => (it.also ?? []).map((id) => patch('basket', id, { state: 'dropped' }));
const count = (n) => `${n} ${n === 1 ? 'thing' : 'things'}`;

/** Put things on the list. One already there takes the bigger number; one
 *  put off comes back rather than being written twice. */
export function buy(list, source = 'asked') {
  const done = []; let same = 0;
  for (const { product: p, label, quantity = 1 } of list) {
    const mine = rows('basket').filter((b) => ['wanted', 'not_now'].includes(b.state) && (p ? b.product_id === p.id : b.label.toLowerCase() === label.toLowerCase())); const have = mine.find((b) => onList(b, today())) ?? mine[0]; const there = have && onList(have, today());
    if (there && have.quantity >= quantity) { same += 1; continue; }
    done.push(have ? patch('basket', have.id, { state: 'wanted', until: null, quantity: Math.max(quantity, there ? have.quantity : 1) }) : add('basket', { product_id: p?.id ?? null, label: p?.name ?? label, aisle: p?.aisle ?? aisleOf(label) ?? 'Other', quantity, source, added_by: me.value?.id ?? null }));
  }
  if (!done.length) { toast(list.length === 1 ? `${list[0].label} is already on the list` : 'All on the list already'); return 0; }
  toast(done.length === 1 && list.length === 1 ? `${list[0].label} added` : `${count(done.length)} added${same ? `, ${same} already there` : ''}`, together(done)); return done.length;
}
/** Across to Not now, from the list or before it ever got there. */
export function later(it) {
  const p = product(it); const until = askAgain(p, today()); toast(`${it.label}: not now`, together(patch('basket', it.id, { state: 'not_now', until, at: now() }), twins(it)));
}
export function laterProduct(p) { const d = add('basket', { product_id: p.id, label: p.name, aisle: p.aisle, state: 'not_now', until: askAgain(p, today()), source: 'usual', added_by: me.value?.id ?? null }); toast(`${p.name}: not now`, { undo: d.undo }); }
export function back(it) { const d = patch('basket', it.id, { state: 'wanted', until: null }); toast(`${it.label}: back on the list`, { undo: d.undo }); }
export const quantity = (it, n) => { if (n < 1 || n > 99) return; twins(it); patch('basket', it.id, { quantity: n }); };
export function drop(it) { toast(`${it.label} taken off`, together(patch('basket', it.id, { state: 'dropped' }), twins(it))); }

// Bought: the row closes, and the usual starts its clock again.
const restock = (it) => { const p = product(it); return p ? patch('products', p.id, { last_bought_on: today(), stock: null }) : { undo() {} }; };
const bought = (it) => [patch('basket', it.id, { state: 'bought', at: now(), quantity: it.quantity }), ...twins(it), restock(it)];
export function got(items) { const d = together(items.flatMap(bought)); toast(items.length === 1 ? `Got ${low(items[0].label)}` : `Got all ${items.length}`, d); }
/** Not bought after all: the usual goes back to the last time it was. */
export function ungot(it) { const p = product(it); const last = rows('basket').filter((b) => b.product_id === it.product_id && b.id !== it.id && b.state === 'bought').map((b) => dateKey(b.at)).sort().at(-1) ?? null; const d = together(patch('basket', it.id, { state: 'wanted' }), p?.last_bought_on === today() && last !== today() ? patch('products', p.id, { last_bought_on: last }) : null); toast(`${it.label}: back on the list`, d); }

/** Hand a shop its basket, then mark what went as ordered. Nobody pays
 *  here: the shop's own page is where that happens. `items` may be lines
 *  of the list, or things running low that never got that far. */
export function order(shop, items) {
  const products = rows('products'); const { can, link } = split(shop, items, products); const live = mode.value === 'live'; const sent = live ? can : items; if (!sent.length) return;
  if (live) window.open(link.url, '_blank', 'noopener');
  const o = add('orders', { shop, label: names(sent), placed_on: today(), total: Math.round(cost(sent, products) * 100) / 100 }); const kept = sent.map((it) => (it.id ? patch('basket', it.id, { state: 'ordered' }) : add('basket', { ...it, state: 'ordered', source: 'usual', added_by: me.value?.id ?? null }))); const done = [o, ...kept, ...sent.flatMap(twins)];
  // The order has to exist before a row can point at it.
  Promise.all([o, ...kept].map((d) => d.sent)).then(([ok]) => { for (const d of kept) if (byId('basket', d.row.id)?.state === 'ordered') done.push(patch('basket', d.row.id, ok === false ? { state: 'wanted' } : { order_id: o.row.id })); });
  toast(live ? `Sent to ${shop}, and marked as ordered` : 'Marked as ordered', { undo: () => together(done).undo(), ms: 12000 });
}
export const inOrder = (o) => rows('basket').filter((b) => b.order_id === o.id && b.state === 'ordered');
export function arrived(o) { const d = together([patch('orders', o.id, { status: 'arrived' }), ...inOrder(o).flatMap(bought)]); toast(`${o.shop}: received`, d); }
export function didNotBuy(o) { const mine = inOrder(o); const d = together([patch('orders', o.id, { status: 'cancelled' }), ...mine.map((it) => patch('basket', it.id, { state: 'wanted', order_id: null }))]); toast(mine.length ? `${count(mine.length)} back on the list` : `${o.shop}: taken off`, d); }

/** The bigger pack becomes the usual one. */
export function switchPack(p, b) { const d = patch('products', p.id, asUsual(b)); toast(`${p.name}: ${b.offer.pack_label} from now on`, { undo: d.undo }); }
/** Ran out today: the one thing that teaches the list its rhythm. */
export function ranOut(p, days) { const d = [patch('products', p.id, days >= 2 ? { reorder_interval_days: days, stock: null } : { stock: null })]; const on = rows('basket').some((b) => b.product_id === p.id && ['wanted', 'ordered'].includes(b.state)); if (!on) d.push(add('basket', { product_id: p.id, label: p.name, aisle: p.aisle, source: 'usual', added_by: me.value?.id ?? null })); toast(days >= 2 ? `${p.name}: lasts ${days} days, noted` : `${p.name} added`, together(d)); }
export function justBought(p) { const d = patch('products', p.id, { last_bought_on: today(), stock: null }); toast(`${p.name}: bought today`, { undo: d.undo }); }
export function askLess(p, days) { const d = patch('products', p.id, { reorder_interval_days: days }); toast(`${p.name}: every ${days} days`, { undo: d.undo }); }

/** Something typed by hand that is bought again and again: from now on it
 *  is a usual, and the line it came from is the first of it. The thing has
 *  to be saved before a line can point at it. */
export function often(it, said) {
  const d = add('products', { aisle: it.aisle ?? 'Other', ...said, is_staple: true }); const done = [d]; d.sent.then((ok) => { if (ok && byId('basket', it.id)) done.push(patch('basket', it.id, { product_id: d.row.id, label: d.row.name, aisle: d.row.aisle })); });
  toast(`${d.row.name}: one of the usuals now`, { undo: () => together(done).undo() });
}
/** The ordinary things, kept as usuals in one go. One a recipe already
 *  brought is made a usual, not written twice. */
export function stock(things, listToo) {
  const made = things.map((t) => { const has = rows('products').find((p) => p.status !== 'closed' && sameName(p.name, t.name)); return has ? { row: has, sent: Promise.resolve(true), undo: patch('products', has.id, asProduct(t)).undo } : add('products', asProduct(t)); }); const done = [...made];
  const on = new Set(rows('basket').filter((b) => onList(b, today())).map((b) => b.product_id ?? b.label.toLowerCase()));
  if (listToo) for (const d of made) d.sent.then((ok) => { if (ok && !on.has(d.row.id) && !on.has(d.row.name.toLowerCase())) done.push(add('basket', { product_id: d.row.id, label: d.row.name, aisle: d.row.aisle, source: 'usual', added_by: me.value?.id ?? null })); });
  toast(`${made.length === 1 ? '1 usual' : `${made.length} usuals`} added${listToo ? ', and on the list' : ''}`, { undo: () => together(done).undo(), ms: 12000 });
}

/** The list for one shop as words: to the phone's own share sheet, or the
 *  clipboard where there is none. */
export async function share(shop, text) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: shop, text }); } catch { /* closed without sending */ } return; }
  try { await navigator.clipboard.writeText(text); toast(`${shop} list copied`); } catch { toast('This browser would not copy it'); }
}
