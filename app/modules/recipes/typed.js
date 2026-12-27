// typed.js - a recipe as somebody types it, one thing to a line, as the
// rows it is kept in, and back again. No DOM.
import { sayIngredient } from '../../domain/recipes.js';
import { sameName } from '../../domain/larder.js';

const PART = { '\u00bc': 0.25, '\u2153': 1 / 3, '\u00bd': 0.5, '\u2154': 2 / 3, '\u00be': 0.75 };
// What is weighed or measured, and what it comes to in the unit kept.
const UNIT = { g: ['g', 1], gram: ['g', 1], kg: ['g', 1000], kilo: ['g', 1000], ml: ['ml', 1], l: ['ml', 1000], litre: ['ml', 1000], tsp: ['tsp', 1], teaspoon: ['tsp', 1], tbsp: ['tbsp', 1], tablespoon: ['tbsp', 1], cup: ['cup', 1], oz: ['oz', 1], lb: ['lb', 1], pint: ['pint', 1] };
const F = `[${Object.keys(PART).join('')}]`; const COUNT = `\\d+\\s*(?:${F}|\\d/\\d)|\\d/\\d|${F}|\\d+(?:\\.\\d+)?`;
const LINE = new RegExp(`^(${COUNT}) ?(?:(${Object.keys(UNIT).join('|')})s?\\.?(?= ))? ?(?:of )?(.+)$`, 'i');
const SOME = /^((?:a|an|some|half a|a few|a little|a big|a small) ?(?:handful|pinch|splash|bunch|knob|drizzle|dash|glug|sprig|squeeze|few)s?)(?: of)? (.+)$/i;
/** Always in the cupboard, so never asked about or put on the list. */
const BASIC = /^(?:(?:olive|vegetable|sunflower|sesame) oil|oil|salt|(?:black )?pepper|salt and pepper|water|(?:plain|self-raising) flour|flour|sugar|vinegar|dried (?:oregano|thyme|basil|mint|herbs|chilli|rosemary|sage|parsley|dill)|(?:ground )?(?:cumin|coriander seeds?|turmeric|cinnamon|nutmeg|paprika|ginger powder|garam masala|chilli powder)|mixed herbs)$/i;
const many = (s) => { const m = new RegExp(`^(\\d+(?:\\.\\d+)?(?!/))?\\s*(?:(${F})|(\\d)/(\\d))?$`).exec(s.trim()); return (m[1] ? +m[1] : 0) + (m[2] ? PART[m[2]] : m[3] ? +m[3] / +m[4] : 0); };
const low = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const bare = (s) => s.toLowerCase().replace(/^(?:tins?|packs?|jars?|tubs?|bags?|bunch(?:es)?|cloves?|heads?|large|small|medium|big|fresh|ripe|of)\b ?/g, '').replace(/ (?:cloves?|rashers?)$/, '').replace(/(?<=o|x|sh|ch|ss)es$|(?<!s)s$/, '');
const strip = (s) => { let was; let is = s; do { was = is; is = bare(is); } while (is !== was); return is; };
/** What is kept in the house by this name, once "2 large tins of" is off
 *  the front of it. The whole name: coconut milk is not milk. */
export const productFor = (label, products) => products.find((p) => p.status !== 'closed' && (sameName(p.name, label) || strip(p.name) === strip(label))) ?? null;

/** "400 g potatoes", "1 1/2 tsp cumin" or "a handful of spinach". A size
 *  on the front of a tin is dropped: two tins are two tins. */
export function readIngredient(line, products = []) {
  const s = line.replace(/^\s*(?:[-*\u2022\u2013]|\[ ?\])\s*/, '').trim().replace(/\s+/g, ' ').replace(/[,;.]$/, '').replace(/^(\d+) ?x ?(?:\d+ ?(?:g|kg|ml|l) )?/i, '$1 '); if (!s) return null;
  const about = /^(\d+ ?(?:-|\u2013|to) ?\d+) (.+)$/i.exec(s); const some = !about && SOME.exec(s); const m = !about && !some && LINE.exec(s); const u = m && UNIT[m[2]?.toLowerCase()]; const label = low(about?.[2] ?? some?.[2] ?? m?.[3] ?? s);
  return { label, quantity: m ? Math.round(many(m[1]) * (u?.[1] ?? 1) * 1000) / 1000 : null, unit: u?.[0] ?? null, words: about?.[1] ?? (some ? low(some[1]) : null), product_id: productFor(label, products)?.id ?? null, basic: BASIC.test(label) };
}
/** Each line of it. One left as it was is kept as it was. */
export function readIngredients(text, products, was = null) { const old = new Map((was?.ingredients ?? []).map((i) => [typedLine(i), i])); return String(text ?? '').split(/\n+/).map((l) => old.get(l.trim()) ?? readIngredient(l, products)).filter(Boolean); }
/** One line of it, the way it would be typed. */
export const typedLine = (i) => sayIngredient(i);
export const typedIngredients = (recipe) => recipe.ingredients.map(typedLine).join('\n');

/** The minutes a step says, so that a timer can be started: the first of
 *  "10 to 12 minutes", since that is when to look. */
export function minutesIn(text) { const m = /(\d+)(?: ?(?:-|to|or) ?\d+)?[ -]?(min(?:ute)?s?|hours?|hrs?)\b(?:(?: and)? (?:a )?(half|\d+ ?min(?:ute)?s?))?/i.exec(text); if (!m) return /\bhalf an hour\b/i.test(text) ? 30 : /\ban hour\b/i.test(text) ? 60 : null; return /^h/i.test(m[2]) ? +m[1] * 60 + (/half/i.test(m[3] ?? '') ? 30 : parseInt(m[3] ?? '0', 10) || 0) : +m[1]; }
const plainStep = (text, ingredients) => text.replace(/\{(\d+)\}/g, (_, n) => ingredients[+n]?.label ?? '');
/** The steps as lines to change, each amount said by what it is. */
export const typedSteps = (recipe) => recipe.steps.map((s) => plainStep(s.text, recipe.ingredients)).join('\n');
/** Steps from lines. One left as it was keeps its amounts, its minutes and
 *  its place beside another; its marks follow what went in to its new line. */
export function readSteps(text, ingredients, was = null) {
  const old = new Map((was?.steps ?? []).map((s) => [plainStep(s.text, was.ingredients), s])); const at = (n) => { const label = was.ingredients[+n]?.label; const i = ingredients.findIndex((x) => x.label === label); return i < 0 ? label ?? '' : `{${i}}`; };
  return String(text ?? '').split(/\n+/).map((l) => l.replace(/^\s*(?:step )?(?:\d{1,2}[.):]|[-*\u2022])\s*/i, '').trim()).filter(Boolean).map((l) => { const s = old.get(l); return s ? { ...s, text: s.text.replace(/\{(\d+)\}/g, (_, n) => at(n)) } : { text: l, minutes: minutesIn(l) }; });
}
/** Which drawing it gets, from how it is cooked. */
export function vessel(name, steps) {
  const s = `${name} ${steps.map((x) => x.text).join(' ')}`.toLowerCase();
  return /soup|curry|stew|dhal|risotto|noodle|porridge/.test(name.toLowerCase()) ? 'bowl' : /\b(oven|roast|bake)\b/.test(s) ? 'tray' : /\b(simmer|casserole|pot)\b/.test(s) ? 'pot' : /\b(fry|frying|pan)\b/.test(s) ? 'pan' : 'plate';
}
