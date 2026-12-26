// side.js - two or three houses held side by side. Each measure is said
// once across the page with the houses under it, so it fits a phone.
// Money, fit and what is known are three answers and stay three.
import { html } from '../../vendor/ui.js';
import { setQuery } from '../../shell/router.js';
import { bestFit, coverage, fits, k, gap, limitOf, plural, priceOf, scaleFor, runIn, day, short, stops, verdict, ruleWords, DEPENDS } from './help.js';
import { figuresFor, homeOf } from './links.js';
import { PriceLine, Scale, Key, Sketch, Rests, to } from './parts.js';

const MOST = 3; const none = html`<span class="t-2">Not known</span>`;
const text = (v, unit = '') => (v === null || v === undefined || v === '' ? none : `${v}${unit}`);
const pounds = (v) => (v === null || v === undefined ? none : k(v));
const some = (l, n = 2) => (l.length ? html`<p>${l.slice(0, n).join('. ')}${l.length > n ? `, and ${l.length - n} more` : ''}</p>` : null);

export function SideBySide({ w, list, q, today }) {
  const wanted = (q.with ?? '').split(',').filter((c) => list.some((x) => x.row.code === c)); const held = wanted.length ? wanted.slice(-MOST) : list.slice(0, MOST).map((x) => x.row.code); const xs = held.map((c) => list.find((x) => x.row.code === c)); const ps = xs.map(priceOf); const scale = scaleFor(ps); const near = w.data.comparables;
  const flip = (c) => { const on = held.includes(c); if (on && held.length <= 2) return; setQuery({ with: (on ? held.filter((h) => h !== c) : [...held.slice(0, MOST - 1), c]).join(',') }); };
  const Line = ({ name, of }) => html`<div class="road-side__line" role="row"><div class="road-side__name" role="rowheader">${name}</div>${xs.map((x, i) => html`<div class="road-side__cell" role="cell" key=${x.row.code}>${of(x, ps[i])}</div>`)}</div>`;
  const Head = ({ children }) => html`<div class="road-side__group" role="row"><h3 role="rowheader">${children}</h3></div>`;
  return html`${list.length > 2 && html`<div class="chips road-side__pick" role="group" aria-label="Which houses, up to three">${list.map((x) => html`<button type="button" class=${`chip ${held.includes(x.row.code) ? 'chip--on' : ''}`} key=${x.row.code} aria-pressed=${held.includes(x.row.code) ? 'true' : 'false'} onClick=${() => flip(x.row.code)}>${short(x.row.name)}</button>`)}</div>`}
    <div class="road-side" role="table" aria-label="Houses side by side" style=${{ '--n': xs.length }}>
      <div class="road-side__line road-side__line--top" role="row"><span class="sr" role="columnheader">Measure</span>${xs.map((x) => html`<div class="road-side__cell" role="columnheader" key=${x.row.code}><${Sketch} row=${x.row} /><a href=${to(q, x.row.code)}>${short(x.row.name)}</a></div>`)}</div>
      <${Head}>Money<//>
      <${Line} name="Guide or asking" of=${(x, p) => pounds(p.guide?.at)} /><${Line} name="Likely to go for" of=${(x, p) => pounds(p.likely)} />
      <${Line} name="Limit" of=${(x, p) => (p.limit === null ? none : html`${k(p.limit)}${p.yours && html`<small>yours</small>`}`)} />
      <${Line} name="Room" of=${(x, p) => (p.room === null ? none : html`<b data-over=${p.room < 0 ? 'true' : null}>${gap(p.room)}${p.room < 0 && ' over'}</b>`)} />
      <${Line} name="Work, with help" of=${(x) => pounds(x.now?.works_base)} /><${Line} name="Worth when finished" of=${(x) => (x.L ? `${k(x.L.fin_lo)} to ${k(x.L.fin_hi)}` : none)} />
      <${Line} name="Profit if sold" of=${(x) => pounds(x.now?.profit_base)} /><${Line} name="Cash left after buying" of=${(x) => (x.now ? html`<b data-over=${x.now.cash_left < 0 ? 'true' : null}>${x.now.cash_left < 0 ? `${gap(x.now.cash_left)} short` : k(x.now.cash_left)}</b>` : none)} />
      <${Line} name="The money says" of=${(x) => (x.now ? verdict(x) : none)} />
      <${Head}>Fit<//>
      <${Line} name="From home" of=${(x) => text(x.row.minutes_from_home, ' min')} /><${Line} name="Bedrooms" of=${(x) => text(x.row.beds)} /><${Line} name="Size" of=${(x) => text(x.row.floor_area_m2, ' m\u00b2')} /><${Line} name="Plot" of=${(x) => (x.row.plot_acres ? `${x.row.plot_acres} acres` : none)} />
      <${Line} name="Rules" of=${(x) => { const bad = x.rules.filter((c) => c.pass === false); return bad.length ? bad.map((c) => `${c.severity === 'block' ? 'Breaks' : 'Misses'} ${c.code}: ${ruleWords(c)}`).join('. ') : x.rules.some((c) => c.pass) ? 'None broken' : none; }} />
      <${Line} name="Road it suits best" of=${(x) => { const b = bestFit(x); return b ? html`<a href=${to(q, null, homeOf('road', b.road).more)}>${w.data.roads.find((r) => r.code === b.road)?.name ?? b.road}</a><small>you gave it ${b.yours} of 3</small>` : html`<span class="t-2">Not scored</span>`; }} />
      <${Head}>What is known<//>
      <${Line} name="Known" of=${(x) => { const c = coverage(x.row, near); return `${c.known} of ${c.of}`; }} /><${Line} name="Not known" of=${(x) => some(coverage(x.row, near).not.map((n) => n.charAt(0).toUpperCase() + n.slice(1)), 4) ?? 'Nothing missing'} />
      <${Line} name="For it" of=${(x) => some(x.row.positives ?? []) ?? html`<span class="t-2">Nothing noted</span>`} /><${Line} name="Against it" of=${(x) => some([...(x.row.negatives ?? []), ...(x.row.red_flags ?? [])]) ?? html`<span class="t-2">Nothing noted</span>`} />
      <${Line} name="Next step" of=${(x) => { const r = runIn(w.data.pipeline, x.row.code, today); return r?.next ? html`${day(r.next.due_on, today)}<small>${r.next.label.split(':')[0]}</small>` : html`<span class="t-2">No date</span>`; }} />
    </div>
    ${scale && html`<h3 class="gap-t">On one line</h3><div class="road-lines">${xs.map((x, i) => html`<div class="road-lines__one" key=${x.row.code}><span>${short(x.row.name)}</span><${PriceLine} p=${ps[i]} scale=${scale} /></div>`)}<${Scale} scale=${scale} /></div><${Key} />`}<${Rests} on=${DEPENDS.verdict} labels=${w.labels} own=${xs.map((x) => x.row)} href=${to(q, null, figuresFor('house'))} />`;
}
