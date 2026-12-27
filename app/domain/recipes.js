// recipes.js - scaling, cooking step by step, and what the cupboard allows.
import { daysLeft } from './shopping.js';

const NICE = [[0.25, '\u00bc'], [0.333, '\u2153'], [0.5, '\u00bd'], [0.667, '\u2154'], [0.75, '\u00be']];
/** A quantity the way a cook says it. */
export function amount(q, unit) {
  if (q === null || q === undefined) return '';
  if (q > 0 && q < (unit === 'g' || unit === 'ml' ? 1 : 0.12)) return unit === 'ml' ? 'a drop' : 'a pinch';
  if (unit === 'g' || unit === 'ml') { const r = q >= 100 ? Math.round(q / 10) * 10 : q >= 20 ? Math.round(q / 5) * 5 : Math.round(q); return r >= 1000 ? `${(r / 1000).toFixed(r % 1000 ? 1 : 0)} ${unit === 'g' ? 'kg' : r === 1000 ? 'litre' : 'litres'}` : `${r} ${unit}`; }
  const whole = Math.floor(q + 0.06); const f = q - whole; const nice = f > 0.12 ? NICE.reduce((a, b) => (Math.abs(b[0] - f) < Math.abs(a[0] - f) ? b : a))[1] : '';
  return `${whole || !nice ? whole || (nice ? '' : 1) : ''}${nice}${unit ? ` ${unit}` : ''}`.trim();
}
/** An amount kept in words is said as it was written: a handful of spinach. */
const inWords = (i) => (/^to /i.test(i.words) ? `${i.label}, ${i.words}` : /^(?:a|an|some|half) \S/i.test(i.words) && !/ of$/i.test(i.words) ? `${i.words} of ${i.label}` : `${i.words} ${i.label}`);
export const sayIngredient = (i, factor = 1) => { if (i.words && (i.quantity === null || i.quantity === undefined)) return inWords(i); const a = amount(i.quantity === null || i.quantity === undefined ? null : i.quantity * factor, i.unit); return [/^a /.test(a) ? `${a} of` : a, i.label].filter(Boolean).join(' '); };
/** How many times over it is made. One that never says how many it serves
 *  is made as it is written. */
export const factorFor = (recipe, servings) => (recipe.serves > 0 && servings > 0 ? servings / recipe.serves : 1);

/** "Fry {0} until gold" becomes "Fry 400 g chicken thighs until gold". */
export const sayStep = (step, recipe, factor = 1) => step.text.split(/(\{\d+\})/).map((part) => { const m = /^\{(\d+)\}$/.exec(part); const i = m && recipe.ingredients[+m[1]]; return m ? { mark: true, text: i ? sayIngredient(i, factor) : '' } : { text: part }; });
export const minutes = (r) => (r.prep_minutes ?? 0) + (r.cook_minutes ?? 0);
/** The steps end to end. One marked `alongside` goes on while the ones
 *  after it are done, so only what it outlasts them by is added. */
export const stepMinutes = (steps) => steps.reduceRight((after, s) => (s.alongside ? Math.max(after, s.minutes ?? 0) : after + (s.minutes ?? 0)), 0);

/** What is probably in: everything not past its own run-out date, unless
 *  somebody has looked and said otherwise (`stock`: a count, 0 for none). */
export function inHouse(products, today) { return new Set(products.filter((p) => { const d = daysLeft(p, today); return p.stock === 'ok' || p.stock > 0 || (p.stock !== 'out' && p.stock !== 0 && d !== null && d > 0); }).map((p) => p.id)); }
export function missing(recipe, have) { return recipe.ingredients.filter((i) => !i.basic && !(i.product_id && have.has(i.product_id))); }

/** Ranked by what a tired person on a weeknight would choose: little to
 *  buy, little time, not what we had this week. */
export function suggest({ recipes, products, meals, today, minutes: max = 999, tag = null }) {
  const have = inHouse(products, today); const recent = new Set(meals.filter((m) => m.recipe_id && m.on_date <= today).sort((a, b) => (a.on_date < b.on_date ? 1 : -1)).slice(0, 5).map((m) => m.recipe_id));
  return recipes.filter((r) => r.status !== 'closed' && minutes(r) <= max && (!tag || r.tags.includes(tag))).map((r) => ({ recipe: r, missing: missing(r, have), recent: recent.has(r.id) })).sort((a, b) => a.missing.length * 6 + minutes(a.recipe) / 5 + (a.recent ? 20 : 0) - (b.missing.length * 6 + minutes(b.recipe) / 5 + (b.recent ? 20 : 0)));
}
export function search(recipes, words) { const w = words.toLowerCase().split(/\s+/).filter(Boolean); return recipes.filter((r) => { const hay = `${r.name} ${r.tags.join(' ')} ${r.ingredients.map((i) => i.label).join(' ')}`.toLowerCase(); return w.every((x) => hay.includes(x)); }); }
