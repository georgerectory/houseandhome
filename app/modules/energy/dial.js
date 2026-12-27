// dial.js - the meter's face: a slide rule bent round. Equal steps are
// equal multiples, so a router and a kettle can share one scale.
import { html } from '../../vendor/ui.js';
import { say } from '../../shell/words.js';

const LO = 50; const HI = 10000; const R = 124; const CX = 160; const CY = 158;
export const place = (w) => Math.log(Math.min(HI, Math.max(LO, w)) / LO) / Math.log(HI / LO);
const at = (p, r) => { const a = Math.PI * (1 - p); return [CX + Math.cos(a) * r, CY - Math.sin(a) * r]; };
const arc = (a, b, r) => { const [x1, y1] = at(place(a), r); const [x2, y2] = at(place(b), r); return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; };
const TICKS = [50, 60, 70, 80, 90, 100, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1500, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000];
const NAMED = { 50: '50', 100: '100', 200: '200', 500: '500 W', 1000: '1 kW', 2000: '2', 5000: '5', 10000: '10' };

export function Dial({ watts, base, low, high, cost }) {
  return html`<svg class="energy__dial" viewBox="0 0 320 176" role="img" aria-label=${`${say.watts(watts)} now${cost ? `, ${cost}` : ''}. ${base === null ? '' : `Always on ${say.watts(base)}. `}The last hour ran from ${say.watts(low)} to ${say.watts(high)}.`}>
    <path class="energy__rim" d=${arc(LO, HI, R)} />
    ${TICKS.map((w) => { const p = place(w); const [x1, y1] = at(p, R); const [x2, y2] = at(p, R + (NAMED[w] ? 9 : 5)); const [tx, ty] = at(p, R + 20); return html`<line class="energy__tick" x1=${x1} y1=${y1} x2=${x2} y2=${y2} />${NAMED[w] && html`<text x=${tx} y=${ty + 4} text-anchor="middle">${NAMED[w]}</text>`}`; })}
    <path class="energy__hour" d=${arc(low, Math.max(high, low * 1.02), R - 9)} />${base !== null && html`<path class="energy__base" d=${arc(LO, base, R - 9)} />`}
    <g class="energy__hand" style=${{ '--turn': `${place(watts) * 180}deg` }}><path d=${`M${CX - R + 1} ${CY}l28 -5v10z`} /></g>
    <text class="energy__now" x=${CX} y=${CY - 28} text-anchor="middle">${say.watts(watts)}</text><text class="energy__cost" x=${CX} y=${CY - 4} text-anchor="middle">${cost ?? 'now'}</text>
  </svg>`;
}
