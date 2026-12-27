// Shopping: what to buy, by shop, and one press to send for it.
import { html, useEffect, useState } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, Icon, Sheet, Tick, Blank, styles } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { rows, today, catchUp } from '../../data/store.js';
import { mode } from '../../data/session.js';
import { likely, onList, oneEach, cost, asText, gentler, daysLeft } from '../../domain/shopping.js';
import { daysBetween } from '../../kernel/time.js';
import { byShop, readList, guess, split, waiting, gotToday, names, next, pack, asItems } from './sums.js';
import { buy, back, laterProduct, got, ungot, order, inOrder, arrived, didNotBuy, share, askLess } from './acts.js';
import { Item, Off } from './row.js';
import { Usuals, Product, Line, Starter } from './usuals.js';
import { mayEdit } from '../../home/edit.js';

await styles(import.meta.url);
const live = (t) => rows(t).filter((x) => x.status !== 'closed');

/** One line at the top. Commas make several; Enter puts them down. */
function Add() {
  const [q, set] = useState(''); const products = live('products'); const hits = q.trim() ? guess(q, products) : []; const will = q.trim() ? readList(q, products) : [];
  const put = (e) => { e?.preventDefault(); if (!q.trim()) return; buy(readList(q, products)); set(''); };
  const pick = (p) => { const n = /(?:^|[,;])\s*(\d{1,2})\s*x?\s+[^,;]*$/.exec(q)?.[1]; const before = q.split(/[,;]/).slice(0, -1).join(','); buy([...(before.trim() ? readList(before, products) : []), { product: p, label: p.name, quantity: n ? +n : 1 }]); set(''); };
  return html`<form class="shopping-add" onSubmit=${put}><label class="seek"><${Icon} name="plus" class="t-2" /><span class="sr">Add to the list</span><input value=${q} onInput=${(e) => set(e.target.value)} placeholder="Milk, 2 bread" enterkeyhint="done" autocomplete="off" autocapitalize="sentences" />${q.trim() && html`<${Button} kind="quiet" onClick=${put}>Add<//>`}</label>
    ${hits.length > 0 && html`<div class="shopping-add__hits" role="group" aria-label="Usuals">${hits.map((p) => html`<button type="button" class="chip" key=${p.id} onClick=${() => pick(p)}>${p.name}</button>`)}</div>`}
    ${will.length > 0 && html`<p class="t-s t-2" aria-live="polite">Adds ${will.map((x, i) => html`${i ? ', ' : ''}<b>${x.quantity > 1 ? `${x.quantity} x ` : ''}${x.label}</b>`)}</p>`}</form>`;
}

/** A total never hides what it left out. With no price at all there is no
 *  total, and nothing to say about one. */
const sum = (total, unpriced) => (total > 0 ? [say.pounds(total), unpriced > 0 && `${unpriced} not priced`].filter(Boolean).join(', ') : '');

/** A shop's own line: how much, and the one press that deals with it.
 *  `low` is a shop's worth of things not on the list yet. */
function Shop({ g, low }) {
  const [asking, ask] = useState(false); const products = rows('products'); const isLive = mode.value === 'live'; const { can, cannot, link } = split(g.shop, g.items, products); const byLink = g.shop === 'Amazon' && (link || !isLive); const text = () => asText(isLive && link ? cannot : g.items, products); const quiet = !!low;
  const act = byLink && html`<${Button} small kind="main" icon="out" onClick=${() => (isLive ? order(g.shop, g.items) : ask(true))}>Order ${isLive ? can.length : g.items.length}<//>`;
  return html`<div class="shopping-shop"><h3>${g.shop} <small>${sum(g.total, g.unpriced)}</small></h3>${!quiet && !byLink && g.items.length > 1 && html`<${Button} small kind="quiet" icon="check" onClick=${() => got(g.items)}>Got all<//>`}${!quiet && (!byLink || (isLive && cannot.length > 0)) && html`<${Button} small icon="copy" onClick=${() => share(g.shop, text())}>${byLink ? `Copy ${cannot.length}` : 'Share'}<//>`}${act}
    ${asking && html`<${Sheet} title=${`Order from ${g.shop}`} onClose=${() => ask(false)}><div class="stack"><p>For a real household this opens ${g.shop} in a new tab, basket filled, ready to pay there. This one is invented, so nothing is opened.</p><${Schedule} label="What would be in the basket">${g.items.map((it) => html`<${Row} key=${it.id ?? it.product_id} title=${it.label} sub=${pack(products.find((p) => p.id === it.product_id))} end=${html`<span class="row__fig">${it.quantity}</span>`} />`)}<//><div><${Button} kind="main" icon="check" onClick=${() => { ask(false); order(g.shop, g.items); }}>Mark as ordered<//></div></div><//>`}</div>`;
}

function Buying({ list, soon }) {
  const groups = byShop(list, rows('products')); const have = gotToday(rows('basket'), today()); const about = sum(cost(list, rows('products')), groups.reduce((a, g) => a + g.unpriced, 0));
  return html`<${Section} title="Buying" class="shopping-buying" side=${list.length ? [list.length === 1 ? '1 thing' : `${list.length} things`, about && `about ${about}`].filter(Boolean).join(', ') : null}>
    ${!list.length && html`<p class="empty">Nothing to buy.${soon ? ` ${soon.p.name} is next, ${say.inDays(soon.left)}.` : ''}</p>`}
    ${groups.map((g) => html`<div key=${g.shop} role="group" aria-label=${g.shop}><${Shop} g=${g} />${g.aisles.map(([a, items]) => html`<div class="shopping-aisle" key=${a}><h4 class=${g.aisles.length === 1 && a === 'Other' ? 'sr' : null}>${a}</h4><div role="list" aria-label=${a}>${items.map((it) => html`<${Item} key=${it.id} it=${it} />`)}</div></div>`)}</div>`)}
    ${have.length > 0 && html`<details class="shopping-got"><summary>Got today: ${have.length}</summary><${Schedule}>${have.map((it) => html`<${Row} key=${it.id} done lead=${html`<${Tick} on=${true} label=${`${it.label}, got`} onChange=${() => ungot(it)} />`} title=${it.label} />`)}<//></details>`}<//>`;
}

const word = (n) => (n < 0 ? 'Probably out' : n === 0 ? 'Out today' : n === 1 ? '1 day left' : `${n} days left`);
function LowRow({ x }) {
  const less = gentler(x.p, rows('basket')); const take = () => buy([{ product: x.p, label: x.p.name }], 'usual');
  return html`<div><${Off} title=${x.p.name} sub=${pack(x.p)} late=${word(x.left)} product=${x.p} add=${take} onOpen=${() => setQuery({ item: x.p.id })} left=${{ text: 'Buy', go: take }} right=${{ text: 'Not now', go: () => laterProduct(x.p) }} />${less && html`<div class="shopping-less"><span>Turned down three times.</span><${Button} small onClick=${() => askLess(x.p, less)}>Ask every ${less} days<//></div>`}</div>`;
}
function Low({ low }) {
  const [all, showAll] = useState(false); if (!low.length) return null; const at = new Map(low.map((x) => [x.p.id, x])); const groups = byShop(asItems(low.map((x) => x.p)), rows('products')); const short = low.length > 9 && !all;
  return html`<${Section} title="Running low" side=${html`<${Button} small icon="plus" onClick=${() => buy(low.map((x) => ({ product: x.p, label: x.p.name })), 'usual')}>Add all ${low.length}<//>`}>
    ${groups.map((g) => html`<div key=${g.shop} role="group" aria-label=${`Running low, ${g.shop}`} class="shopping-low"><${Shop} g=${g} low /><div role="list" aria-label=${g.shop}>${g.items.slice(0, short ? 5 : 99).map((it) => html`<${LowRow} key=${it.product_id} x=${at.get(it.product_id)} />`)}</div></div>`)}
    ${short && groups.some((g) => g.items.length > 5) && html`<${Button} kind="quiet" icon="down" onClick=${() => showAll(true)}>${groups.reduce((a, g) => a + Math.max(0, g.items.length - 5), 0)} more<//>`}<//>`;
}

function Later({ list }) {
  const k = today(); if (!list.length) return null;
  return html`<${Section} title="Not now" class="shopping-later"><div role="list" aria-label="Not now">${list.map((it) => html`<${Off} key=${it.id} title=${it.label} sub=${it.until ? `Asks again ${say.inDays(daysBetween(k, it.until))}` : 'Kept until you want it'} add=${() => back(it)} onOpen=${() => back(it)} left=${{ text: 'Buy', go: () => back(it) }} />`)}</div><//>`;
}

function Coming() {
  const list = rows('orders').filter((o) => o.status === 'placed').sort((a, b) => ((a.arrives_on ?? '9') < (b.arrives_on ?? '9') ? -1 : 1)); if (!list.length) return null; const k = today();
  return html`<${Section} title="On its way"><${Schedule}>${list.map((o) => { const it = inOrder(o); const when = o.arrives_on ? (o.arrives_on < k ? `was due ${say.near(o.arrives_on).toLowerCase()}` : say.near(o.arrives_on)) : o.placed_on === k ? 'Ordered today' : `Ordered ${say.date(o.placed_on)}`; return html`<${Row} key=${o.id} icon="buying" title=${it.length ? names(it) : o.label ?? o.shop} sub=${html`${o.shop}, ${say.pounds(o.total)}. ${when}<span class="shopping-order"><${Button} small icon="check" onClick=${() => arrived(o)}>Received<//><${Button} small kind="quiet" onClick=${() => didNotBuy(o)}>Didn't buy<//></span>`} />`; })}<//><//>`;
}

/** Two people in two aisles: while this is open, what the other has got is
 *  looked for every few seconds rather than once a minute. */
const TOGETHER = 15000;
function useCompany() { useEffect(() => { const t = setInterval(() => { if (mode.value === 'live' && document.visibilityState === 'visible') catchUp(); }, TOGETHER); return () => clearInterval(t); }, []); }

export default function Shopping({ route }) {
  useCompany(); const [picking, pick] = useState(false);
  const k = today(); const basket = rows('basket'); const products = live('products'); const usuals = products.filter((p) => p.is_staple); const list = oneEach(basket.filter((b) => onList(b, k))); const low = likely({ products, basket, today: k, within: 3 }); const usual = route.query.tab === 'usuals'; const open = products.find((p) => p.id === route.query.item); const line = list.find((b) => b.id === route.query.line || b.also?.includes(route.query.line));
  const fresh = !usuals.length && !list.length && !waiting(basket, k).length && !gotToday(basket, k).length; const start = mayEdit() && html`<${Button} kind="main" icon="check" onClick=${() => pick(true)}>Pick the usuals<//>`;
  const acts = !fresh && html`<${Button} icon=${usual ? 'left' : 'clock'} onClick=${() => setQuery({ tab: usual ? null : 'usuals' })}>${usual ? 'The list' : 'Usuals'}<//>`;
  return html`<${Page} title=${usual ? 'Usuals' : 'Shopping'} lede=${usual && usuals.length ? `${usuals.length} ${usuals.length === 1 ? 'thing' : 'things'}, soonest out first` : null} acts=${acts}>
    ${usual ? html`<${Usuals} products=${usuals.map((p) => ({ p, left: daysLeft(p, k) }))} start=${start} onMore=${() => pick(true)} />` : html`<${Add} />${fresh ? html`<${Blank} icon="buying" title="Start with what you always buy" act=${start}>Tick the ordinary things once. After that they are offered again before they run out.<//>` : html`<div class="shopping"><${Buying} list=${list} soon=${next(usuals, basket, k)} /><div class="shopping-side"><${Low} low=${low} /><${Later} list=${waiting(basket, k)} /><${Coming} /></div></div>`}`}
    ${picking && html`<${Starter} listToo=${!usuals.length} onClose=${() => pick(false)} />`}
    ${open && html`<${Product} key=${open.id} p=${open} onClose=${() => setQuery({ item: null })} />`}${line && html`<${Line} key=${line.id} it=${line} onClose=${() => setQuery({ line: null })} />`}<//>`;
}
