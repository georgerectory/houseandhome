// cash.js - a road's cash, month by month. Every road is drawn on the one
// scale it is given, so a deeper dip on the page is a deeper dip in the
// money: a chart that finds its own scale makes every road look alike.
import { html, useState } from '../../vendor/ui.js';
import { ticks } from '../../engine/road-ahead/charts/scale.js';
import { monthIndex, parseYm } from '../../engine/road-ahead/money.js';
import { cashOf, k, month } from './help.js';
import { useWide } from './parts.js';

/** The two months that matter, never one mistaken for the other. */
export function CashSaid({ run }) {
  const c = cashOf(run);
  return html`<p class="road-cash__say">${c.below ? html`<b data-over="true">Below zero from ${month(c.below)}.</b>` : 'Never below zero.'} Lowest ${k(c.low)} in ${month(c.when)}.</p>`;
}

/** `range` is { lo, hi } for every road shown; `keep` the cash the works
 *  never dig below. `tall` writes the scale and the years beside it. */
export function CashLine({ run, range, keep, tall }) {
  const [ref, w] = useWide(); const [at, setAt] = useState(null); const { trace } = run.result; const c = cashOf(run); const height = tall ? 170 : 64; const pad = tall ? { l: 44, r: 8, t: 14, b: 22 } : { l: 0, r: 6, t: 6, b: 6 };
  const months = trace.map(([m]) => monthIndex(parseYm(m))); const [first, last] = [months[0], months.at(-1)]; const X = (i) => pad.l + ((i - first) / (last - first || 1)) * Math.max(1, w - pad.l - pad.r); const Y = (v) => pad.t + (1 - (v - range.lo) / (range.hi - range.lo || 1)) * (height - pad.t - pad.b);
  const d = trace.map(([, v], i) => `${i ? 'L' : 'M'}${X(months[i]).toFixed(1)} ${Y(v).toFixed(1)}`).join(''); const lowAt = Math.max(0, trace.findIndex(([m]) => m === c.when)); const years = []; const y0 = +trace[0][0].slice(0, 4) + 1; const y1 = +trace.at(-1)[0].slice(0, 4); const every = Math.max(1, Math.ceil((y1 - y0 + 1) / Math.max(2, (w - pad.l) / 56))); for (let y = y0; y <= y1; y += every) years.push(y);
  const move = (e) => { const box = ref.current.getBoundingClientRect(); const want = first + ((e.clientX - box.left - pad.l) / Math.max(1, w - pad.l - pad.r)) * (last - first); setAt(months.reduce((b, m, i) => (Math.abs(m - want) < Math.abs(months[b] - want) ? i : b), 0)); };
  return html`<div class=${`chart s1 road-cash__line ${tall ? '' : 'road-cash__line--small'}`} ref=${ref}>${w > 0 && html`<svg viewBox=${`0 0 ${w} ${height}`} height=${height} role="img" aria-label=${`${run.road.name}, cash month by month. ${c.below ? `Below zero from ${month(c.below)}` : 'Never below zero'}. Lowest ${k(c.low)} in ${month(c.when)}.`} onPointerMove=${move} onPointerDown=${move} onPointerLeave=${() => setAt(null)}>
      ${tall && ticks(range.lo, range.hi, 3).map((v) => html`<line key=${v} class="grid" x1=${pad.l} x2=${w - pad.r} y1=${Y(v)} y2=${Y(v)} /><text x=${pad.l - 6} y=${Y(v) + 4} text-anchor="end">${k(v)}</text>`)}${tall && years.map((y) => html`<text key=${y} x=${X(monthIndex([y, 1]))} y=${height - 5} text-anchor="middle">${y}</text>`)}
      <line class="base" x1=${pad.l} x2=${w - pad.r} y1=${Y(0)} y2=${Y(0)} />${Number.isFinite(keep) && html`<line class="cursor dash" x1=${pad.l} x2=${w - pad.r} y1=${Y(keep)} y2=${Y(keep)} />`}
      <path class="mark" d=${d} /><circle class="road-cash__low" data-over=${c.low < 0 ? 'true' : null} cx=${X(months[lowAt])} cy=${Y(c.low)} r="4.5" />
      ${at !== null && html`<line class="cursor" x1=${X(months[at])} x2=${X(months[at])} y1=${pad.t} y2=${height - pad.b} />`}</svg>`}
    ${at !== null && html`<div class="chart__tip" style=${{ left: `${Math.min(w - 70, Math.max(70, X(months[at])))}px` }}>${month(trace[at][0])} <b>${k(trace[at][1])}</b></div>`}</div>`;
}

export const CashKey = ({ keep }) => html`<p class="road-keys"><span class="road-key"><b class="road-key__zero" aria-hidden="true"></b>Zero</span>${Number.isFinite(keep) && html`<span class="road-key"><b class="road-key__keep" aria-hidden="true"></b>${k(keep)} the works never dig below</span>`}<span class="road-key"><b class="road-key__low" aria-hidden="true"></b>Lowest month</span></p>`;
