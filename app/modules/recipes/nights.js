// nights.js - this week, a press to a night, and what it all needs.
import { html, useState } from '../../vendor/ui.js';
import { Section, Schedule, Row, Button, Seek, Segmented, Sheet, say as toast } from '../../ui/kit.js';
import { link, setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { rows, add, patch, close, together, today } from '../../data/store.js';
import { person, members } from '../../data/session.js';
import { mayEdit } from '../../home/edit.js';
import { want } from '../../home/acts.js';
import { minutes, search } from '../../domain/recipes.js';
import { dowOf } from '../../kernel/time.js';
import { week, fill, weekNeeds, cupboard, standing, pages } from './sums.js';

const D = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']; const book = () => rows('recipes').filter((r) => r.status !== 'closed');
const night = (key) => { const n = say.near(key); return n === 'Today' ? 'Tonight' : n; }; const mealOn = (key) => week(rows('meals'), today()).find((n) => n.key === key)?.meal ?? null; const usual = () => Math.max(2, members.value.length);
const put = (key, values, name) => { const had = mealOn(key); const d = had ? patch('meals', had.id, { status: 'planned', ...values }) : add('meals', { on_date: key, cook: null, servings: usual(), ...values }); toast(`${night(key)}: ${name}`, { undo: d.undo }); };
const free = (key) => { const had = mealOn(key); if (had) { const d = close('meals', had.id); toast(`${night(key)}: free again`, { undo: d.undo }); } };
/** Give a night this recipe. Pressing the night it is already on frees it. */
export const assign = (recipe, key, servings) => (mealOn(key)?.recipe_id === recipe.id ? free(key) : put(key, { recipe_id: recipe.id, label: null, servings }, recipe.name));

/** One night: what it is, who cooks and how many for. */
export function Night({ on: key, onClose }) {
  const meal = mealOn(key); const recipe = meal && book().find((r) => r.id === meal.recipe_id); const [other, set] = useState(false); const [q, seek] = useState(''); const [words, write] = useState('');
  const list = pages({ recipes: q.trim() ? search(book(), q) : book(), products: rows('products').filter((p) => p.status !== 'closed'), meals: rows('meals'), today: key }).map((x) => x.recipe).filter((r) => r.id !== recipe?.id); const shown = q.trim() ? list : list.slice(0, 6);
  const say2 = (label) => { put(key, { recipe_id: null, label, cook: null }, label); onClose(); }; const keep = (e) => { e.preventDefault(); if (words.trim()) say2(words.trim()); }; const count = (n) => patch('meals', meal.id, { servings: n });
  const who = (id) => { const d = patch('meals', meal.id, { cook: id }); toast(id ? `${night(key)}: ${person(id).name} cooks` : `${night(key)}: nobody down to cook`, { undo: d.undo }); };
  return html`<${Sheet} title=${night(key)} onClose=${onClose}><div class="stack">
    ${meal && html`<${Schedule}><${Row} icon="recipes" title=${recipe?.name ?? meal.label ?? 'Something planned'} sub=${recipe ? say.minutes(minutes(recipe)) : null} href=${recipe ? `${link('recipes', recipe.id)}?for=${meal.servings}` : null} /><//>`}
    ${recipe && members.value.length > 1 && html`<div class="field"><span>Who cooks</span><${Segmented} label="Who cooks" value=${meal.cook ?? 'open'} options=${[...members.value.map((m) => ({ id: m.id, label: m.name })), { id: 'open', label: 'Not said' }]} onChange=${(id) => who(id === 'open' ? null : id)} /></div>`}
    ${recipe && html`<div class="apart"><span>How many for</span><${Servings} n=${meal.servings} onChange=${count} /></div>`}
    ${meal && !other ? html`<div class="flow"><${Button} onClick=${() => set(true)}>Something else<//><${Button} kind="quiet" icon="bin" onClick=${() => { free(key); onClose(); }}>Nothing that night<//></div>` : html`
    <div class="stack-s"><h3>Not cooking</h3><div class="flow">${['Takeaway', 'Out', 'Leftovers'].map((w) => html`<${Button} key=${w} pressed=${meal?.label === w ? 'true' : 'false'} onClick=${() => say2(w)}>${w}<//>`)}</div><form class="recipes-ask" onSubmit=${keep}><label class="field"><span>Or in your own words</span><input value=${words} onInput=${(e) => write(e.target.value)} autocomplete="off" enterkeyhint="done" /></label><button type="submit" class="btn" disabled=${!words.trim()}>Keep it</button></form></div>
    ${book().length > 0 && html`<div class="stack-s"><h3>From the book</h3>${book().length > 6 && html`<${Seek} value=${q} label="Name or ingredient" onInput=${seek} />`}<${Schedule} label="From the book">${shown.map((r) => html`<${Row} key=${r.id} title=${r.name} sub=${say.minutes(minutes(r))} onOpen=${() => { put(key, { recipe_id: r.id, label: null }, r.name); set(false); seek(''); }} />`)}<//>${!shown.length && html`<p class="t-2">Nothing in the book is called that.</p>`}</div>`}`}</div><//>`;
}
export const Servings = ({ n, onChange }) => html`<span class="recipes-serves"><${Button} kind="quiet" icon="minus" label="One fewer" disabled=${n <= 1} onClick=${() => onChange(n - 1)} /><b>For ${n}</b><${Button} kind="quiet" icon="plus" label="One more" disabled=${n >= 40} onClick=${() => onChange(n + 1)} /></span>`;

/** Seven nights to press, on every page of the book. */
export function Nights({ recipe, servings }) {
  const list = week(rows('meals'), today()); const name = (id) => book().find((r) => r.id === id)?.name;
  return html`<div class="recipes-nights" role="group" aria-label=${`Have ${recipe.name} on`}>${list.map(({ key, meal }) => html`<button type="button" key=${key} class="recipes-night" data-taken=${meal && meal.recipe_id !== recipe.id ? '' : null} aria-pressed=${meal?.recipe_id === recipe.id ? 'true' : 'false'} aria-label=${`${night(key)}${meal && meal.recipe_id !== recipe.id ? `, now ${name(meal.recipe_id) ?? meal.label ?? 'something else'}` : ''}`} onClick=${() => assign(recipe, key, servings ?? meal?.servings ?? usual())}><small>${D[dowOf(key)]}</small>${+key.slice(8)}</button>`)}</div>`;
}

export function Week() {
  const k = today(); const recipes = book(); const products = rows('products').filter((p) => p.status !== 'closed'); const people = Math.max(1, members.value.length); const list = week(rows('meals'), k); const gaps = fill({ recipes, products, meals: rows('meals'), today: k, people }); const needs = weekNeeds({ meals: rows('meals'), recipes, products, basket: rows('basket'), today: k });
  const take = (list2) => { const d = together(list2.map((g) => add('meals', { on_date: g.key, recipe_id: g.recipe.id, servings: usual(), cook: null }))); toast(list2.length === 1 ? `${night(list2[0].key)}: ${list2[0].recipe.name}` : `${list2.length} nights decided`, d); };
  return html`<${Section} title="This week" class="recipes-week" side=${gaps.length > 1 && html`<${Button} small onClick=${() => take(gaps)}>Fill ${gaps.length} nights<//>`}><${Schedule} label="Seven nights">${list.map(({ key, meal }) => {
    const r = meal && recipes.find((x) => x.id === meal.recipe_id); const g = !meal && gaps.find((x) => x.key === key); const cook = meal && person(meal.cook); const day = html`<span class="recipes-day"><b>${night(key) === 'Tonight' ? 'Tonight' : D[dowOf(key)]}</b>${night(key) !== 'Tonight' && html` ${+key.slice(8)}`}</span>`;
    const open = mayEdit() ? () => setQuery({ night: key }) : null; const change = open && html`<${Button} kind="quiet" icon="edit" label=${`Change ${say.nearby(key) === 'today' ? 'tonight' : night(key)}`} onClick=${open} />`;
    if (r) return html`<${Row} key=${key} lead=${day} title=${r.name} done=${meal.status === 'cooked'} sub=${`${say.minutes(minutes(r))}${cook ? `. ${cook.name} cooks` : ''}`} href=${link('recipes', r.id)} end=${change} />`;
    if (meal) return html`<${Row} key=${key} lead=${day} title=${meal.label ?? 'Something planned'} onOpen=${open} />`;
    if (g) return html`<${Row} key=${key} lead=${day} off title=${g.recipe.name} sub=${`${say.minutes(minutes(g.recipe))}. ${standing(g.recipe, cupboard({ products, basket: rows('basket'), today: k, on: key })).text}`} href=${link('recipes', g.recipe.id)} end=${html`<${Button} small onClick=${() => take([g])}>Have it<//>${change}`} />`;
    return html`<${Row} key=${key} lead=${day} off title="Nothing yet" onOpen=${open} />`; })}<//>
    ${needs.length > 0 && html`<div class="recipes-needs"><span>${needs.length === 1 ? `Still to get: ${needs[0].label.toLowerCase()}` : `Still to get for these: ${needs.slice(0, 4).map((x) => x.label.toLowerCase()).join(', ')}${needs.length > 4 ? ` and ${needs.length - 4} more` : ''}`}</span><${Button} icon="shopping" onClick=${() => want(needs)}>Add ${needs.length} to shopping<//></div>`}<//>`;
}
