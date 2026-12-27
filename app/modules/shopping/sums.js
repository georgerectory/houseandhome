// sums.js - what the shopping screen works out for itself. No DOM.
import { several, thing } from '../../domain/capture.js';
import { byAisle, basketLink, cost, daysLeft, unitPrice, bulk } from '../../domain/shopping.js';
import { addDays, dateKey } from '../../kernel/time.js';

/** "milk, 2 bread" as things to buy. Everything typed here is shopping,
 *  so what cannot be matched is still bought by its own name. */
export const readList = (text, products) => text.split(/[,;\n]|\band\b(?=\s+\d)/i).map((s) => s.trim().replace(/^(buy|get|need|order|add|more)\s+/i, '').replace(/^(some|a|an|the)\s+/i, '')).filter(Boolean).flatMap((s) => several(s, products) ?? [thing(s, products)]);
/** Usuals that begin with, then contain, what has been typed so far. */
export function guess(text, products, n = 4) {
  const w = text.split(/[,;\n]/).at(-1).trim().replace(/^\d+\s*x?\s*/i, '').toLowerCase(); if (!w) return [];
  const rank = (p) => { const t = p.name.toLowerCase(); return t.startsWith(w) ? 0 : t.split(/[ ,-]+/).some((x) => x.startsWith(w)) ? 1 : 9; };
  return products.filter((p) => p.status !== 'closed' && rank(p) < 9).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).slice(0, n);
}

export const ANYWHERE = 'Anywhere';
/** Where most of the usuals come from, leaving out the one with a link. */
const mainShop = (products) => { const n = {}; for (const p of products) if (p.status !== 'closed' && p.shop && p.shop !== 'Amazon') n[p.shop] = (n[p.shop] ?? 0) + 1; return Object.keys(n).sort((a, b) => n[b] - n[a])[0] ?? ANYWHERE; };
/** Its own shop. Something typed by hand whose aisle is known goes with the
 *  main shop, not on a second list beside it. */
export const shopOf = (item, products) => products.find((p) => p.id === item.product_id)?.shop ?? (item.aisle && item.aisle !== 'Other' ? mainShop(products) : ANYWHERE);
/** The list the way it is shopped: a shop at a time, then its aisles. The
 *  shop that fills a basket by link comes first: one press and it is gone. */
export function byShop(items, products) {
  const groups = new Map(); for (const it of items) { const s = shopOf(it, products); if (!groups.has(s)) groups.set(s, []); groups.get(s).push(it); }
  const rank = (s) => (s === 'Amazon' ? 0 : s === ANYWHERE ? 2 : 1);
  return [...groups].map(([shop, list]) => ({ shop, items: list, aisles: byAisle(list, products), total: cost(list, products), unpriced: list.filter((it) => !priceOf(it, products)).length })).sort((a, b) => rank(a.shop) - rank(b.shop) || b.items.length - a.items.length);
}
export const priceOf = (it, products) => it.price ?? products.find((p) => p.id === it.product_id)?.typical_price ?? null;
/** Which of these a link can put in the basket, and which it cannot. */
export function split(shop, items, products) { const can = items.filter((it) => basketLink(shop, [it], products)); return { can, cannot: items.filter((it) => !can.includes(it)), link: basketLink(shop, can, products) }; }

/** "12" on its own is a pack of twelve. */
export const pack = (p) => (p?.pack_label ? (/^\d+$/.test(p.pack_label) ? `pack of ${p.pack_label}` : p.pack_label) : null);
/** Things not on the list yet, in the shape the list keeps them. */
export const asItems = (products) => products.map((p) => ({ product_id: p.id, label: p.name, aisle: p.aisle, quantity: 1 }));

/** Put off by about a third of its own rhythm: never a day, never a season. */
export const askAgain = (product, today) => (product?.reorder_interval_days ? addDays(today, Math.min(30, Math.max(2, Math.round(product.reorder_interval_days * 0.35)))) : null);
export const waiting = (basket, today) => basket.filter((b) => b.state === 'not_now' && (!b.until || b.until > today)).sort((a, b) => ((a.until ?? '9') < (b.until ?? '9') ? -1 : 1));
export const gotToday = (basket, today) => basket.filter((b) => b.state === 'bought' && dateKey(b.at) === today);

/** The usual that will be missed first, of those that are not in hand. */
export const next = (usuals, basket, today) => { const taken = new Set(basket.filter((b) => ['wanted', 'ordered', 'not_now'].includes(b.state)).map((b) => b.product_id)); return usuals.filter((p) => !taken.has(p.id)).map((p) => ({ p, left: daysLeft(p, today) })).filter((x) => x.left !== null && x.left > 0).sort((a, b) => a.left - b.left)[0] ?? null; };

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const BIG = { g: [1000, 'a kilo'], ml: [1000, 'a litre'] };
/** What one of it costs, said the way a shelf label should. */
export function each(price, qty, unit) { const v = unitPrice(price, qty); if (v === null) return null; const [n, per] = BIG[unit] ?? [1, unit ? `a ${unit}` : 'each']; return { value: v * n, per }; }
export const pence = (v) => (v < 0.095 ? `${(v * 100).toFixed(1)}p` : v < 1 ? `${Math.round(v * 100)}p` : `\u00a3${v.toFixed(2)}`);
export const lasts = (days) => (days < 14 ? `${Math.round(days)} days` : days < 80 ? `${Math.round(days / 7)} weeks` : `${Math.round(days / 30.4)} months`);
/** A bigger pack, with every number that led to it. Under ten pounds a
 *  year is not worth the shelf. */
export function bigger(product, prices, today) {
  const b = product && bulk(product, prices.filter((x) => x.status !== 'closed'), today); if (!b || b.yearly < 10) return null; const { offer } = b; const was = each(product.typical_price, product.pack_qty, product.unit); const is = each(offer.price, offer.pack_qty, product.unit);
  return { ...b, was, is, line: `${cap(pack(offer))} from ${offer.shop}: ${pence(is.value)} ${is.per}, not ${pence(was.value)}`, working: [`${cap(pack(product))}: \u00a3${product.typical_price.toFixed(2)}, ${pence(was.value)} ${was.per}`, `${cap(pack(offer))}: \u00a3${offer.price.toFixed(2)}, ${pence(is.value)} ${is.per}`, `Lasts about ${lasts(b.lasts)}${product.keeps_days && product.keeps_days < 400 ? `, keeps ${lasts(product.keeps_days)}` : ''}`, `About \u00a3${Math.round(b.yearly)} less a year`] };
}
/** From now on this is the pack we buy: how long it lasts goes with it,
 *  and the old pack's shop code does not. */
export const asUsual = (b) => ({ pack_label: b.offer.pack_label, pack_qty: b.offer.pack_qty, typical_price: b.offer.price, shop: b.offer.shop, shop_ref: /\/dp\/([A-Z0-9]{10})(?:[/?]|$)/.exec(b.offer.url ?? '')?.[1] ?? null, reorder_interval_days: Math.round(b.lasts) });
/** "Toilet rolls, shampoo and 2 more", for an order's own line. */
export function names(items) { const n = items.map((x, i) => (i && /^[A-Z][a-z]/.test(x.label) ? x.label[0].toLowerCase() + x.label.slice(1) : x.label)); return n.length <= 3 ? n.join(', ').replace(/, ([^,]*)$/, ' and $1') : `${n.slice(0, 2).join(', ')} and ${n.length - 2} more`; }

/** Usuals in the order they will be missed. */
export const WHEN = [{ id: 'new', label: 'Not bought yet', max: null }, { id: 'now', label: 'Probably out', max: 0 }, { id: 'week', label: 'This week', max: 7 }, { id: 'month', label: 'This month', max: 31 }, { id: 'later', label: 'Later', max: 1e9 }];
export const inTime = (left) => (left === null ? 'new' : WHEN.find((w) => w.max !== null && left <= w.max).id);
