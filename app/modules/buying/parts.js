// parts.js - a thing to buy as a line, and new against second-hand drawn
// on one scale.
import { html } from '../../vendor/ui.js';
import { Row } from '../../ui/kit.js';
import { link } from '../../shell/router.js';
import { funding } from '../../engine/shopping.js';
import { Price, money } from '../../home/plans/which-house.js';
import { HOW } from '../../home/plans/plan.js';
import { spread } from './buy.js';

/** From the lowest figure to the highest, in words. */
export const between = (r) => (r ? `${money(Math.round(r.low))} to ${money(Math.round(r.high))}` : null);

/** The money set aside for it, or what is still to find. `wide` adds how
 *  far the price might go either way. */
export function Thing({ i, sub, cost, wide }) {
  const f = funding(i); const bits = sub ?? [i.demanded_by?.length ? `For: ${i.demanded_by.join(', ')}` : null, i.acquisition && i.acquisition !== 'new' ? HOW[i.acquisition] : null].filter(Boolean).join(' \u00b7 ');
  return html`<${Row} title=${i.title} sub=${bits || null} href=${link('buying', i.id)} end=${i.is_covered ? null : html`<span class="buying-cost"><${Price} value=${cost ?? i.cost_expected} confidence=${i.cost_confidence} />${f.funded ? html`<small>Money set aside</small>` : f.saved > 0 ? html`<small>${money(f.shortfall)} to find</small>` : ''}${wide && spread([i]) && html`<small>${between(spread([i]))}</small>`}</span>`} />`;
}

const pct = (v, top) => (top ? v / top : 0);
function Line({ label, r, top, kind }) {
  return html`<div class="buying-range"><span class="buying-range__label">${label}</span><span class=${`buying-range__track buying-range__track--${kind}`} style=${{ '--lo': pct(r.low, top), '--hi': pct(r.high, top), '--mid': pct(r.typical, top) }} role="img" aria-label=${`${label}: usually ${money(Math.round(r.typical))}, from ${money(Math.round(r.low))} to ${money(Math.round(r.high))}`}><i></i><b></b></span><span class="buying-range__fig">${money(Math.round(r.typical))}</span></div>`;
}
/** Both ranges on one scale, and where the figure on the list falls. */
export function Ranges({ p }) {
  return html`<div class="buying-ranges" style=${p.target != null ? { '--at': pct(p.target, p.top) } : null}>${p.fresh && html`<${Line} label="New" r=${p.fresh} top=${p.top} kind="new" />`}${p.used && html`<${Line} label="Second-hand" r=${p.used} top=${p.top} kind="used" />`}${p.target != null && html`<span class="buying-ranges__at"><span>On the list, ${money(p.target)}</span></span>`}</div>`;
}
