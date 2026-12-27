// page.js - one recipe: how many for, what it needs, and how it goes.
import { html, useState } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, Icon, say as toast } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { rows, patch, today } from '../../data/store.js';
import { members } from '../../data/session.js';
import { want } from '../../home/acts.js';
import { amount, factorFor } from '../../domain/recipes.js';
import { cupboard, lineState, toBuy, lastHad, live, counted, sayParts } from './sums.js';
import { Plate, Dim } from './plate.js';
import { Nights, Servings } from './nights.js';
import { WriteSheet } from './keep.js';
import { mayEdit } from '../../home/edit.js';

/** How many this is being made for: asked for, planned, or as written. */
export const servingsOf = (recipe, route) => { const asked = Math.round(+route.query.for); return asked >= 1 && asked <= 40 ? asked : live(rows('meals')).find((m) => m.recipe_id === recipe.id && m.on_date === today())?.servings ?? (recipe.serves > 0 ? recipe.serves : Math.max(2, members.value.length)); };
export const Said = ({ step, recipe, factor }) => sayParts(step, recipe, factor).map((p, i) => (p.mark ? html`<b class="recipes-amount" key=${i}>${p.text}</b>` : p.text));

const WORD = { in: 'In', coming: 'On the list', need: 'To buy' };
/** Someone has looked in the cupboard: that beats any reckoning. */
function correct(i, state) { const p = i.product_id && rows('products').find((x) => x.id === i.product_id); if (!p) return; const d = patch('products', p.id, { stock: state === 'in' ? 0 : 1 }); toast(`${p.name}: ${state === 'in' ? 'none left' : 'we have some'}`, { undo: d.undo }); }
function Line({ i, state, factor }) {
  const can = !!i.product_id; const cap = i.label[0].toUpperCase() + i.label.slice(1);
  const mark = html`<${Icon} name=${state === 'in' ? 'check' : state === 'coming' ? 'shopping' : 'plus'} class=${state === 'in' ? 't-ok' : state === 'need' ? 't-warn' : 't-2'} />`;
  return html`<${Row} lead=${mark} title=${html`${cap}<span class="sr">, ${WORD[state]}${can ? state === 'in' ? '. Press if there is none' : '. Press if we have some' : ''}</span>`} sub=${state === 'in' ? null : WORD[state]} onOpen=${can ? () => correct(i, state) : null} end=${html`<span class="row__fig">${i.quantity ? amount(i.quantity * factor, i.unit) : i.words ?? ''}</span>`} />`;
}

export function Recipe({ recipe, route }) {
  const [writing, write] = useState(false); const k = today(); const n = servingsOf(recipe, route); const factor = factorFor(recipe, n); const c = cupboard({ products: rows('products'), basket: rows('basket'), today: k }); const main = recipe.ingredients.filter((i) => !i.basic); const basics = recipe.ingredients.filter((i) => i.basic); const buying = toBuy(recipe, c, factor); const had = lastHad(rows('meals'), recipe.id, k);
  const go = `#/recipes/${encodeURIComponent(recipe.id)}/cook?for=${n}`; const like = () => { const d = patch('recipes', recipe.id, { liked: !recipe.liked }); toast(recipe.liked ? `${recipe.name}: no longer a favourite` : `${recipe.name}: a favourite`, { undo: d.undo }); };
  return html`<${Page} title=${recipe.name} back=${{ href: '#/recipes', label: 'Recipes' }} acts=${html`<${Button} kind="quiet" icon="star" label="Favourite" pressed=${recipe.liked ? 'true' : 'false'} onClick=${like} />${mayEdit() && html`<${Button} kind="quiet" icon="edit" label="Change it" onClick=${() => write(true)} />`}<${Button} kind="main" icon="play" href=${go}>Cook<//>`}>
    <div class="recipes-one"><div class="recipes-one__pic"><${Plate} recipe=${recipe} crop /><${Dim} recipe=${recipe} parts />
      <div class="recipes-when"><span class="t-2">Have it on</span><${Nights} recipe=${recipe} servings=${n} /></div>
      ${had && html`<p class="t-2">Last had ${say.day(had)}</p>`}</div>
    <div><${Section} title="What goes in" side=${recipe.serves > 0 ? html`<${Servings} n=${n} onChange=${(x) => setQuery({ for: x })} />` : mayEdit() && html`<${Button} small onClick=${() => write(true)}>Say how many it feeds<//>`}>
      <${Schedule} label="Ingredients">${main.map((i) => html`<${Line} key=${i.label} i=${i} state=${lineState(i, c)} factor=${factor} />`)}<//>
      ${basics.length > 0 && html`<p class="recipes-basics">And ${basics.map((i) => counted(i, factor)).join(', ')}</p>`}
      ${buying.length > 0 && html`<div class="recipes-buy"><${Button} icon="shopping" onClick=${() => want(buying)}>Add ${buying.length === 1 ? buying[0].label.toLowerCase() : `these ${buying.length}`} to shopping<//></div>`}<//>
    <${Section} title="How it goes"><ol class="recipes-steps">${recipe.steps.map((s, i) => html`<li key=${i}><span><${Said} step=${s} recipe=${recipe} factor=${factor} /></span>${s.minutes ? html`<small>${say.minutes(s.minutes)}</small>` : null}</li>`)}</ol>${recipe.note && html`<p class="recipes-note">${recipe.note}</p>`}<//></div></div>${writing && html`<${WriteSheet} recipe=${recipe} onClose=${() => write(false)} />`}<//>`;
}
