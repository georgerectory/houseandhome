// auctions.js - the sales ahead: our lots and the step each is on, when
// each auction house publishes and sells, and what lots really went for.
import { html, useState } from '../../vendor/ui.js';
import { Section, Schedule, Row, Button, Icon } from '../../ui/kit.js';
import { AsTable } from '../../ui/charts.js';
import { agenda, sales, resultRows, playbookByKind } from '../../engine/road-ahead/page/auctions.js';
import { Fold } from '../../home/plans/which-house.js';
import { chased, day, k, parted, plural, runIn, saleLanes, scaleFor } from './help.js';
import { DateMark, RunIn, Scale, to } from './parts.js';

const ENDED = { unsold: 'Unsold', withdrawn: 'Withdrawn', sold_prior: 'Sold before the sale', postponed: 'Postponed', watched: 'Not known' };
const FEW = 6; const WHAT = { catalogue: 'Catalogue out', bidding_opens: 'Bidding opens', auction: 'Auction' };
/** The lot with the most still to do, whose steps cover the others'. */
const behindest = (lots) => [...lots].sort((a, b) => ((a.next?.sort_order ?? 1e9) - (b.next?.sort_order ?? 1e9)) || b.done - a.done)[0];
const inDays = (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);

function Ours({ w, q, today }) {
  const list = sales(w.data.pipeline, today); const steps = (l) => w.data.pipeline.filter((p) => p.code === l.code).length; const live = new Set(chased(w, today).map((s) => s.code));
  if (!list.length) return html`<${Section} title="Our lots"><p class="t-2">No lot is being followed to a sale.</p><//>`;
  return list.map((s) => html`<${Section} key=${`${s.on}${s.house}`} title=${`${s.house}, ${day(s.on, today)}`} side=${inDays(s.days)}><${RunIn} run=${runIn(w.data.pipeline, behindest(s.lots).code, today)} today=${today} />
    <${Schedule}>${s.lots.map((l) => html`<${Row} key=${l.code} href=${to(q, l.code, { tab: 'steps' })} off=${!live.has(l.code)} title=${l.name} sub=${`${live.has(l.code) ? '' : 'Only watching. '}${!l.next ? 'Every step done' : l.next.due_on === s.on ? 'Nothing before the sale' : `${l.next.due_on < today ? 'Was due' : 'By'} ${day(l.next.due_on, today)}: ${l.next.label}`}`} end=${html`<span class="t-end">${l.lot && html`<b class="nowrap">Lot ${l.lot}</b><br />`}${steps(l) > 1 && html`<small class="nowrap">${l.overdue ? `${plural(l.overdue, 'step')} late` : `${l.done} of ${steps(l)} done`}</small>`}</span>`} />`)}<//><//>`);
}

function Ahead({ w, today }) {
  const c = saleLanes(w.data, today); if (!c) return html`<${Section} title="The sales ahead"><p class="t-2">No sale has a date yet.</p><//>`;
  return html`<${Section} title="The sales ahead" note="A catalogue comes out, then there are a few weeks to look before the sale."><div class="road-sales" aria-hidden="true"><div class="road-sales__months">${c.months.map((m) => html`<span key=${m.label + m.x} style=${{ '--x': m.x }}>${m.label}</span>`)}</div>
      ${c.lanes.map((l) => html`<div class="road-sales__lane" key=${l.code}><span class="road-sales__name">${l.name}</span><div class="road-sales__track">${l.spans.map((s) => html`<i key=${s.a} style=${{ '--a': s.a, '--b': s.b }}></i>`)}${l.marks.map((m) => html`<b key=${m.on + m.kind} data-kind=${m.kind} style=${{ '--x': m.x }}></b>`)}${l.marks.filter((m) => m.kind === 'auction').map((m) => html`<small key=${m.on} data-end=${m.x > 0.85 ? 'true' : null} style=${{ '--x': m.x }}>${day(m.on, today).replace(/^\w+ /, (d) => (/\d/.test(d) ? d : ''))}</small>`)}</div></div>`)}</div>
    <p class="road-keys"><span class="road-key"><b class="road-pip" data-kind="catalogue" aria-hidden="true"></b>Catalogue</span><span class="road-key"><b class="road-pip" data-kind="auction" aria-hidden="true"></b>Sale</span></p>
    <${AsTable} head=${['Auction house', 'What', 'When']} rows=${c.lanes.flatMap((l) => l.marks.map((m) => [l.name, `${WHAT[m.kind] ?? m.kind}${m.status === 'moved' ? ', moved' : m.status === 'cancelled' ? ', cancelled' : ''}`, day(m.on, today)]))} /><//>`;
}

function Dates({ w, q, today }) {
  const [all, setAll] = useState(false); const items = agenda(w.data, today).map((i) => ({ ...i, ...parted(i) })); if (!items.length) return null; const shown = all ? items : items.slice(0, FEW);
  return html`<${Section} title="Every date" side=${plural(items.length, 'date')}><${Schedule}>${shown.map((i, n) => html`${n === 0 || shown[n - 1].on.slice(0, 7) !== i.on.slice(0, 7) ? html`<h3 class="road-month" key=${i.on.slice(0, 7)}>${new Date(`${i.on}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: i.on.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' })}</h3>` : ''}<${Row} key=${`${i.on}${i.what}`} lead=${html`<${DateMark} on=${i.on} />`} title=${i.title} sub=${[i.sub, i.checked ? `Checked ${day(i.checked, today)}` : null].filter(Boolean).join('. ')} href=${i.lots.length === 1 ? to(q, i.lots[0].code, { tab: 'steps' }) : null} />`)}<//>
    ${items.length > FEW && html`<p class="gap-t"><${Button} small onClick=${() => setAll(!all)}>${all ? 'Show fewer' : `Show all ${items.length}`}<//></p>`}<//>`;
}

function Went({ w, q, today }) {
  const rows = resultRows(w.data.results); if (!rows.length) return null; const scale = scaleFor(rows.map((r) => ({ guide: { at: r.guide }, likely: r.sold, limit: null }))); const who = Object.fromEntries(w.data.houses.map((h) => [h.code, h.name])); const pc = (r) => Math.round((r.ratio - 1) * 100);
  return html`<${Section} title="What lots went for"><div class="road-went" role="list">${rows.map((r) => html`<div class="road-went__row" role="listitem" key=${`${r.house_code}${r.sold_on}${r.lot}`}><span class="road-went__name"><b>${r.listing_code ? html`<a href=${to(q, r.listing_code)}>${r.property_type}</a>` : r.property_type}</b><small>${[who[r.house_code] ?? r.house_code, r.lot && `lot ${r.lot}`, day(r.sold_on, today)].filter(Boolean).join(', ')}</small></span><span class="t-end"><b>${r.sold ? k(r.sold) : ENDED[r.outcome] ?? 'Not known'}</b><small>${r.ratio ? `${Math.abs(pc(r))}% ${pc(r) >= 0 ? 'over' : 'under'} the guide` : `guide ${k(r.guide)}`}</small></span>
      ${scale && r.guide && html`<span class="road-line" aria-hidden="true">${r.sold && html`<i class="road-line__room" style=${{ '--a': scale.at(Math.min(r.guide, r.sold)), '--b': scale.at(Math.max(r.guide, r.sold)) }}></i><b class="road-mark road-mark--likely" style=${{ '--x': scale.at(r.sold) }}></b>`}<b class="road-mark road-mark--guide" style=${{ '--x': scale.at(r.guide) }}></b></span>`}${r.lesson && html`<p>${r.lesson}</p>`}</div>`)}${scale && html`<${Scale} scale=${scale} />`}</div>
    <p class="road-keys"><span class="road-key"><b class="road-mark road-mark--guide" aria-hidden="true"></b>Guide</span><span class="road-key"><b class="road-mark road-mark--likely" aria-hidden="true"></b>Sold for</span></p><//>`;
}

export function Auctions({ w, q, today }) {
  const book = playbookByKind(w.data.playbook);
  return html`<div class="cols cols--2"><div><${Ours} w=${w} q=${q} today=${today} /><${Dates} w=${w} q=${q} today=${today} /></div>
    <div><${Ahead} w=${w} today=${today} /><${Went} w=${w} q=${q} today=${today} />
      ${w.data.houses.length > 0 && html`<${Section} title="Auction houses we follow"><${Schedule}>${w.data.houses.map((h) => html`<${Row} key=${h.code} title=${h.link ? html`<a class="row__open" href=${h.link} target="_blank" rel="noopener noreferrer">${h.name}<span class="sr"> (opens another site)</span></a>` : h.name} sub=${[h.why, h.covers && `Covers: ${h.covers.charAt(0).toLowerCase()}${h.covers.slice(1)}`, h.format, h.cadence].filter(Boolean).join('. ')} end=${h.link && html`<${Icon} name="out" />`} />`)}<//><//>`}
      ${book.length > 0 && html`<${Section} title="How we do it"><div role="list" class="road-folds">${book.map((g) => html`<${Fold} key=${g.kind} title=${g.label} sub=${plural(g.lines.length, 'line')}><ul class="road-points">${g.lines.map((l) => html`<li key=${l.code}>${l.body}</li>`)}</ul><//>`)}</div><//>`}</div></div>`;
}
