// nights.js - this week, a press to a night, and what it all needs.
import { html } from '../../vendor/ui.js';
import { Section, Schedule, Row, Button, Who, say as toast } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { rows, add, patch, close, together, today } from '../../data/store.js';
import { person, members } from '../../data/session.js';
import { want } from '../../home/acts.js';
import { minutes } from '../../domain/recipes.js';
import { dowOf } from '../../kernel/time.js';
import { week, fill, weekNeeds, cupboard, standing } from './sums.js';
import { Plate } from './plate.js';

const D = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']; const book = () => rows('recipes').filter((r) => r.status !== 'closed');
const night = (key) => { const n = say.near(key); return n === 'Today' ? 'Tonight' : n; };
/** Give a night this recipe. Pressing the night it is already on frees it. */
export function assign(recipe, key, servings) {
  const had = week(rows('meals'), today()).find((n) => n.key === key)?.meal; if (had?.recipe_id === recipe.id) { const d = close('meals', had.id); toast(`${night(key)}: free again`, { undo: d.undo }); return; }
  const d = had ? patch('meals', had.id, { recipe_id: recipe.id, label: null, servings, status: 'planned' }) : add('meals', { on_date: key, recipe_id: recipe.id, servings, cook: null }); toast(`${night(key)}: ${recipe.name}`, { undo: d.undo });
}
/** Seven nights to press, on every page of the book. */
export function Nights({ recipe, servings }) {
  const list = week(rows('meals'), today()); const name = (id) => book().find((r) => r.id === id)?.name;
  return html`<div class="recipes-nights" role="group" aria-label=${`Have ${recipe.name} on`}>${list.map(({ key, meal }) => html`<button type="button" key=${key} class="recipes-night" data-taken=${meal && meal.recipe_id !== recipe.id ? '' : null} aria-pressed=${meal?.recipe_id === recipe.id ? 'true' : 'false'} aria-label=${`${night(key)}${meal && meal.recipe_id !== recipe.id ? `, now ${name(meal.recipe_id) ?? meal.label ?? 'something else'}` : ''}`} onClick=${() => assign(recipe, key, servings ?? meal?.servings ?? Math.max(2, members.value.length))}><small>${D[dowOf(key)]}</small>${+key.slice(8)}</button>`)}</div>`;
}

export function Week() {
  const k = today(); const recipes = book(); const products = rows('products').filter((p) => p.status !== 'closed'); const people = Math.max(1, members.value.length); const list = week(rows('meals'), k); const gaps = fill({ recipes, products, meals: rows('meals'), today: k, people }); const needs = weekNeeds({ meals: rows('meals'), recipes, products, basket: rows('basket'), today: k });
  const take = (list2) => { const d = together(list2.map((g) => add('meals', { on_date: g.key, recipe_id: g.recipe.id, servings: Math.max(2, people), cook: null }))); toast(list2.length === 1 ? `${night(list2[0].key)}: ${list2[0].recipe.name}` : `${list2.length} nights decided`, d); };
  return html`<${Section} title="This week" class="recipes-week" side=${gaps.length > 1 && html`<${Button} small onClick=${() => take(gaps)}>Fill ${gaps.length} nights<//>`}><${Schedule} label="Seven nights">${list.map(({ key, meal }) => {
    const r = meal && recipes.find((x) => x.id === meal.recipe_id); const g = !meal && gaps.find((x) => x.key === key); const cook = meal && person(meal.cook); const day = html`<span class="recipes-day"><b>${night(key) === 'Tonight' ? 'Tonight' : D[dowOf(key)]}</b>${night(key) !== 'Tonight' && html` ${+key.slice(8)}`}</span>`;
    if (r) return html`<${Row} key=${key} lead=${day} title=${r.name} done=${meal.status === 'cooked'} sub=${say.minutes(minutes(r))} href=${`#/recipes/${encodeURIComponent(r.id)}`} end=${html`${cook && html`<${Who} person=${cook} />`}<span class="recipes-thumb"><${Plate} recipe=${r} small /></span>`} />`;
    if (meal) return html`<${Row} key=${key} lead=${day} title=${meal.label ?? 'Something planned'} />`;
    if (g) return html`<${Row} key=${key} lead=${day} off title=${g.recipe.name} sub=${`${say.minutes(minutes(g.recipe))}. ${standing(g.recipe, cupboard({ products, basket: rows('basket'), today: k, on: key })).text}`} href=${`#/recipes/${encodeURIComponent(g.recipe.id)}`} end=${html`<${Button} small onClick=${() => take([g])}>Have it<//>`} />`;
    return html`<${Row} key=${key} lead=${day} off title="Nothing yet" />`; })}<//>
    ${needs.length > 0 && html`<div class="recipes-needs"><span>${needs.length === 1 ? `Still to get: ${needs[0].label.toLowerCase()}` : `Still to get for these: ${needs.slice(0, 4).map((x) => x.label.toLowerCase()).join(', ')}${needs.length > 4 ? ` and ${needs.length - 4} more` : ''}`}</span><${Button} icon="shopping" onClick=${() => want(needs)}>Add ${needs.length} to shopping<//></div>`}<//>`;
}
