// line.js - the price line: a dimension line with its steps on it, and a
// pin where an asking price lands.
import { html } from '../../vendor/ui.js';
import { pounds, zones, along } from './help.js';

export function PriceLine({ kind, unit = null, small }) {
  const list = zones(kind); if (!list.length) return null; const at = along(unit, list); const on = unit === null ? null : list[Math.min(list.length - 1, Math.max(0, list.findIndex((z) => unit <= z.to) + (unit > list.at(-1).to ? list.length : 0)))];
  const said = `Price each: ${list.filter((z) => !z.open).map((z) => `${z.label.toLowerCase()} to ${pounds(z.to)}`).join(', ')}, then too much${list.at(-1).top ? `, and never over ${pounds(list.at(-1).top)}` : ''}.${unit === null ? '' : ` This one is ${pounds(unit)}: ${on.label.toLowerCase()}.`}`;
  return html`<div class=${`market-line${small ? ' market-line--small' : ''}`} role="img" aria-label=${said} style=${{ '--n': list.length, '--at': at ?? 0 }} data-pin=${at === null ? null : ''}>
    <div class="market-line__zones">${list.map((z) => html`<span key=${z.id} data-zone=${z.id} data-on=${on?.id === z.id ? '' : null}>${small ? '' : z.label}</span>`)}</div>
    ${at !== null && html`<i class="market-line__pin"></i>`}
    ${!small && html`<div class="market-line__figs">${list.filter((z) => !z.open).map((z, i) => html`<span key=${z.id} style=${{ '--x': (i + 1) / list.length }}>${pounds(z.to)}</span>`)}${list.at(-1).top && html`<span class="market-line__top">${pounds(list.at(-1).top)}</span>`}</div>`}</div>`;
}
