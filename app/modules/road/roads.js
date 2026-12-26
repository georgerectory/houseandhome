// roads.js - the ways to a forever home, each run month by month: what
// it could buy, when, and how low the cash goes on the way.
import { html } from '../../vendor/ui.js';
import { Section, Schedule, Row } from '../../ui/kit.js';
import { AsTable, TimeChart } from '../../ui/charts.js';
import { fromKey } from '../../kernel/time.js';
import { Fold } from '../../home/plans/which-house.js';
import { DEPENDS, dryFrom, k, lanes, month, plural, routesOf, spread } from './help.js';
import { Rests } from './parts.js';

const PHASE = { family: 'Family stay', rent: 'Renting', house: 'A house kept', forever: 'Forever home' };

function Budgets({ w, runs }) {
  const target = w.ctx.P['targets.endgame_today_target'] ?? null; const all = runs.map(({ road, head }) => ({ road, v: head.forever_today, s: spread(w, road.code) })); const top = Math.ceil((Math.max(target ?? 0, ...all.flatMap((a) => [a.v ?? 0, a.s?.hi ?? 0])) * 1.04) / 50000) * 50000; const at = (v) => v / top;
  return html`<${Section} title="Forever home, in today's money"><div class="road-bars" style=${{ '--target': target ? at(target) : 0 }}>${target !== null && html`<p class="road-bars__target"><span>Target ${k(target)}</span></p>`}${all.map(({ road, v, s }) => html`<div class="road-bar" key=${road.code}><span class="road-bar__track"><i style=${{ '--v': at(v ?? 0) }}></i><span class="road-bar__name">${road.name}</span>${s && html`<u style=${{ '--a': at(s.lo), '--b': at(s.hi) }}></u>`}</span><b class="road-bar__fig">${v === null ? 'Never' : k(v)}</b></div>`)}</div>
    <p class="road-keys"><span class="road-key"><b class="road-key__bar" aria-hidden="true"></b>${w.asked ? 'With your what-if' : 'As things stand'}</span><span class="road-key"><b class="road-key__range" aria-hidden="true"></b>${all.find((a) => a.s) ? `Worst to best of ${all.find((a) => a.s).s.all.length} cases` : ''}</span></p>
    <${AsTable} head=${['Road', 'Now', ...(all[0]?.s?.all.map((h) => h.name) ?? [])]} rows=${all.map(({ road, v, s }) => [road.name, k(v), ...(s?.all.map((h) => k(h.value)) ?? [])])} /><${Rests} on=${DEPENDS.forever_budget} labels=${w.labels} /><//>`;
}

function Timeline({ w }) {
  const c = lanes(w); if (!c) return null;
  return html`<${Section} title="When"><div class="road-time" role="list">${c.lanes.map((l) => html`<div class="road-time__lane" role="listitem" key=${l.code}><span class="road-time__name">${l.name}<small>${l.head.forever_when ? `forever home ${month(l.head.forever_when)}` : 'forever home not reached'}</small></span><span class="sr">${l.phases.map((p) => `${p.label} from ${month(p.from)}`).join(', ')}</span>
      <div class="road-time__track" aria-hidden="true">${l.phases.map((p) => html`<i key=${`${p.kind}${p.a}`} data-kind=${p.kind} style=${{ '--a': p.a, '--b': p.b }}>${p.b - p.a > 0.2 ? p.label : ''}</i>`)}</div></div>`)}
      <div class="road-time__years" aria-hidden="true">${c.years.filter((y) => y.x < 0.92).map((y) => html`<small key=${y.y} style=${{ '--x': y.x }}>${y.y}</small>`)}</div></div>
    <p class="road-keys">${Object.entries(PHASE).map(([kind, label]) => html`<span class="road-key" key=${kind}><b class="road-key__phase" data-kind=${kind} aria-hidden="true"></b>${label}</span>`)}</p><//>`;
}

const pounds = (v) => (v === null || v === undefined ? null : k(v)); const bit = (v) => (v < 1000 ? `\u00a3${Math.round(v)}` : k(v));
function Step({ e }) {
  const sale = e.sale != null; const bits = [e.deposit != null && `deposit ${k(e.deposit)}`, sale ? e.loan_repaid != null && `loan repaid ${k(e.loan_repaid)}` : e.loan != null && `loan ${k(e.loan)}`, e.stamp > 0 && `stamp duty ${bit(e.stamp)}`, (sale ? e.sale_costs : e.fees) > 0 && `${sale ? 'selling costs' : 'fees'} ${bit(sale ? e.sale_costs : e.fees)}`, e.monthly != null && `\u00a3${Math.round(e.monthly).toLocaleString('en-GB')} a month`, e.profit != null && `profit ${k(e.profit)}`].filter(Boolean);
  return html`<li><span class="road-ladder__when">${month(e.date)}</span><div><b>${e.step}</b>${pounds(sale ? e.sale : e.price) && html`<span class="road-ladder__price">${pounds(sale ? e.sale : e.price)}</span>`}<small>${bits.join(', ')}</small>${(e.flags ?? []).map((f) => html`<small class="t-warn" key=${f}>${f.charAt(0).toUpperCase()}${f.slice(1)}</small>`)}</div><span class="t-end"><b data-over=${e.cash_after < 0 ? 'true' : null}>${k(e.cash_after)}</b><small>cash after</small></span></li>`;
}
function OneRoad({ w, run: { road, result, head } }) {
  const keep = w.ctx.P['cash.works_buffer']; const points = result.trace.map(([m, cash]) => [fromKey(`${m}-01`), cash / 1000]); const low = Math.min(0, ...points.map((p) => p[1])); const words = [road.rank_label, road.family].filter(Boolean).join('. ');
  return html`<${Fold} title=${road.name} sub=${words} end=${html`${k(head.forever_today)}<br /><small>${month(head.forever_when)}</small>`}>
    <div class="road-sums"><div class="road-sum"><span>Forever home when it is bought</span><b>${k(head.forever_price)}</b></div>${head.profits.map((p, i) => html`<div class="road-sum" key=${i}><span>House ${i + 1} makes</span><b>${k(p)}</b></div>`)}<div class="road-sum"><span>Cash at its lowest<small>${month(head.min_cash_when)}</small></span><b data-over=${head.min_cash < 0 ? 'true' : null}>${k(head.min_cash)}</b></div>${head.works_left > 0 && html`<div class="road-sum"><span>Work still to do at the end</span><b>${k(head.works_left)}</b></div>`}</div>
    ${head.min_cash < 0 && html`<p class="road-warn">The cash is gone by ${month(dryFrom(result.trace))}, so this road does not work as it is set.</p>`}${head.flags.map((f) => html`<p class="road-warn" key=${f}>${f.charAt(0).toUpperCase()}${f.slice(1)}.</p>`)}
    <h3 class="gap-t">Cash, in thousands of pounds</h3><${TimeChart} series=${[{ name: 'Cash', points }]} unit="k" floor=${low < 0 ? -Math.ceil(-low / 10) * 10 : 0} line=${{ value: low < 0 ? 0 : keep / 1000, label: low < 0 ? 'Nothing left' : `Always kept, ${k(keep)}` }} height=${170} label=${`${road.name}, cash in thousands of pounds`} />
    <h3 class="gap-t">Step by step</h3><ol class="road-ladder">${result.ledger.map((e, i) => html`<${Step} e=${e} key=${i} />`)}</ol><//>`;
}

/** The nearer question: how to live until the next home. */
function Routes({ w }) {
  const r = routesOf(w.data.variables); if (!r) return null; if (r.missing.length) return html`<${Section} title="Until the next home"><p class="t-2">Not worked out: ${plural(r.missing.length, 'figure')} it needs ${r.missing.length === 1 ? 'is' : 'are'} not written down.</p><//>`;
  return html`<${Section} title="Until the next home" note="The first month the sums meet each price, for each way of living until then."><div class="road-routes" style=${{ '--n': r.names.length }}><div class="road-routes__row road-routes__row--head"><span>Next home at</span>${r.names.map((n) => html`<span key=${n}>${n}</span>`)}</div>${r.targets.map((t) => html`<div class="road-routes__row" key=${t.target}><b>${k(t.target)}</b>${t.each.map((e) => html`<span key=${e.name}>${e.reached ? month(e.reached) : `Not in ${plural(Math.round(r.horizon / 12), 'year')}`}${e.beats && html`<small>as soon as renting if bought for \u00a3${Math.floor(e.beats).toLocaleString('en-GB')} or less</small>`}</span>`)}</div>`)}
      ${r.worth.length > 0 && html`<div class="road-routes__row"><b>Money left by ${month(r.at)}</b>${r.worth.map((x) => html`<span key=${x.name}>${k(x.value)}</span>`)}</div>`}</div><//>`;
}

export function Roads({ w }) {
  const runs = w.runs(); if (!runs.length) return html`<p class="empty">${w.data.roads.length ? 'The roads are here, but the figures they run on are not all written down.' : 'No roads have been set out yet.'}</p>`;
  const most = runs.filter((r) => r.head.forever_today !== null).sort((a, b) => b.head.forever_today - a.head.forever_today)[0]; const target = w.ctx.P['targets.endgame_today_target'] ?? null; const dry = runs.filter((r) => r.head.min_cash < 0); const best = runs.filter((r) => r.head.min_cash >= 0 && !r.head.flags.length && r.head.forever_today !== null).sort((a, b) => b.head.forever_today - a.head.forever_today)[0];
  return html`${most && html`<p class="road-say">${best ? html`<b>${best.road.name}</b> reaches ${k(best.head.forever_today)} by ${month(best.head.forever_when)} without the cash running out.` : 'Every road runs short of cash somewhere as things are set.'} ${best && best !== most ? html`<b>${most.road.name}</b> reaches ${k(most.head.forever_today)}, but ${most.head.min_cash < 0 ? `its cash is gone by ${month(dryFrom(most.result.trace))}` : `is flagged: ${most.head.flags[0]}`}.` : ''} ${target !== null && most.head.forever_today < target ? `None reaches the ${k(target)} target.` : ''}</p>`}
    <div class="cols cols--2"><div><${Budgets} w=${w} runs=${runs} /><${Routes} w=${w} /></div><div><${Timeline} w=${w} /><${Section} title="Each road" side=${dry.length > 0 && `${plural(dry.length, 'road')} ${dry.length === 1 ? 'runs' : 'run'} short`}><div class="road-folds" role="list">${runs.map((r) => html`<${OneRoad} key=${r.road.code} w=${w} run=${r} />`)}</div><//></div></div>`;
}
