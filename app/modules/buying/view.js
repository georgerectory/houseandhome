// Buying: what the work needs bought, worked out from the jobs that need
// it and never typed. What can be bought now, the list by trip, what
// waits for a job, the stockpiles, and new against second-hand.
import { html } from '../../vendor/ui.js';
import { Section, Schedule, Segmented, Figures, Figure, Button, styles } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import * as prefs from '../../data/prefs.js';
import { HousePage, Fold, NotWorkedOut, Price, money, plural, workedOut } from '../../home/plans/which-house.js';
import { AXES, parts, parked, ready, runs, sum } from './buy.js';
import { Thing } from './parts.js';
import { Piles } from './piles.js';
import { Prices } from './prices.js';
import { Item } from './item.js';

await styles(import.meta.url);

const TABS = [{ id: 'list', label: 'List' }, { id: 'piles', label: 'Stockpiles' }, { id: 'prices', label: 'Prices' }];
const Sum = ({ s }) => html`<span class="buying-cost"><${Price} value=${s.total} sure=${s.sure} />${s.unpriced > 0 && html`<small>${s.unpriced} not priced</small>`}</span>`;

function List({ d, q }) {
  const p = parts(d.shopping_list); const want = [...p.work, ...p.house]; const now = ready(want); const work = sum(p.work); const house = sum(p.house); const later = sum(p.waits, parked);
  const axis = AXES.some((a) => a.id === q.by) ? q.by : prefs.getOneOf('hh-buying-by', AXES.map((a) => a.id), 'room'); const pick = (v) => { prefs.set('hh-buying-by', v); setQuery({ by: v === 'room' ? null : v }); };
  return html`<${Figures} across=${3}>
      <${Figure} label="Work ahead" value=${money(Math.round(work.total))} note=${[work.sure ? null : 'roughly', work.left > 0 ? `${money(Math.round(work.left))} to find` : 'all put aside'].filter(Boolean).join(', ')} />
      <${Figure} label="For the house" value=${money(Math.round(house.total))} note=${house.sure ? plural(house.n, 'thing') : `roughly, ${plural(house.n, 'thing')}`} />
      <${Figure} label="Not yet" value=${money(Math.round(later.total))} note=${later.sure ? 'work not started' : 'roughly, work not started'} /><//>
    <${Section} title="Buy now" note=${now.length ? null : 'Nothing has all its money set aside yet.'}>${now.length > 0 && html`<${Schedule} label="Ready to buy, with the money set aside">${now.map((i) => html`<${Thing} key=${i.id} i=${i} />`)}<//>`}<//>
    <${Section} title="By trip" side=${plural(want.length, 'thing')}>
      <div class="scroll-x"><${Segmented} label="Group by" options=${AXES} value=${axis} onChange=${pick} /></div>
      <div class="sched gap-t" role="list" key=${axis}>${runs(want, axis).map((r, n) => html`<${Fold} key=${r.key} open=${n === 0 && r.n < 8} title=${r.label} sub=${plural(r.n, 'thing')} end=${html`<${Sum} s=${r} />`}><${Schedule}>${r.items.map((i) => html`<${Thing} key=${i.id} i=${i} />`)}<//><//>`)}</div>
      ${work.hire + house.hire > 0 && html`<p class="t-s t-2 gap-t">${money(Math.round(work.hire + house.hire))} of it is hire: spent, and nothing to keep.</p>`}<//>
    ${p.waits.length > 0 && html`<${Section} title="Not yet" side=${plural(p.waits.length, 'thing')} note="Each waits for a job nobody has started, so none is in the sums above."><${Schedule}>${p.waits.map((i) => html`<${Thing} key=${i.id} i=${i} />`)}<//><//>`}
    ${p.here.length > 0 && html`<${Section} title="Already here" side=${plural(p.here.length, 'thing')}><${Schedule}>${p.here.map((i) => html`<${Thing} key=${i.id} i=${i} />`)}<//><//>`}
    <div class="flow buying-take"><${Button} small onClick=${() => print()}>Print<//></div>`;
}

export default function Buying({ route }) {
  const id = route.rest[0]; const q = route.query; if (id) return html`<${Item} id=${id} />`;
  const tab = TABS.some((t) => t.id === q.tab) ? q.tab : 'list';
  return html`<${HousePage} title="Buying" lede=${(d) => { const p = parts(d.shopping_list); const n = p.work.length; return workedOut(d) && n ? `${plural(n, 'thing')} for the work ahead` : null; }}>${(d) => (!workedOut(d) ? html`<${NotWorkedOut} what="A shopping list is worked out" data=${d} />` : html`<div class="buying-tabs"><${Segmented} label="What to look at" options=${TABS} value=${tab} onChange=${(v) => setQuery({ tab: v === 'list' ? null : v })} /></div>
    ${tab === 'piles' ? html`<${Piles} d=${d} />` : tab === 'prices' ? html`<${Prices} d=${d} />` : d.shopping_list.length ? html`<${List} d=${d} q=${q} />` : html`<p class="empty">No job needs anything bought.</p>`}`)}<//>`;
}
