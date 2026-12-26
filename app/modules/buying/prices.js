// prices.js - what things cost, new against second-hand, dearest
// difference first.
import { html } from '../../vendor/ui.js';
import { Figures, Figure } from '../../ui/kit.js';
import { now } from '../../data/now.js';
import { link } from '../../shell/router.js';
import { money, plural } from '../../home/plans/which-house.js';
import { prices, verdict } from './buy.js';
import { Ranges } from './parts.js';

export function Prices({ d }) {
  const open = d.shopping_list.filter((i) => i.demand_state !== 'closed' && !i.is_covered); const all = open.map((i) => ({ i, p: prices(i, d.price_references, d.mp_line_benchmark, now()) })); const known = all.filter((x) => x.p && (x.p.used || x.p.fresh)).sort((a, b) => (b.p.saving ?? -1) - (a.p.saving ?? -1)); const old = all.filter((x) => x.p && !x.p.used && !x.p.fresh);
  if (!known.length) return html`<p class="empty">Nobody has looked up a price yet. Every figure on the list is a guess.</p>`;
  const both = known.filter((x) => x.p.used && x.p.fresh); const add = (f) => money(Math.round(both.reduce((n, x) => n + f(x), 0)));
  return html`${both.length > 1 && html`<${Figures} across=${3}><${Figure} label="All new" value=${add((x) => x.p.fresh.typical)} note="the usual price" /><${Figure} label="Second-hand" value=${add((x) => x.p.used.typical)} note="the usual price" /><${Figure} label="On the list" value=${add((x) => x.p.target ?? 0)} note=${`the same ${both.length} things`} /><//>`}<div class="buying-prices">${known.map(({ i, p }) => { const v = verdict(i, p, money); return html`<section key=${i.id} class="buying-price" aria-label=${i.title}><h2><a href=${link('buying', i.id)}>${i.title}</a>${p.saving > 0 && html`<small>${money(Math.round(p.saving))} less second-hand</small>`}</h2><${Ranges} p=${p} />${v && html`<p class="t-s buying-warn">${v}</p>`}</section>`; })}</div>
    <p class="t-2 t-s gap-t">Bars run from the lowest price found to the highest; the mark is the usual one.${old.length ? ` ${plural(old.length, 'thing')} ${old.length === 1 ? 'was' : 'were'} last looked up over six months ago and ${old.length === 1 ? 'is' : 'are'} left out.` : ''} ${plural(all.length - known.length - old.length, 'thing')} nobody has looked up.</p>`;
}
