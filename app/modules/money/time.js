// time.js - when the money for each part of the work would exist, as a
// model of the planned figures. It says how much of it is a guess, gives
// years and not months while that is so, and promises nothing.
import { html } from '../../vendor/ui.js';
import { Section, Figures, Figure, Switch, Note, Button } from '../../ui/kit.js';
import { AsTable } from '../../ui/charts.js';
import { setQuery } from '../../shell/router.js';
import { MONTHS } from '../../shell/words.js';
import { today } from '../../data/store.js';
import { usePlans, loadPlans } from '../../data/plans.js';
import { addMonths } from '../../engine/cash-over-time.js';
import { NotWorkedOut, money, workedOut } from '../../home/plans/which-house.js';
import { WHOLE_HOUSE } from '../../home/plans/plan.js';
import { allIn } from '../../home/plans/room.js';
import { forThisHouse, leftOut, missing, moneyPlan, neverFits, spans, spareAt } from '../../home/plans/costs.js';

const named = (ym) => `${MONTHS[+ym.slice(5, 7) - 1].slice(0, 3)} ${ym.slice(0, 4)}`; const NEVER = 'Not in 20 years';
function Line({ plan, run, sure }) {
  const list = spans(plan, run); const end = list[0]?.end ?? 1; const years = []; for (let m = 0; m <= end; m += 1) { const ym = addMonths(plan.start, m); if (ym.endsWith('-01')) years.push([m, ym.slice(0, 4)]); } const every = Math.ceil(years.length / 6);
  return html`<div class="money-time"><div class="money-time__years" aria-hidden="true">${years.map(([m, y], i) => (i % every || m / end > 0.92 ? null : html`<span key=${y} style=${{ '--at': m / end }}>${y}</span>`))}</div>
    ${list.map((g) => html`<div class="money-time__row" key=${g.id}><span class="money-time__name">${g.id.startsWith('room:') ? html`<a href=${allIn(g.label)}>${g.label}</a>` : g.label}<small>${g.unconfirmed ? 'about ' : ''}${money(Math.round(g.cost))}</small></span><span class="money-time__when">${g.month ? (sure ? named(g.month) : g.month.slice(0, 4)) : NEVER}</span><span class="money-time__track" aria-hidden="true">${g.to != null && html`<i style=${{ '--a': g.from / end, '--b': Math.max(g.to, g.from) / end }}></i>`}</span></div>`)}</div>`;
}
export function TimeTab({ d, q }) {
  const { data: road, error } = usePlans('road');
  if (!workedOut(d)) return html`<${NotWorkedOut} what="The money over time is worked out" data=${d} />`;
  if (error) return html`<${Note} kind="alarm" title="Could not read the money figures" act=${html`<${Button} onClick=${() => loadPlans('road', { again: true })}>Try again<//>`}>${error}<//>`; if (!road) return html`<div class="wait" role="status">Reading the figures</div>`;
  if (!forThisHouse(road, d)) return html`<p class="empty">The money figures written down are for another house, so none is shown here.</p>`;
  const plan = moneyPlan(road, d, today());
  if (!plan.ready) return html`<${Section} title="When the money would be there"><p class="t-2">This needs ${missing(plan).join(', and ')}. Tell Claude and it is worked out from then on.</p><//>`;
  const bonus = q.bonus === 'on' && !!plan.withBonus; const run = bonus ? plan.withBonus : plan.plain; const total = plan.items.reduce((n, i) => n + i.cost, 0); const loose = plan.items.reduce((n, i) => n + i.unconfirmedCost, 0); const { now: spare, next } = spareAt(plan); const out = leftOut(d.cost_rollup, plan);
  const never = neverFits(spans(plan, run)); const both = [spans(plan, plan.plain), plan.withBonus && spans(plan, plan.withBonus)]; const show = (x) => (x?.month ? (loose ? x.month.slice(0, 4) : named(x.month)) : NEVER);
  return html`<${Figures} across=${3}><${Figure} label="To start with" value=${money(plan.startCash)} note=${`in ${named(plan.start)}`} /><${Figure} label="Spare" value=${money(Math.round(spare))} note=${next ? `a month, ${money(Math.round(next.amount))} from ${named(next.from)}` : 'a month'} /><${Figure} label="The work" value=${money(Math.round(total))} note=${loose ? `${money(Math.round(loose))} not confirmed` : 'all confirmed'} /><//>
    <${Section} title="When the money would be there" note=${`A model, not a forecast: one thing at a time, in this order, each paid for once the money is there.${loose ? ' Years and not months, because the prices are not confirmed.' : ''}`}>
      ${plan.withBonus && html`<div class="money-switch"><span>With a ${money(plan.bonus)} bonus each April<small>Never certain</small></span><${Switch} on=${bonus} label="Count a bonus each April" onChange=${(v) => setQuery({ bonus: v ? 'on' : null })} /></div>`}
      <${Line} plan=${plan} run=${run} sure=${!loose} />${never && html`<p class="gap-t">${never}</p>`}${out > 0 && html`<p class="t-2 gap-t">Not in this: about ${money(Math.round(out))} of <a href=${allIn(WHOLE_HOUSE)}>work to the whole house</a>.</p>`}<${AsTable} head=${['', 'Cost', 'Planned money only', ...(plan.withBonus ? ['With the bonus'] : [])]} rows=${both[0].map((g, i) => [g.label, money(Math.round(g.cost)), show(g), ...(both[1] ? [show(both[1][i])] : [])])} /><//>`;
}
