// row.js - a line of the list that can be slid across, or pressed.
import { html, useRef, useState } from '../../vendor/ui.js';
import { Button, Tick, Icon } from '../../ui/kit.js';
import { rows, today } from '../../data/store.js';
import { me } from '../../data/session.js';
import { bigger, pack, priceOf } from './sums.js';
import { got, later, quantity, switchPack } from './acts.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { dinnerFor } from '../../domain/joined.js';

const FAR = 84;
/**
 * Slides sideways under a finger or a mouse. Up and down still belongs to
 * the page: the browser takes the pointer back the moment it is a scroll.
 * `left` and `right` are { text, go }, or nothing for a side that is shut.
 */
export function Slide({ left, right, children, still }) {
  const el = useRef(null); const s = useRef(null); const slid = useRef(false);
  const put = (x) => { el.current?.style.setProperty('--x', `${x}px`); };
  const down = (e) => { slid.current = false; if (e.button || still || e.target.closest('input')) return; s.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, dx: 0 }; };
  const move = (e) => {
    const r = s.current; if (!r || r.id !== e.pointerId) return; const dx = e.clientX - r.x; const dy = e.clientY - r.y;
    if (!r.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { s.current = null; return; } if (Math.abs(dx) < 10 || (dx > 0 ? !right : !left)) return; r.on = true; r.x += Math.sign(dx) * 10; el.current.setPointerCapture?.(r.id); el.current.dataset.held = ''; }
    r.dx = e.clientX - r.x; const open = r.dx > 0 ? right : left; const x = open ? r.dx : 0; put(x); el.current.dataset.side = x > 0 ? 'right' : 'left'; el.current.toggleAttribute('data-far', Math.abs(x) > FAR);
  };
  const up = (e) => {
    const r = s.current; s.current = null; if (!r?.on) return; slid.current = true; const node = el.current; delete node.dataset.held; const side = r.dx > 0 ? right : left; const go = e.type === 'pointerup' && side && Math.abs(r.dx) > FAR; node.removeAttribute('data-far');
    if (!go) { put(0); return; } put(Math.sign(r.dx) * node.offsetWidth); setTimeout(() => { put(0); side.go(); }, 150);
  };
  return html`<div class="shopping-slide" ref=${el} onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up} onClickCapture=${(e) => { if (slid.current) { slid.current = false; e.preventDefault(); e.stopPropagation(); } }} onDragStart=${(e) => e.preventDefault()}>
    <span class="shopping-slide__to" aria-hidden="true">${right?.text && html`<b data-for="right">${right.text}</b>`}${left?.text && html`<b data-for="left">${left.text}</b>`}</span><div class="shopping-slide__row">${children}</div></div>`;
}

/** A bigger pack, on the row it is about: the saving, then the working. */
export function Bigger({ product }) {
  const [open, set] = useState(false); const b = product && bigger(product, rows('prices'), today()); if (!b) return null;
  return html`<div class="shopping-bigger"><button type="button" class="shopping-bigger__line" aria-expanded=${open ? 'true' : 'false'} onClick=${() => set(!open)}><${Icon} name=${open ? 'up' : 'down'} /><span>${b.line}</span></button>
    ${open && html`<div class="shopping-bigger__sum"><ul>${b.working.map((w) => html`<li key=${w}>${w}</li>`)}</ul><${Button} small onClick=${() => switchPack(product, b)}>Buy ${pack(b.offer)} from now on<//></div>`}</div>`;
}

/** Why it is here, when that is not simply that you put it there. */
const why = (it) => { if (it.source === 'recipe') { const d = dinnerFor(it.product_id, rows('meals'), rows('recipes'), today()); return d ? `for ${d.recipe.name.toLowerCase()}, ${say.near(d.on).toLowerCase()}` : 'for a recipe'; } const p = it.added_by !== me.value?.id && rows('people').find((x) => x.id === it.added_by); return p ? `${p.name} asked` : null; };

/** One thing to buy. Tick it in the shop, slide it for later, press it to open. */
export function Item({ it }) {
  const p = rows('products').find((x) => x.id === it.product_id); const price = priceOf(it, rows('products')); const n = it.quantity ?? 1; const sub = [pack(p), price !== null && `${say.pounds(price * n, true)}${n > 1 ? ` for ${n}` : ''}`, why(it)].filter(Boolean).join(', ');
  return html`<${Slide} right=${{ text: 'Not now', go: () => later(it) }}><div class="shopping-row" role="listitem">
    <${Tick} on=${false} label=${`Got ${it.label}`} onChange=${() => got([it])} />
    <button type="button" class="shopping-row__name" onClick=${() => setQuery(it.product_id ? { item: it.product_id } : { line: it.id })}><span class="row__title">${it.label}</span>${sub && html`<span class="row__sub">${sub}</span>`}</button>
    <span class="shopping-row__n">${n > 1 && html`<button type="button" class="shopping-step" aria-label=${`One fewer ${it.label}`} onClick=${() => quantity(it, n - 1)}><${Icon} name="minus" /></button>`}<b class="num" aria-label=${`Quantity ${n}`}>${n}</b><button type="button" class="shopping-step" aria-label=${`One more ${it.label}`} onClick=${() => quantity(it, n + 1)}><${Icon} name="plus" /></button></span>
    <span class="shopping-row__grip" aria-hidden="true"><${Icon} name="grip" /></span></div><${Bigger} product=${p} /><//>`;
}
/** A thing that is not on the list: running low, or put off. */
export function Off({ title, sub, late, add, onOpen, product, left, right }) {
  return html`<${Slide} left=${left} right=${right}><div class="shopping-row shopping-row--off" role="listitem">
    <button type="button" class="shopping-row__name" onClick=${onOpen} aria-label=${onOpen === add ? `Add ${title}` : title}><span class="row__title">${title}</span>${sub && html`<span class="row__sub">${sub}</span>`}</button>${late && html`<span class="row__when">${late}</span>`}
    <${Button} kind="quiet" icon="plus" label=${`Add ${title}`} onClick=${add} /></div><${Bigger} product=${product} /><//>`;
}
