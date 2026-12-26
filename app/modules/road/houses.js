// houses.js - every house there has ever been: found by a word, a kind
// or an order. A new one is pasted here and copied for Claude to look at.
import { html, useState } from '../../vendor/ui.js';
import { Section, Seek, Sheet, Button, Chip } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { FILTERS } from '../../engine/road-ahead/page/state.js';
import { sortRows } from '../../engine/road-ahead/page/model.js';
import { assessMessage } from '../../engine/road-ahead/page/message.js';
import { day, daysBetween, found, k, limitOf, plural, stops, verdict } from './help.js';
import { Sketch, copyOut, to } from './parts.js';

const ORDERS = [['', 'Soonest sale'], ['status', 'Furthest along'], ['verdict', 'Best money first'], ['buy', 'Lowest price'], ['bid', 'Highest limit'], ['profit', 'Most profit'], ['profit_opt', 'Most profit, if works go well'], ['name', 'Name']];
const DOWN = new Set(['bid', 'profit', 'profit_opt']);
const STATUS = { chase: 'Being chased', viewing: 'Viewing', legal: 'Legal pack', survey: 'Survey', bid: 'Bidding', offer: 'Offer in', watch: 'Watching', unreviewed: 'Not looked at yet', dropped: 'Dropped', closed: 'Closed', lost: 'Lost', won: 'Won' };
export const statusOf = (r) => (r.purpose === 'benchmark' ? 'To measure others by' : STATUS[r.status] ?? r.status);

function Paste({ onClose }) {
  const [text, set] = useState('');
  return html`<${Sheet} title="A house you have found" onClose=${onClose}><p class="t-2">Paste what the listing says. Copy it, send it to Claude with the floor plan, and it comes back here worked out.</p><label class="road-field"><span>The listing</span><textarea class="road-paste" rows="9" data-first value=${text} onInput=${(e) => set(e.target.value)}></textarea></label><div class="flow gap-t"><${Button} kind="main" icon="copy" disabled=${!text.trim()} onClick=${() => copyOut(assessMessage(text), 'and attach the floor plan.')}>Copy for Claude<//><span class="t-s t-2">Not kept here.</span></div><//>`;
}

export function Houses({ w, q, today }) {
  const [paste, setPaste] = useState(false); const filter = FILTERS.find((f) => f.key === w.state.filter) ?? FILTERS[0]; const words = q.q ?? ''; const all = found(w.rows, words); const shown = sortRows(all.filter((x) => (words ? true : filter.test(x.row))), w.state.sort, DOWN.has(w.state.sort) ? 'desc' : 'asc');
  return html`<div class="road-find"><${Seek} value=${words} label="Find a house" onInput=${(v) => setQuery({ q: v })} /><${Button} icon="plus" onClick=${() => setPaste(true)}>Found one<//></div>
    ${!words && html`<div class="chips road-filters" role="group" aria-label="Which houses">${FILTERS.map((f) => { const n = w.data.register.filter(f.test).length; return n || f.key === filter.key ? html`<button type="button" class=${`chip ${f.key === filter.key ? 'chip--on' : ''}`} key=${f.key} aria-pressed=${f.key === filter.key ? 'true' : 'false'} onClick=${() => setQuery({ f: f.key === FILTERS[0].key ? null : f.key })}>${{ benchmarks: 'To measure by', history: 'Finished with' }[f.key] ?? f.label} ${n}</button>` : null; })}</div>`}
    <${Section} title=${words ? plural(shown.length, 'house') : { live: 'In play', history: 'Finished with', benchmarks: 'To measure others by' }[filter.key] ?? filter.label} side=${shown.length > 1 && html`<label class="road-order"><span class="sr">In what order</span><select value=${w.state.sort ?? ''} onChange=${(e) => setQuery({ sort: e.target.value })}>${ORDERS.map(([id, name]) => html`<option key=${id} value=${id} selected=${id === (w.state.sort ?? '')}>${name}</option>`)}</select></label>`}>
      ${shown.length ? html`<p class="road-reg__narrow road-rests">What each will likely go for, and the most to pay.</p><div class="road-reg" role="list"><div class="road-reg__head" aria-hidden="true"><span></span><span>House</span><span>Sale</span><span>Likely</span><span>Limit</span><span>Profit</span><span>The money says</span></div>
        ${shown.map((x) => { const r = x.row; const lim = limitOf(x); const bad = stops(x); const sale = r.auction_on ? `${day(r.auction_on.slice(0, 10), today)}` : null; const n = r.auction_on ? daysBetween(today, r.auction_on.slice(0, 10)) : null;
          return html`<article class="road-reg__row" role="listitem" key=${r.code} data-off=${FILTERS[0].test(r) || r.status === 'unreviewed' || r.purpose === 'benchmark' ? null : 'true'}><${Sketch} row=${r} small /><div class="road-reg__name"><h3><a class="row__open" href=${to(q, r.code)}>${r.name}</a></h3><p>${[statusOf(r), r.status_reason, r.minutes_from_home !== null ? `${r.minutes_from_home} min` : null].filter(Boolean).join(' \u00b7 ')}</p><p class="road-reg__narrow">${[sale && n >= 0 ? `Auction ${sale}` : null, x.now ? verdict(x) : null].filter(Boolean).join('. ')}</p>${x.drift.length > 0 && html`<p><${Chip}>Due a fresh look<//></p>`}</div>
            <span class="road-reg__wide">${sale ?? html`<span class="t-2">No date</span>`}</span><span class="road-reg__likely">${x.L ? k(x.L.likely_buy) : html`<small>${r.guide_price ?? r.asking_price ? `${k(r.guide_price ?? r.asking_price)} asked` : 'No price'}</small>`}<small class="road-reg__narrow">${lim ? `limit ${k(lim.at)}` : ''}</small></span><span class="road-reg__wide">${lim ? html`${k(lim.at)}${lim.yours && html`<small>yours</small>`}` : '-'}</span><span class="road-reg__wide">${x.now ? k(x.now.profit_base) : '-'}</span><span class="road-reg__wide">${x.now ? verdict(x) : 'Not worked out'}${bad[0] && html`<small>${bad[0].text}</small>`}</span></article>`; })}</div>` : html`<p class="empty">${words ? `Nothing found for "${words}".` : 'None.'}</p>`}<//>
    ${paste && html`<${Paste} onClose=${() => setPaste(false)} />`}`;
}
