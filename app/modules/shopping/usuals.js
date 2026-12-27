// usuals.js - what is always in the house, and how long until each is not.
import { html, useState } from '../../vendor/ui.js';
import { Section, Schedule, Row, Button, Icon, Sheet, Switch, Meter, Figures, Figure, Blank } from '../../ui/kit.js';
import { AsTable } from '../../ui/charts.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { rows, today } from '../../data/store.js';
import { AISLES, daysLeft, onList } from '../../domain/shopping.js';
import { sayEvery } from '../../domain/chores.js';
import { daysBetween } from '../../kernel/time.js';
import { WHEN, inTime, each, pence, pack } from './sums.js';
import { buy, drop, got, later, often, ranOut, justBought, laterProduct, stock } from './acts.js';
import { link } from '../../shell/router.js';
import { boughtFor, dinnerFor } from '../../domain/joined.js';
import { notYet } from '../../domain/larder.js';
import { EditSheet, mayEdit } from '../../home/edit.js';
import { PickSheet } from '../../home/pick.js';
import { Bigger } from './row.js';

const left = (n) => (n === null ? 'Not known' : n === 1 ? '1 day' : `${n} days`);
/** A date worked out from a habit is never said as if somebody looked. */
const habit = (p) => { const s = [p.last_bought_on && `bought ${say.date(p.last_bought_on)}`, p.reorder_interval_days && `usually ${sayEvery(p.reorder_interval_days)}`].filter(Boolean).join(', '); return s ? s[0].toUpperCase() + s.slice(1) : 'Now and then'; };
export function Usuals({ products, start, onMore }) {
  const [adding, add] = useState(false); const form = adding && html`<${EditSheet} list="products" title="Add a usual" with=${{ is_staple: true }} onClose=${() => add(false)} />`;
  if (!products.length) return html`<${Blank} icon="clock" title="What you buy again and again" act=${start && html`${start}<${Button} icon="plus" onClick=${() => add(true)}>Add one<//>`}>Each is offered on the list before it runs out.<//>${form}`;
  const on = new Map(rows('basket').filter((b) => (b.state === 'ordered' || onList(b, today())) && b.product_id).map((b) => [b.product_id, b.state])); const groups = WHEN.map((w) => ({ ...w, list: products.filter((x) => inTime(x.left) === w.id).sort((a, b) => (a.left ?? 1e6) - (b.left ?? 1e6)) })).filter((g) => g.list.length);
  const all = (g) => { const want = g.list.filter((x) => !on.has(x.p.id)); return g.id === 'new' && want.length > 1 ? html`<${Button} small icon="plus" onClick=${() => buy(want.map((x) => ({ product: x.p, label: x.p.name })), 'usual')}>Add all ${want.length}<//>` : g.list.length; };
  return html`${mayEdit() && html`<div class="flow shopping-more"><${Button} small icon="plus" onClick=${() => add(true)}>Add one<//>${notYet(rows('products')).length > 5 && html`<${Button} small kind="quiet" icon="check" onClick=${onMore}>Pick from a list<//>`}</div>`}${form}<div class="shopping-usuals">${groups.map((g) => html`<${Section} key=${g.id} title=${g.label} side=${all(g)}><${Schedule} label=${g.label}>${g.list.map(({ p, left: n }) => html`<${Row} key=${p.id} title=${p.name} onOpen=${() => setQuery({ item: p.id })}
    sub=${n === null || n <= 0 ? habit(p) : html`<span class="shopping-left"><${Meter} value=${n / p.reorder_interval_days} label=${`${n} of ${p.reorder_interval_days} days left`} /><span>${left(n)}</span></span>`}
    end=${on.has(p.id) ? html`<span class="shopping-on" title=${on.get(p.id) === 'ordered' ? 'On its way' : 'On the list'}><${Icon} name=${on.get(p.id) === 'ordered' ? 'buying' : 'check'} class="t-ok" /><span class="sr">${on.get(p.id) === 'ordered' ? 'On its way' : 'On the list'}</span></span>` : html`<${Button} kind="quiet" icon="plus" label=${`Add ${p.name}`} onClick=${() => buy([{ product: p, label: p.name }], 'usual')} />`} />`)}<//><//>`)}</div>`;
}

/** The ordinary things, ticked, to keep in one go. */
export function Starter({ listToo, onClose }) {
  const [both, set] = useState(listToo); const all = notYet(rows('products')); const groups = AISLES.map((a) => ({ title: a, items: all.filter((t) => t.aisle === a).map((t) => ({ id: t.name, label: t.name, sub: `About ${sayEvery(t.days)}` })) })).filter((g) => g.items.length);
  return html`<${PickSheet} tight title="The usuals" note="How often is a first guess for two people. Say when something runs out and it is put right." groups=${groups} start=${all.filter((t) => t.first).map((t) => t.name)} word=${(n) => `Add ${n}`} onKeep=${(ids) => stock(all.filter((t) => ids.has(t.name)), both)} onClose=${onClose}><span class="flow"><${Switch} label="On the list now as well" on=${both} onChange=${set} /><span aria-hidden="true">On the list now</span></span><//>`;
}

/** Something on the list that is not a usual: what can be done with it, who
 *  it is for, and the way for it to become one. */
export function Line({ it, onClose }) {
  const [making, make] = useState(false); const act = (fn) => () => { fn(); onClose(); }; const by = rows('people').find((x) => x.id === it.added_by); const whose = boughtFor(it, rows('people'));
  if (making) return html`<${EditSheet} list="products" title="Buy this often" with=${{ name: it.label, aisle: it.aisle && it.aisle !== 'Other' ? it.aisle : null, reorder_interval_days: 7 }} keep=${(said) => { often(it, said); onClose(); }} onClose=${() => make(false)} />`;
  return html`<${Sheet} title=${it.label} onClose=${onClose}><div class="stack"><p class="t-2">${by ? `${by.name} asked for it.` : 'On the list.'}</p><div class="flow"><${Button} kind="main" icon="check" onClick=${act(() => got([it]))}>Got it<//><${Button} onClick=${act(() => later(it))}>Not now<//><${Button} kind="quiet" icon="bin" onClick=${act(() => drop(it))}>Take it off<//></div>
    ${whose ? html`<${Schedule}><${Row} icon="occasions" title=${`${whose.name}'s birthday`} href=${link('occasions')} /><//>` : mayEdit() && html`<${Schedule}><${Row} icon="clock" title="We buy this often" sub="Offered again before it runs out" onOpen=${() => make(true)} /><//>`}</div><//>`;
}

export function Product({ p, onClose }) {
  const [edit, setEdit] = useState(false); const k = today(); const n = daysLeft(p, k); const since = p.last_bought_on ? daysBetween(p.last_bought_on, k) : null; const per = each(p.typical_price, p.pack_qty, p.unit); const line = rows('basket').find((b) => b.product_id === p.id && ['wanted', 'ordered'].includes(b.state)); const state = line?.state; const dinner = line?.source === 'recipe' ? dinnerFor(p.id, rows('meals'), rows('recipes'), k) : null;
  const seen = rows('prices').filter((x) => x.product_id === p.id && x.status !== 'closed').sort((a, b) => a.price / a.pack_qty - b.price / b.pack_qty); const act = (fn) => () => { fn(); onClose(); };
  if (edit) return html`<${EditSheet} list="products" row=${p} onClose=${(gone) => { setEdit(false); if (gone) onClose(); }} />`;
  return html`<${Sheet} title=${p.name} onClose=${onClose}><div class="stack">
    <${Figures}><${Figure} label="Left" value=${n === null ? 'Not known' : n < 0 ? 'Likely out' : n === 0 ? 'Out today' : n} unit=${n > 0 ? (n === 1 ? 'day' : 'days') : null} note=${since === null ? 'Never bought here' : since === 0 ? 'Bought today' : `Bought ${say.date(p.last_bought_on)}`} /><${Figure} label=${p.shop} value=${say.pounds(p.typical_price, true)} note=${[pack(p), per && `${pence(per.value)} ${per.per}`].filter(Boolean).join(', ')} /><//>
    ${p.reorder_interval_days && html`<div class="field"><span>Bought ${sayEvery(p.reorder_interval_days)}</span><${Meter} value=${n === null ? 0 : n / p.reorder_interval_days} label=${`${Math.max(0, n ?? 0)} days left`} /></div>`}
    <div class="flow">${state === 'ordered' ? html`<span class="t-2">On its way</span>` : state ? html`<${Button} kind="main" icon="check" onClick=${act(() => got([line]))}>Got it<//><${Button} onClick=${act(() => later(line))}>Not now<//><${Button} onClick=${act(() => drop(line))}>Take it off<//>` : html`<${Button} kind="main" icon="plus" onClick=${act(() => buy([{ product: p, label: p.name }], 'usual'))}>Buy<//><${Button} onClick=${act(() => laterProduct(p))}>Not now<//>`}${!state && since !== 0 && html`<${Button} onClick=${act(() => justBought(p))}>Bought it<//>`}${since > 1 && html`<${Button} onClick=${act(() => ranOut(p, since))}>Ran out today<//>`}${mayEdit() && html`<${Button} kind="quiet" icon="edit" onClick=${() => setEdit(true)}>Change<//>`}</div>
    ${dinner && html`<${Schedule}><${Row} icon="recipes" title=${`For ${dinner.recipe.name}`} sub=${say.near(dinner.on)} href=${link('recipes', dinner.recipe.id)} /><//>`}
    <${Bigger} product=${p} />
    ${seen.length > 0 && html`<${AsTable} head=${['Seen at', 'Pack', 'Price', 'Each']} rows=${[...seen, { shop: `${p.shop}, usual`, pack_label: p.pack_label, price: p.typical_price, pack_qty: p.pack_qty }].map((x) => { const e = each(x.price, x.pack_qty, p.unit); return [`${x.shop}${x.seen_on ? `, ${say.date(x.seen_on)}` : ''}`, pack(x), say.pounds(x.price, true), e ? pence(e.value) : '-']; })} />`}</div><//>`;
}
