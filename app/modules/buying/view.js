// Buying: what the work needs bought, worked out from the jobs that need
// it and never typed. What can be bought now, what the money goes to
// next, the list by trip, what is looked for second-hand, what waits for
// a job, the stockpiles, and new against second-hand.
import { html, useEffect, useState } from '../../vendor/ui.js';
import { Section, Schedule, Segmented, Figures, Figure, Button, styles } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import * as prefs from '../../data/prefs.js';
import { First, HousePage, Fold, Price, money, plural, workedOut } from '../../home/plans/which-house.js';
import { haveKeys } from '../../home/plans/stage.js';
import { AXES, hunted, nextUp, parts, parked, ready, runs, spread, sum } from './buy.js';
import { Thing, between } from './parts.js';
import { Piles } from './piles.js';
import { Prices } from './prices.js';
import { Item } from './item.js';

await styles(import.meta.url);

const TABS = [{ id: 'list', label: 'List' }, { id: 'piles', label: 'Stockpiles' }, { id: 'prices', label: 'Prices' }];
const Sum = ({ s }) => html`<span class="buying-cost"><${Price} value=${s.total} sure=${s.sure} />${s.unpriced > 0 && html`<small>${s.unpriced} not priced</small>`}</span>`;

/** What is being looked for second-hand, beside what the list allows. */
function Hunted({ h }) {
  const about = (sure, v) => `${sure ? '' : 'about '}${money(Math.round(v))}`; const names = h.short.map((i) => i.title);
  return html`<${Section} title="Looked for second-hand" side=${html`<a href="#/market">The hunt</a>`}><${Figures} across=${3}><${Figure} label="On the list" value=${money(Math.round(h.listed))} note=${[h.listSure ? null : 'roughly', h.unpriced ? `${h.unpriced} not priced` : null].filter(Boolean).join(', ') || null} /><${Figure} label="Good price" value=${money(Math.round(h.good))} note=${h.sure ? 'from sold prices' : 'part of it a guess'} /><${Figure} label="Going rate" value=${money(Math.round(h.fair))} note=${h.sure ? 'from sold prices' : 'part of it a guess'} /><//>
    ${names.length > 0 && html`<p class="t-s buying-warn">${names.length === 1 ? `${names[0]} is` : `${names.length} are`} on the list for less than even a good second-hand price.</p>`}
    <div class="sched gap-t" role="list"><${Fold} title=${plural(h.lines.length, 'thing')} sub=${h.lines.slice(0, 3).map((x) => x.i.title).join(', ')}><${Schedule}>${h.lines.map((x) => html`<${Thing} key=${x.i.id} i=${x.i} sub=${`Second-hand ${about(x.sure, x.good)} to ${money(Math.round(x.fair))}`} />`)}<//><//></div><//>`;
}

/** Nothing to buy. A thing can be wanted before there is a house, so the
 *  line to say works on the first day. */
const Nothing = ({ d }) => html`<${First} data=${d} icon="buying" title="What to buy, and when" ask="We will need this for the house: [what it is, and about how much]. Put it on the buying list." says=${{
  considered: { title: (n) => `No buying list for ${n}`, body: 'It is worked out from the jobs of the house being worked on, and this is not that one.', ask: (n) => `Work up ${n}: list the jobs it needs, and what each would need bought.` },
}}>What each job needs, so that one trip gets it all and nothing is bought too soon. It fills up as jobs are written down.<//>`;

function List({ d, q }) {
  // On paper every trip is open: a closed one would print as a heading.
  const [paper, setPaper] = useState(false); useEffect(() => { if (!paper) return undefined; const done = () => setPaper(false); addEventListener('afterprint', done); const t = setTimeout(() => print(), 60); return () => { clearTimeout(t); removeEventListener('afterprint', done); }; }, [paper]);
  const keys = haveKeys(d); const p = parts(d.shopping_list); const want = [...p.work, ...p.house]; const now = ready(want); const work = sum(p.work); const house = sum(p.house); const later = sum(p.waits, parked); const next = nextUp(want); const h = hunted(want, d.mp_line_benchmark);
  const axis = AXES.some((a) => a.id === q.by) ? q.by : prefs.getOneOf('hh-buying-by', AXES.map((a) => a.id), 'room'); const pick = (v) => { prefs.set('hh-buying-by', v); setQuery({ by: v === 'room' ? null : v }); };
  return html`<${Figures} across=${3}>
      <${Figure} label="Work ahead" value=${money(Math.round(work.total))} note=${!p.work.length ? 'no job needs anything' : [work.sure ? null : 'roughly', work.left > 0 ? `${money(Math.round(work.left))} to find` : 'all put aside'].filter(Boolean).join(', ')} />
      <${Figure} label="For the house" value=${money(Math.round(house.total))} note=${house.sure ? plural(house.n, 'thing') : `roughly, ${plural(house.n, 'thing')}`} />
      <${Figure} label="Not yet" value=${money(Math.round(later.total))} note=${later.sure ? 'work not started' : 'roughly, work not started'} /><//>
    <${Section} title=${keys ? 'Buy now' : 'First to buy, once it is yours'} note=${now.length ? null : 'Nothing has all its money set aside yet.'}>${now.length > 0 && html`<${Schedule} label="Ready to buy, with the money set aside">${now.map((i) => html`<${Thing} key=${i.id} i=${i} />`)}<//>`}<//>
    ${next.length > 0 && html`<${Section} title="Next up" side="In order of priority"><${Schedule} label="Next to save for">${next.map((i) => html`<${Thing} key=${i.id} i=${i} sub=${i.room_name} wide />`)}<//><//>`}
    <${Section} title="By trip" side=${plural(want.length, 'thing')}>
      <div class="scroll-x"><${Segmented} label="Group by" options=${AXES} value=${axis} onChange=${pick} /></div>
      <div class="sched gap-t" role="list" key=${axis}>${runs(want, axis).map((r, n) => html`<${Fold} key=${`${r.key}${paper}`} open=${paper || (n === 0 && r.n < 8)} title=${r.label} sub=${[plural(r.n, 'thing'), between(spread(r.items))].filter(Boolean).join(', ')} end=${html`<${Sum} s=${r} />`}><${Schedule}>${r.items.map((i) => html`<${Thing} key=${i.id} i=${i} wide />`)}<//><//>`)}</div>
      ${work.hire + house.hire > 0 && html`<p class="t-s t-2 gap-t">${money(Math.round(work.hire + house.hire))} of it is hire: spent, and nothing to keep.</p>`}<//>
    ${h.lines.length > 0 && html`<${Hunted} h=${h} />`}
    ${p.waits.length > 0 && html`<${Section} title="Not yet" side=${plural(p.waits.length, 'thing')} note="Each waits for a job nobody has started, so none is in the sums above."><${Schedule}>${p.waits.map((i) => html`<${Thing} key=${i.id} i=${i} wide />`)}<//><//>`}
    ${p.here.length > 0 && html`<${Section} title="Already here" side=${plural(p.here.length, 'thing')}><${Schedule}>${p.here.map((i) => html`<${Thing} key=${i.id} i=${i} />`)}<//><//>`}
    <div class="flow buying-take"><${Button} small onClick=${() => setPaper(true)}>Print<//></div>`;
}

export default function Buying({ route }) {
  const id = route.rest[0]; const q = route.query; if (id) return html`<${Item} id=${id} />`;
  const tab = TABS.some((t) => t.id === q.tab) ? q.tab : 'list';
  return html`<${HousePage} title="Buying" lede=${(d) => { const p = parts(d.shopping_list); const n = p.work.length; return !workedOut(d) ? (d.shopping_list.length ? 'Wanted whichever house it is' : null) : n ? `${plural(n, 'thing')} for the work ahead` : null; }}>${(d) => (!d.shopping_list.length && !d.stock_plan.length ? html`<${Nothing} d=${d} />` : html`<div class="buying-tabs"><${Segmented} label="What to look at" options=${TABS} value=${tab} onChange=${(v) => setQuery({ tab: v === 'list' ? null : v })} /></div>
    ${tab === 'piles' ? html`<${Piles} d=${d} />` : tab === 'prices' ? html`<${Prices} d=${d} />` : d.shopping_list.length ? html`<${List} d=${d} q=${q} />` : html`<p class="empty">No job needs anything bought.</p>`}`)}<//>`;
}
