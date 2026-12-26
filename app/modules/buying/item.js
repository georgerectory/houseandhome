// item.js - one thing to buy: what it is for, what to pay, and where
// that figure came from.
import { html } from '../../vendor/ui.js';
import { Section, Schedule, Row, Figures, Figure, Button, Meter } from '../../ui/kit.js';
import { link } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { now } from '../../data/now.js';
import { funding } from '../../engine/shopping.js';
import { HousePage, howSure, money } from '../../home/plans/which-house.js';
import { HOW, nice, ties } from '../../home/plans/plan.js';
import { bandOf } from '../../home/plans/parts.js';
import { materialsFor } from '../../home/plans/ties.js';
import { allIn } from '../../home/plans/room.js';
import { prices, spread, verdict } from './buy.js';
import { Ranges, between } from './parts.js';

const STATE = { live: 'Needed for work ahead', dormant: 'Waits for a job nobody has started', standalone: 'For the house, not for a job', closed: 'Finished with' };
const WHERE = { marketplace: 'Marketplace', second_hand: 'Second-hand', reclamation: 'Reclamation yard', amazon: 'Amazon', online: 'Online', high_street: 'In a shop', trade_counter: 'Trade counter', trade_quote: 'A quote', benchmark: 'Price guide', other: 'Elsewhere' };

export function Item({ id }) {
  const find = (d) => d.shopping_list.find((x) => x.id === id) ?? d.items.find((x) => x.id === id && x.kind === 'purchase');
  return html`<${HousePage} bare title=${(d) => find(d)?.title ?? 'Not here'} lede=${(d) => find(d)?.summary} acts=${html`<${Button} small href="#/buying">All buying<//><${Button} small href=${link('projects', id)}>Everything about it<//>`}>${(d) => {
    const i = find(d); if (!i) return html`<p class="empty">That is not on the list for ${d.property?.name ?? 'this house'}.</p>`;
    const f = funding(i); const p = prices(i, d.price_references, d.mp_line_benchmark, now()); const v = verdict(i, p, money); const jobs = ties(i.id, d.items, d.knowledge_links).usedBy; const own = i.acquisition === 'owned'; const stuff = materialsFor(i, d.theme_book); const hunt = (d.mp_line_benchmark ?? []).some((b) => b.work_item_id === i.id && !b.nothing_outstanding);
    return html`<p class="t-2">${own ? 'Already here' : STATE[i.demand_state] ?? ''}</p>
      ${!own && html`<${Figures} across=${3}><${Figure} label="On the list" value=${f.target == null ? 'Not known' : money(f.target)} note=${f.target == null ? null : [nice(howSure(i.cost_confidence)), between(spread([i]))].filter(Boolean).join(', ')} /><${Figure} label="Put aside" value=${money(f.saved)} note=${f.funded ? 'all of it' : f.shortfall ? `${money(f.shortfall)} to find` : null} /><${Figure} label="How" value=${HOW[i.acquisition] ? HOW[i.acquisition].replace('New or second-hand', 'Either') : 'Not said'} note=${bandOf(i)} /><//>`}
      ${!own && f.target > 0 && !f.funded && f.saved > 0 && html`<${Meter} value=${f.pct / 100} label=${`${Math.round(f.pct)}% put aside`} />`}
      ${p && (p.used || p.fresh) && html`<${Section} title="What to pay" side=${p.saving > 0 ? `${money(Math.round(p.saving))} less second-hand` : null}><${Ranges} p=${p} />${v && html`<p class="buying-warn t-s">${v}</p>`}<//>`}
      ${jobs.length > 0 && html`<${Section} title="For"><${Schedule}>${jobs.map((j) => html`<${Row} key=${j.id} title=${j.title} sub=${j.room_name} href=${link('projects', j.id)} end=${html`<small>${bandOf(j)}</small>`} />`)}<//><//>`}
      ${(i.room_name || stuff.length > 0 || hunt) && html`<${Section} title="Goes with"><${Schedule}>${stuff.map((r) => html`<${Row} key=${r.id} title=${r.name} sub="What to ask for" href=${link('materials', r.id)} />`)}${hunt && html`<${Row} title="The second-hand hunt" sub="What a good one looks like, and what to pay" href=${`#/market?for=${encodeURIComponent(i.id)}`} />`}${i.room_name && html`<${Row} title=${i.room_name} sub="The rest of the work there" href=${allIn(i.room_name)} />`}<//><//>`}
      ${p?.marks.length > 0 && html`<${Section} title="Prices found"><${Schedule}>${p.marks.map((r) => html`<${Row} key=${r.id} off=${r.stale} title=${WHERE[r.channel] ?? nice(r.channel)} sub=${[r.source_note, r.captured_on ? `${say.date(r.captured_on)}${r.stale ? ', too old to compare' : ''}` : 'no date, so not compared'].filter(Boolean).join(' \u00b7 ')} end=${html`<span class="buying-cost"><span class="row__fig">${money(Number(r.price_typical ?? r.price_low))}</span>${r.price_low != null && r.price_high != null && html`<small>${money(Number(r.price_low))} to ${money(Number(r.price_high))}</small>`}</span>`} />`)}<//><//>`}
      ${!p && !own && html`<p class="buying-none">No shop or second-hand prices are recorded to hold it against.</p>`}`; }}<//>`;
}
