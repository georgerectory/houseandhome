// sums.js - which nights, which recipes, and what they still need. No DOM.
import { amount, factorFor, inHouse, minutes, sayIngredient, suggest } from '../../domain/recipes.js';
import { onList } from '../../domain/shopping.js';
import { isFree } from '../../domain/dates.js';
import { addDays, dateKey } from '../../kernel/time.js';

const tag = (...t) => ({ recipe }) => t.some((x) => recipe.tags.includes(x));
export const FILTERS = [
  { id: 'in', label: 'Nothing to buy', ok: (x) => !x.missing.length }, { id: 'quick', label: '30 min or less', ok: (x) => minutes(x.recipe) <= 30 }, { id: 'veg', label: 'Vegetarian', ok: tag('vegetarian') },
  { id: 'liked', label: 'Favourites', ok: (x) => !!x.recipe.liked }, { id: 'extra', label: 'Some to freeze', ok: tag('freezes', 'batch') }, { id: 'one', label: 'One pan', ok: tag('one pan', 'one tray') },
];
/** Breakfasts and cakes are not what anybody means by dinner. */
export const isDinner = (r) => !r.tags.includes('baking') && !(r.tags.includes('breakfast') && r.tags.includes('ahead'));

/** Every page of the book: dinners first, nearest to being made first. */
export function pages({ recipes, products, meals, today, filters = [] }) {
  const on = FILTERS.filter((f) => filters.includes(f.id)); const all = suggest({ recipes, products, meals, today }).filter((x) => on.every((f) => f.ok(x))); return [...all.filter((x) => isDinner(x.recipe)), ...all.filter((x) => !isDinner(x.recipe))];
}

export const live = (meals) => meals.filter((m) => m.status !== 'dropped' && (m.meal ?? 'dinner') === 'dinner');
/** Seven nights from tonight, each with its meal or none. */
export const week = (meals, today) => Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((key) => ({ key, meal: live(meals).find((m) => m.on_date === key) ?? null }));

/** Something for each empty night: quick on a working day, no dish twice,
 *  not the same main thing two nights running, and judged by what will
 *  still be in on that night rather than on this one. */
export function fill({ recipes, products, meals, today, people = 2 }) {
  const nights = week(meals, today); const byId = new Map(recipes.map((r) => [r.id, r])); const chosen = nights.map((n) => byId.get(n.meal?.recipe_id) ?? null); const used = new Set(chosen.filter(Boolean).map((r) => r.id)); const main = (r) => r?.ingredients[0]?.label; const out = [];
  nights.forEach((n, i) => {
    if (n.meal) return; const near = [main(chosen[i - 1]), main(chosen[i + 1])]; const pool = pages({ recipes, products, meals: live(meals), today: n.key });
    const pick = pool.find(({ recipe: r, recent }) => isDinner(r) && !recent && !(people > 1 && r.tags.includes('for one')) && !used.has(r.id) && !near.includes(main(r)) && minutes(r) <= (isFree(n.key) ? 999 : 45)); if (!pick) return;
    used.add(pick.recipe.id); chosen[i] = pick.recipe; out.push({ key: n.key, recipe: pick.recipe });
  });
  return out;
}

/** How many packs cover it, where the two are counted the same way. */
export function packs(ing, product, factor = 1) {
  if (!product?.pack_qty || !ing.quantity) return 1; const u = product.unit ?? ''; const same = ing.unit === u || (!ing.unit && u.length > 2 && ing.label.toLowerCase().includes(u)); return same ? Math.min(12, Math.max(1, Math.ceil((ing.quantity * factor) / product.pack_qty - 0.05))) : 1;
}
/** What is in, what is already on the list, and what was bought by name
 *  in the last few days (steaks are nobody's usual). `on` is the night in
 *  question: what is in today may be gone by Sunday. */
export function cupboard({ products, basket, today, on = today }) {
  const key = (b) => b.product_id ?? b.label.toLowerCase(); const fresh = addDays(today, -4);
  return { products, have: inHouse(products, on), coming: new Set(basket.filter((b) => b.state === 'ordered' || onList(b, today)).map(key)), got: new Set(basket.filter((b) => b.state === 'bought' && !b.product_id && dateKey(b.at) >= fresh).map(key)) };
}
const keyOf = (i) => i.product_id ?? i.label.toLowerCase();
/** 'in', 'coming' (on the list or on its way) or 'need', for one line. */
export const lineState = (i, c) => (i.basic || (i.product_id && c.have.has(i.product_id)) || c.got.has(keyOf(i)) ? 'in' : c.coming.has(keyOf(i)) ? 'coming' : 'need');
/** One sentence: what stands between here and dinner. */
export function standing(recipe, c) {
  const by = (s) => recipe.ingredients.filter((i) => lineState(i, c) === s)
    .map((i) => i.label.replace(/^(tins?|packs?|tubs?|jars?) (of )?/i, '')); const need = by('need'); const coming = by('coming'); const list = (l) => (l.length > 3 ? `${l.slice(0, 2).join(', ')} and ${l.length - 2} more` : l.join(', ').replace(/, ([^,]*)$/, ' and $1'));
  return { need: need.length, coming: coming.length, text: [need.length && `To buy: ${list(need)}`, coming.length && `On the list: ${list(coming)}`].filter(Boolean).join('. ') || 'Everything is in' };
}
/** What this recipe still needs, in the shape the shopping list keeps. */
export function toBuy(recipe, c, factor = 1) { return recipe.ingredients.filter((i) => lineState(i, c) === 'need').map((i) => { const p = c.products.find((x) => x.id === i.product_id); return { product_id: p?.id ?? null, label: p?.name ?? i.label[0].toUpperCase() + i.label.slice(1), aisle: p?.aisle ?? 'Other', quantity: packs(i, p, factor), source: 'recipe' }; }); }
/** Everything the planned nights need, once each, less what is coming.
 *  Two dinners that share an onion share a bag of them, but two that each
 *  want a pack of mince want two. */
export function weekNeeds({ meals, recipes, products, basket, today }) {
  const all = new Map(); const now = cupboard({ products, basket, today });
  for (const n of week(meals, today)) { const r = recipes.find((x) => x.id === n.meal?.recipe_id); if (!r || n.meal.status === 'cooked') continue; const f = factorFor(r, n.meal.servings); const c = cupboard({ products, basket, today, on: n.key }); for (const i of r.ingredients) if (lineState(i, c) === 'need') { const k = `${keyOf(i)}|${i.unit ?? ''}`; const was = all.get(k); all.set(k, { ...i, quantity: i.quantity ? (was?.quantity ?? 0) + i.quantity * f : null }); } }
  const out = new Map(); for (const i of all.values()) for (const t of toBuy({ ingredients: [i] }, { ...now, have: new Set() })) { const k = t.product_id ?? t.label; out.set(k, { ...t, quantity: Math.max(out.get(k)?.quantity ?? 0, t.quantity) }); } return [...out.values()];
}
/** One lemon, two lemons: a counted thing agrees with its number. */
export function counted(i, factor = 1) {
  if (i.unit || !i.quantity) return sayIngredient(i, factor); const q = i.quantity * factor; const one = q <= 1.06; const box = /^(tin|pack|jar|tub)s?\b/i;
  const word = box.test(i.label) ? i.label.replace(box, one ? '$1' : '$1s') : one ? i.label.replace(/(?<=o)es$|(?<!s)s$/, '') : /s$/.test(i.label) ? i.label : i.label.replace(/(o)$|$/, (m, o) => (o ? 'oes' : 's')); return `${amount(q)} ${word}`;
}
/** A step with its amounts in it, scaled, each marked. */
export const sayParts = (step, recipe, factor = 1) => step.text.split(/(\{\d+\})/).filter(Boolean).map((part) => { const m = /^\{(\d+)\}$/.exec(part); const i = m && recipe.ingredients[+m[1]]; return m ? { mark: true, text: i ? counted(i, factor) : '' } : { text: part }; });

/** When this was last eaten, before tonight. */
export const lastHad = (meals, id, today) => meals.filter((m) => m.recipe_id === id && m.status !== 'dropped' && m.on_date < today).reduce((a, m) => (m.on_date > (a ?? '') ? m.on_date : a), null);
/** "Oven to 200 fan" is something the house can do. */
export const ovenAt = (text) => { const m = /oven to (\d{2,3})( fan)?/i.exec(text); return m ? { degrees: +m[1], fan: !!m[2] } : null; };
export const wantsAir = (text) => /\b(fry|sear|brown|grill|char)/i.test(text);
/** A timer is named after the thing being waited for. */
export const timerName = (step, recipe) => { const m = /\{(\d+)\}/.exec(step.text); const l = (m && recipe.ingredients[+m[1]]?.label) || recipe.name; return l[0].toUpperCase() + l.slice(1); };
export const countdown = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`; };
