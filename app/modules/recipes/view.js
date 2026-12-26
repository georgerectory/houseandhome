// Recipes: a book to flick through, the week, and one page to cook from.
import { html, useEffect, useRef, useState } from '../../vendor/ui.js';
import { Page, Section, Seek, Button, Icon, styles } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { rows, today } from '../../data/store.js';
import { search, minutes } from '../../domain/recipes.js';
import { FILTERS, pages, cupboard, standing, live } from './sums.js';
import { timers, left } from './timers.js';
import { countdown } from './sums.js';
import { Plate, Dim } from './plate.js';
import { Nights, Week } from './nights.js';
import { Recipe } from './page.js';
import { Cook } from './cook.js';

await styles(import.meta.url);
const at = (r) => `#/recipes/${encodeURIComponent(r.id)}`;

function Leaf({ recipe, c, tonight }) {
  const s = standing(recipe, c);
  return html`<article class="recipes-leaf" aria-label=${recipe.name}><a class="recipes-leaf__open" href=${at(recipe)}><${Plate} recipe=${recipe} /><${Dim} recipe=${recipe} /><h2>${recipe.name}</h2></a>
    <p class="recipes-leaf__say"><span class=${s.need ? '' : 't-2'}>${tonight ? 'Tonight. ' : ''}${s.text}</span></p><${Nights} recipe=${recipe} /></article>`;
}

/** The book itself: one page at a time under a thumb, several on a wall. */
function Book({ list, c, tonight }) {
  const row = useRef(null); const [i, set] = useState(0); const [ends, setEnds] = useState([true, false]);
  const look = () => { const el = row.current; if (!el?.firstElementChild) return; const w = el.children[1] ? el.children[1].offsetLeft - el.children[0].offsetLeft : el.clientWidth; set(Math.min(list.length - 1, Math.round(el.scrollLeft / w))); setEnds([el.scrollLeft < 8, el.scrollLeft > el.scrollWidth - el.clientWidth - 8]); };
  const to = (n) => { const el = row.current; const p = el?.children[Math.min(list.length - 1, Math.max(0, n))]; if (p) el.scrollTo({ left: p.offsetLeft - el.children[0].offsetLeft, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  useEffect(() => { row.current?.scrollTo(0, 0); look(); }, [list.map((x) => x.recipe.id).join()]);
  return html`<div class="recipes-book"><div class="recipes-row" ref=${row} onScroll=${look} tabindex="0" role="group" aria-label="The book">${list.map((x) => html`<${Leaf} key=${x.recipe.id} recipe=${x.recipe} c=${c} tonight=${x.recipe.id === tonight} />`)}</div>
    ${list.length > 1 && html`<div class="recipes-folio"><${Button} icon="left" label="Previous page" disabled=${ends[0]} onClick=${() => to(i - 1)} /><span>${i + 1} of ${list.length}</span><${Button} icon="right" label="Next page" disabled=${ends[1]} onClick=${() => to(i + 1)} /><${Button} kind="quiet" icon="dice" onClick=${() => to((i + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length)}>Pick one<//></div>`}</div>`;
}

const Tile = ({ recipe }) => html`<a class="recipes-tile" href=${at(recipe)}><${Plate} recipe=${recipe} small /><span class="recipes-tile__name">${recipe.name}</span><small>${say.minutes(minutes(recipe))}</small></a>`;
/** Timers that are running, wherever in the book you are. */
const Running = () => (timers.value.length ? html`<div class="recipes-running">${timers.value.map((t) => html`<a key=${t.id} href=${`#/recipes/${encodeURIComponent(t.recipe)}/cook?step=${t.step}`}><${Icon} name="clock" />${t.name} <b>${left(t) > 0 ? countdown(left(t)) : 'Time'}</b></a>`)}</div>` : null);

function Shelf({ route }) {
  const k = today(); const recipes = rows('recipes').filter((r) => r.status !== 'closed'); const products = rows('products').filter((p) => p.status !== 'closed'); const q = route.query.q ?? ''; const on = (route.query.only ?? '').split('.').filter(Boolean); const c = cupboard({ products, basket: rows('basket'), today: k });
  const meal = live(rows('meals')).find((m) => m.on_date === k && m.status !== 'cooked'); const found = pages({ recipes: q.trim() ? search(recipes, q) : recipes, products, meals: rows('meals'), today: k, filters: on }); const list = [...found.filter((x) => x.recipe.id === meal?.recipe_id), ...found.filter((x) => x.recipe.id !== meal?.recipe_id)];
  const flip = (id) => setQuery({ only: (on.includes(id) ? on.filter((x) => x !== id) : [...on, id]).join('.') || null });
  return html`<${Page} title="Recipes"><${Running} /><div class="recipes-find"><${Seek} value=${q} label="Name or ingredient" onInput=${(v) => setQuery({ q: v })} /><div class="recipes-filters" role="group" aria-label="Only show">${FILTERS.filter((f) => f.id !== 'liked' || recipes.some((r) => r.liked)).map((f) => html`<button type="button" class="chip" key=${f.id} aria-pressed=${on.includes(f.id) ? 'true' : 'false'} onClick=${() => flip(f.id)}>${f.label}</button>`)}</div></div>
    ${!list.length ? html`<p class="empty">Nothing in the book is all of that.</p>` : q.trim() ? html`<div class="recipes-tiles">${list.map((x) => html`<${Tile} key=${x.recipe.id} recipe=${x.recipe} />`)}</div>` : html`<${Book} list=${list} c=${c} tonight=${meal?.recipe_id} />`}
    <p class="t-s t-2 gap-t">To add one, give Claude a link, a photo of the page, or say how it goes.</p>${!q.trim() && html`<div class="recipes-below"><${Week} />${list.length > 0 && html`<${Section} title=${on.length ? 'These' : 'All of them'} side=${list.length}><div class="recipes-tiles">${[...list].sort((a, b) => a.recipe.name.localeCompare(b.recipe.name)).map((x) => html`<${Tile} key=${x.recipe.id} recipe=${x.recipe} />`)}</div><//>`}</div>`}<//>`;
}

export default function Recipes({ route }) {
  const id = route.rest[0]; if (!id) return html`<${Shelf} route=${route} />`; const recipe = rows('recipes').find((r) => r.id === id);
  if (!recipe) return html`<${Page} title="Recipes"><p class="empty">That page is not in the book. <a href="#/recipes">See them all</a></p><//>`;
  return html`<${Recipe} recipe=${recipe} route=${route} />${route.rest[1] === 'cook' && html`<${Cook} recipe=${recipe} route=${route} />`}`;
}
