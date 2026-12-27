// shopping.js - what will run out, what is wanted, and what to pay.
import { daysBetween, addDays } from '../kernel/time.js';

export const AISLES = ['Fresh', 'Bakery', 'Meat and fish', 'Dairy and eggs', 'Frozen', 'Cupboard', 'Drinks', 'Household', 'Bathroom', 'Garden and DIY', 'Other'];

/** When a thing is likely to run out, from its own rhythm. */
export function runsOut(p, today) { return p.reorder_interval_days && p.last_bought_on ? addDays(p.last_bought_on, p.reorder_interval_days) : null; }
export function daysLeft(p, today) { const on = runsOut(p, today); return on ? daysBetween(today, on) : null; }

/** On the list: asked for, or put off until a day that has now come. */
export const onList = (b, today) => b.state === 'wanted' || (b.state === 'not_now' && !!b.until && b.until <= today);
/** One line for each thing. Two phones can write the same thing down
 *  before either has heard from the other: that is one thing to buy, in
 *  the larger number, and `also` is the other rows, so that a press on the
 *  line settles all of them. The first to ask is the one who asked. */
export function oneEach(items) {
  const by = new Map();
  for (const it of [...items].sort((a, b) => (a.at ?? 0) - (b.at ?? 0))) { const key = it.product_id ?? `~${String(it.label ?? '').trim().toLowerCase()}`; const has = by.get(key); by.set(key, has ? { ...has, quantity: Math.max(has.quantity ?? 1, it.quantity ?? 1), also: [...(has.also ?? []), it.id] } : it); }
  const keep = new Map([...by.values()].map((x) => [x.id, x])); return items.flatMap((it) => keep.get(it.id) ?? []);
}
/** What is probably needed soon and not already dealt with. */
export function likely({ products, basket, today, within = 5 }) {
  const taken = new Set(basket.filter((b) => ['wanted', 'ordered', 'not_now'].includes(b.state)).map((b) => b.product_id));
  return products.filter((p) => p.status !== 'closed' && !taken.has(p.id)).map((p) => ({ p, left: daysLeft(p, today) })).filter((x) => x.left !== null && x.left <= within).sort((a, b) => a.left - b.left);
}

export const unitPrice = (price, qty) => (price && qty ? price / qty : null);

/** A bigger pack worth having: cheaper each, and used up in time. */
export function bulk(product, prices, today) {
  const now = unitPrice(product.typical_price, product.pack_qty); if (!now) return null;
  const perDay = product.reorder_interval_days ? product.pack_qty / product.reorder_interval_days : null;
  const best = prices.filter((x) => x.product_id === product.id && x.pack_qty > product.pack_qty && daysBetween(x.seen_on, today) < 180).map((x) => {
    const lasts = perDay ? x.pack_qty / perDay : null; const saves = (now - unitPrice(x.price, x.pack_qty)) * x.pack_qty;
    return { offer: x, saves, share: 1 - unitPrice(x.price, x.pack_qty) / now, lasts, yearly: perDay ? (now - unitPrice(x.price, x.pack_qty)) * perDay * 365 : null };
  }).filter((x) => x.share > 0.08 && x.lasts !== null && x.lasts <= (product.keeps_days ?? 365)).sort((a, b) => b.share - a.share)[0];
  return best ?? null;
}

/** The list, in the order a shop is walked. */
export function byAisle(items, products) {
  const p = new Map(products.map((x) => [x.id, x])); const groups = new Map();
  for (const it of items) { const a = p.get(it.product_id)?.aisle ?? it.aisle ?? 'Other'; if (!groups.has(a)) groups.set(a, []); groups.get(a).push(it); }
  const at = (a) => (AISLES.includes(a) ? AISLES.indexOf(a) : AISLES.length); return [...groups].sort((a, b) => at(a[0]) - at(b[0]));
}
export const cost = (items, products) => { const p = new Map(products.map((x) => [x.id, x])); return items.reduce((a, it) => a + (it.price ?? p.get(it.product_id)?.typical_price ?? 0) * (it.quantity ?? 1), 0); };

/** Shops whose basket can be filled by a link, for a person to pay at. */
export function basketLink(shop, items, products) {
  const p = new Map(products.map((x) => [x.id, x]));
  if (shop !== 'Amazon') return null;
  const withIds = items.map((it) => ({ q: it.quantity ?? 1, id: p.get(it.product_id)?.shop_ref })).filter((x) => /^[A-Z0-9]{10}$/.test(x.id ?? ''));
  if (!withIds.length) return null;
  return { url: `https://www.amazon.co.uk/gp/aws/cart/add.html?${withIds.map((x, i) => `ASIN.${i + 1}=${x.id}&Quantity.${i + 1}=${x.q}`).join('&')}`, covers: withIds.length };
}
/** A plain list, for a shop with no such link, or for a message. */
export const asText = (items, products) => { const p = new Map(products.map((x) => [x.id, x])); return items.map((it) => `${it.quantity > 1 ? `${it.quantity} x ` : ''}${it.label ?? p.get(it.product_id)?.name}`).join('\n'); };

/** Turned down three times running: ask less often. */
export function gentler(product, basket) { const said = basket.filter((b) => b.product_id === product.id).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 3); return said.length === 3 && said.every((b) => b.state === 'not_now') ? Math.round(product.reorder_interval_days * 1.4) : null; }
