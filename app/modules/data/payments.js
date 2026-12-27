// payments.js - every payment there is, found by who was paid, and one of
// them opened to put it right.
import { html, useState } from '../../vendor/ui.js';
import { Page, Schedule, Row, Button, Seek, Empty } from '../../ui/kit.js';
import { rows, byId } from '../../data/store.js';
import { person } from '../../data/session.js';
import { link, go, route, setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { EditSheet, mayEdit } from '../../home/edit.js';
import { KINDS_OF_SPEND, kindOf, total } from '../../domain/spend.js';

/** Where a line leads: a payment opens here, and one that another list
 *  knows of opens there. */
const place = (x) => (x.from === 'bills' ? link('bills', x.bill) : x.from === 'orders' ? link('shopping') : x.from === 'works' ? link('money') : null);
export function Paid({ list }) {
  const [open, setOpen] = useState(null); const row = open && byId('spend', open);
  return html`<${Schedule} label="Payments">${list.map((x) => html`<${Row} key=${x.id} title=${x.what} href=${place(x)} onOpen=${x.from === 'spend' && mayEdit() ? () => setOpen(x.id) : null} sub=${[say.day(x.on), x.shop && x.shop !== x.what && x.shop, kindOf(x.kind).name, x.from === 'orders' && 'an order', x.by && person(x.by)?.name, x.is === 'due' && (x.sure ? 'when it falls due' : 'when it falls due, not confirmed')].filter(Boolean).join(', ')} end=${html`<b class="n">${x.amount < 0 ? `${say.pounds(-x.amount, true)} back` : say.pounds(x.amount, true)}</b>`} />`)}<//>${row && html`<${EditSheet} list="spend" row=${row} onClose=${() => setOpen(null)} />`}`;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function Payments({ b, id, add }) {
  const { q = '', kind = '' } = route.value.query; const [most, setMost] = useState(60); const words = q.toLowerCase().split(/\s+/).filter(Boolean); const row = id && rows('spend').find((s) => s.id === id && s.status !== 'closed');
  const all = [...b.list, ...b.works.map((w) => ({ id: w.id, on: w.spent_on, amount: w.amount, what: w.description, shop: w.vendor ?? null, kind: 'works', by: null, is: 'paid', sure: true, from: 'works' }))].sort((x, y) => (x.on < y.on ? 1 : x.on > y.on ? -1 : 0));
  const list = all.filter((x) => (!kind || x.kind === kind) && words.every((w) => `${x.what} ${x.shop ?? ''} ${kindOf(x.kind).name} ${x.amount.toFixed(2)}`.toLowerCase().includes(w))); const shown = list.slice(0, most); const months = [...new Set(shown.map((x) => x.on.slice(0, 7)))]; const first = list.at(-1); const some = KINDS_OF_SPEND.filter((k) => all.some((x) => x.kind === k.id));
  return html`<${Page} title="Payments" back=${{ href: '#/data', label: 'Data' }} acts=${add && html`<${Button} icon="plus" onClick=${() => add('spend')}>Payment<//>`}>
    <div class="data-find"><${Seek} label="Shop or amount" value=${q} onInput=${(v) => { setQuery({ q: v || null }); setMost(60); }} /><label><span class="sr">What sort</span><select value=${kind} onChange=${(e) => { setQuery({ kind: e.target.value || null }); setMost(60); }}><option value="">Any sort</option>${some.map((k) => html`<option key=${k.id} value=${k.id} selected=${kind === k.id}>${k.name}</option>`)}</select></label></div>
    <p class="t-2" role="status">${list.length ? `${list.length} ${list.length === 1 ? 'payment' : 'payments'}, ${say.pounds(total(list))} since ${say.day(first.on, true)}` : 'Nothing like that has been written down.'}</p>
    ${months.map((m) => html`<section key=${m} class="data-month" aria-label=${m}><h2>${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}</h2><${Paid} list=${shown.filter((x) => x.on.startsWith(m))} /></section>`)}
    ${list.length > most && html`<${Button} onClick=${() => setMost(most + 200)}>Show more<//>`}${!all.length && html`<${Empty}>Write one down, or bring in a bank statement.<//>`}
    <div class="flow gap-t"><${Button} href=${link('data', 'statement')}>Bring in a statement<//></div><//>${row && html`<${EditSheet} list="spend" row=${row} onClose=${() => go(link('data', 'payments'))} />`}`;
}
