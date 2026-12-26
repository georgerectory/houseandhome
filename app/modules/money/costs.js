// costs.js - what the open work comes to, three ways that each cover it
// once, and the tags that overlap, kept apart so nobody adds them up.
import { html } from '../../vendor/ui.js';
import { Section, Segmented, Figures, Figure } from '../../ui/kit.js';
import { AsTable } from '../../ui/charts.js';
import { setQuery } from '../../shell/router.js';
import { NotWorkedOut, Fold, money, plural, workedOut } from '../../home/plans/which-house.js';
import { allBy, allIn } from '../../home/plans/room.js';
import { TAGS, WAYS, rollup, whole } from '../../home/plans/costs.js';

const round = (v) => money(Math.round(v));
/** From the least to the most, with the likely figure marked. The solid
 *  part of the likely figure is what somebody has confirmed. */
function Costs({ list, to }) {
  const top = Math.max(...list.map((r) => r.high), 1);
  return html`<div class="money-costs" role="list">${list.map((r) => html`<div class="money-cost" role="listitem" key=${r.key}><span class="money-cost__name">${to?.(r) ? html`<a href=${to(r)}>${r.label}</a>` : r.label}<small>${plural(r.n, 'thing')}${r.unpriced ? `, ${r.unpriced} not priced` : ''}</small></span><span class="money-cost__fig">${r.unsure > 0 && html`<span class="t-2">about </span>`}${round(r.base)}</span>
    <span class="money-cost__bar" aria-hidden="true" style=${{ '--lo': r.low / top, '--mid': r.base / top, '--hi': r.high / top, '--sure': (r.base - r.unsure) / top }}><i></i><u></u><b></b></span></div>`)}</div>
    <${AsTable} head=${['', 'Least', 'Likely', 'Most', 'Confirmed']} rows=${list.map((r) => [r.label, round(r.low), round(r.base), round(r.high), round(r.base - r.unsure)])} />`;
}
export function CostsTab({ d, q }) {
  if (!workedOut(d)) return html`<${NotWorkedOut} what="Costs are added up" data=${d} />`; if (!d.cost_rollup.length) return html`<p class="empty">No open work has a price yet.</p>`;
  const way = WAYS.some((w) => w.id === q.by) ? q.by : 'room'; const list = rollup(d.cost_rollup, way, d.rooms); const all = whole(list); const tags = TAGS.map(([k, label]) => ({ k, label, list: rollup(d.cost_rollup, k, d.rooms) })).filter((t) => t.list.length);
  return html`<${Figures} across=${3}><${Figure} label="Likely" value=${round(all.base)} note="all the open work" /><${Figure} label="At the least" value=${round(all.low)} note=${`${round(all.high)} at the most`} /><${Figure} label="Confirmed" value=${round(all.base - all.unsure)} note="of the likely figure" /><//>
    <${Section} title="Where it goes"><${Segmented} label="Add it up by" options=${WAYS} value=${way} onChange=${(v) => setQuery({ by: v === 'room' ? null : v })} /><${Costs} list=${list} to=${(r) => (way === 'room' ? allIn(r.label) : way === 'trade' && r.key !== 'unassigned' ? allBy(r.key) : null)} /><p class="t-s t-2 gap-t money-legend"><i class="money-legend__range"></i>Least to most<i class="money-legend__mid"></i>Likely<i class="money-legend__sure"></i>Confirmed</p><//>
    ${tags.length > 0 && html`<${Section} title="Marked out" note="These overlap, and some are alternatives, so they do not add up to anything."><div class="sched" role="list">${tags.map((t) => html`<${Fold} key=${t.k} title=${t.label} sub=${plural(t.list.length, 'line')}><${Costs} list=${t.list} /><//>`)}</div><//>`}`;
}
