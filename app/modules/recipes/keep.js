// keep.js - getting a recipe into the book: picked from a ready-made list,
// written down here, or left for Claude as a link or a name.
import { html, useState } from '../../vendor/ui.js';
import { Sheet, Button, say as toast } from '../../ui/kit.js';
import { Form } from '../../ui/form.js';
import { PickSheet } from '../../home/pick.js';
import { say } from '../../shell/words.js';
import { go, link } from '../../shell/router.js';
import { add, addMany, close, patch, rows, together } from '../../data/store.js';
import { me } from '../../data/session.js';
import { RECIPES } from '../../data/cookbook.js';
import { LARDER, asProduct, sameName } from '../../domain/larder.js';
import { minutes } from '../../domain/recipes.js';
import { isDinner } from './sums.js';
import { readIngredients, readSteps, typedIngredients, typedSteps, vessel } from './typed.js';

/** A week of dinners to begin with, none of them much trouble. */
const FIRST = ['bolognese', 'dhal', 'halloumi-wraps', 'stir-fry', 'soup', 'omelette', 'roast-chicken'];
const said = (r) => [say.minutes(minutes(r)), r.tags.includes('vegetarian') && 'Vegetarian', r.tags.includes('fish') && 'Fish', r.tags.includes('freezes') && 'Freezes'].filter(Boolean).join('. ');
/** Those not in the book yet. */
export const ready = () => RECIPES.filter((r) => !rows('recipes').some((x) => x.status !== 'closed' && sameName(x.name, r.name)));

/** What goes in points at things this household keeps, so that the list
 *  knows the aisle. Those not kept yet are saved first. */
async function keepReady(list) {
  const known = rows('products').filter((p) => p.status !== 'closed'); const names = [...new Set(list.flatMap((r) => r.ingredients.map((i) => i[3]).filter(Boolean)))]; const lack = LARDER.filter((t) => names.some((n) => sameName(n, t.name)) && !known.some((p) => sameName(p.name, t.name)));
  const things = lack.length ? addMany('products', lack.map((t) => asProduct(t, false))) : null; await things?.sent; const all = [...known, ...(things?.rows ?? [])]; const id = (name) => (name ? all.find((p) => sameName(p.name, name))?.id ?? null : null);
  const done = list.map((r) => add('recipes', { name: r.name, picture: r.picture, serves: r.serves, prep_minutes: r.prep_minutes, cook_minutes: r.cook_minutes, tags: r.tags, steps: r.steps, note: r.note || null, source: null, liked: null, status: 'active', ingredients: r.ingredients.map(([label, quantity, unit, name, basic]) => ({ label, quantity: quantity ?? null, unit: unit || null, words: null, product_id: id(name), basic: !!basic })) }));
  toast(done.length === 1 ? `${list[0].name}: in the book` : `${done.length} recipes in the book`, together([things, ...done].filter(Boolean)));
}
export function StartSheet({ onClose }) {
  const list = ready(); const groups = [{ title: 'Half an hour or less', items: list.filter((r) => isDinner(r) && minutes(r) <= 30) }, { title: 'Longer, or to make plenty', items: list.filter((r) => isDinner(r) && minutes(r) > 30) }, { title: 'Breakfast and baking', items: list.filter((r) => !isDinner(r)) }].filter((g) => g.items.length).map((g) => ({ ...g, items: g.items.map((r) => ({ id: r.id, label: r.name, sub: said(r) })) }));
  return html`<${PickSheet} title="Recipes to begin with" note="Each has its steps, and what goes in it can be put on the list." groups=${groups} start=${rows('recipes').some((r) => r.status !== 'closed') ? [] : FIRST.filter((id) => list.some((r) => r.id === id))} word=${(n) => (n === 1 ? 'Add 1 recipe' : `Add ${n} recipes`)} onKeep=${(ids) => keepReady(list.filter((r) => ids.has(r.id)))} onClose=${onClose} />`;
}

const SORTS = [{ id: 'vegetarian', label: 'Vegetarian' }, { id: 'freezes', label: 'Freezes' }, { id: 'one pan', label: 'One pan' }, { id: 'breakfast', label: 'Breakfast' }, { id: 'baking', label: 'Baking' }];
/** A recipe as somebody would write it on a card. */
export function WriteSheet({ recipe = null, onClose }) {
  const minute = (key, label, like) => ({ key, label, type: 'number', min: 0, like });
  const fields = [{ key: 'name', label: 'Name', must: true, like: 'Leek and potato soup' }, { key: 'serves', label: 'How many it feeds', type: 'number', min: 1, blank: 2 },
    { key: 'what', label: 'What goes in, one to a line', type: 'long', rows: 7, must: true, hint: 'Such as 400 g potatoes, or a handful of spinach', get: typedIngredients, out: (v) => ({ what: v }) },
    { key: 'how', label: 'How it goes, one step to a line', type: 'long', rows: 7, hint: 'Say the minutes, and the step gets a timer', get: typedSteps, out: (v) => ({ how: v }) },
    minute('prep_minutes', 'Minutes to get ready'), minute('cook_minutes', 'Minutes to cook'), { key: 'tags', label: 'What sort', type: 'many', options: SORTS, get: (r) => (r.tags ?? []).filter((t) => SORTS.some((s) => s.id === t)), out: (v) => ({ tags: [...(recipe?.tags ?? []).filter((t) => !SORTS.some((s) => s.id === t)), ...v] }) }, { key: 'note', label: 'Worth remembering', type: 'long', rows: 2 }];
  const keep = ({ what, how, ...c }) => {
    const ingredients = what === undefined ? recipe.ingredients : readIngredients(what, rows('products'), recipe); const steps = how === undefined && what === undefined ? null : readSteps(how === undefined && recipe ? typedSteps(recipe) : how ?? '', ingredients, recipe); const x = { ...c, ...(what === undefined ? {} : { ingredients }), ...(steps ? { steps } : {}) };
    if (recipe) { if (Object.keys(x).length) { const d = patch('recipes', recipe.id, x); toast(`${c.name ?? recipe.name}: changed`, { undo: d.undo }); } onClose(); return; }
    const d = add('recipes', { status: 'active', liked: null, source: null, tags: [], ...x, picture: vessel(c.name, steps ?? []) }); toast(`${d.row.name}: in the book`, { undo: d.undo }); onClose(); go(link('recipes', d.row.id));
  };
  const away = () => { const d = close('recipes', recipe.id); toast(`${recipe.name}: out of the book`, { undo: d.undo }); onClose(); go('#/recipes'); };
  return html`<${Sheet} title=${recipe ? `Change ${recipe.name}` : 'Write one down'} onClose=${onClose}><${Form} fields=${fields} row=${recipe} word=${recipe ? 'Save' : 'Add'} onKeep=${keep} onCancel=${onClose} />${recipe && html`<div class="gap-t"><${Button} kind="quiet" icon="bin" onClick=${away}>Out of the book<//></div>`}<//>`;
}

/** A link or a name is kept as a note: Claude writes the recipe from it. */
export function ToClaude() {
  const [text, set] = useState(''); const waiting = rows('inbox').filter((n) => n.status === 'open' && /^Recipe: /.test(n.text)).length;
  const keep = (e) => { e.preventDefault(); const t = text.trim(); if (!t) return; const d = add('inbox', { text: `Recipe: ${t}`, by: me.value?.id ?? null }); toast('Kept for Claude to write down', { undo: d.undo }); set(''); };
  return html`<form class="recipes-ask" onSubmit=${keep}><label class="field"><span>A link, or the name of a dish, for Claude to write down</span><input value=${text} onInput=${(e) => set(e.target.value)} autocomplete="off" enterkeyhint="done" /></label><button type="submit" class="btn" disabled=${!text.trim()}>Keep it</button>${waiting > 0 && html`<p class="t-s t-2"><a href="#/notes">${waiting === 1 ? '1 is' : `${waiting} are`} waiting in Notes</a></p>`}</form>`;
}
