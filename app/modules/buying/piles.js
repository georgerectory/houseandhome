// piles.js - what is being gathered over months. A pile is a count and a
// description to hold a find up against: what to take, what to leave.
import { html } from '../../vendor/ui.js';
import { Section, Meter } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { Price, money, plural } from '../../home/plans/which-house.js';
import { pile } from './buy.js';

const each = (unit) => ({ 'm²': 'a square metre', kg: 'a kilo', m: 'a metre' })[unit] ?? 'each';
function Pile({ s }) {
  const p = pile(s); const unit = s.unit ?? ''; const facts = [
    ['Need by', s.needed_by ? `${say.date(s.needed_by)}${p.rate ? `, so ${p.rate.toLocaleString('en-GB')} ${unit} a month` : ''}` : null], ['Look in', s.collect_from], ['Keep it', s.storage_note], ['Count from', s.quantity_basis ? `${s.quantity_basis}${p.spare ? `, with ${p.spare}% spare` : ''}` : null],
    ['To finish', p.used != null || p.fresh != null ? html`${p.used != null && html`<${Price} value=${Math.round(p.used)} sure=${p.priced && p.sure} /> reclaimed`}${p.used != null && p.fresh != null ? ', ' : ''}${p.fresh != null && html`<${Price} value=${Math.round(p.fresh)} sure=${p.priced && p.sure} /> new`}` : null],
    ['Price', !p.done && s.unit_price_reclaimed != null ? `${p.priced ? '' : 'About '}${money(Number(s.unit_price_reclaimed))} ${each(unit)}${s.unit_price_new != null ? `, ${money(Number(s.unit_price_new))} new` : ''}` : null], ['Spent', s.budget_cap != null || Number(s.spent_so_far) > 0 ? `${money(Number(s.spent_so_far ?? 0))}${s.budget_cap != null ? ` of ${money(Number(s.budget_cap))}` : ''}${s.over_budget ? ', over the limit set' : ''}` : null]].filter(([, v]) => v);
  return html`<${Section} title=${s.name} side=${p.done ? 'Enough' : p.held ? plural(s.haul_count ?? 0, 'haul') : 'None yet'}>
    <p class="buying-pile__big">${p.done ? html`${p.held.toLocaleString('en-GB')} <small>${unit} here, ${p.goal.toLocaleString('en-GB')} wanted</small>` : html`${p.left.toLocaleString('en-GB')} <small>${unit} to go, ${p.held.toLocaleString('en-GB')} of ${p.sure ? '' : 'about '}${p.goal.toLocaleString('en-GB')} here</small>`}</p>
    <${Meter} value=${p.part} tint=${p.done ? 'ok' : null} label=${`${Math.round(Math.min(1, p.part) * 100)}% gathered`} />
    ${!p.done && html`<dl class="buying-take-leave"><div><dt>Take</dt><dd>${s.spec ?? 'Nobody has said what to look for'}</dd></div>${s.reject_if && html`<div><dt>Leave</dt><dd>${s.reject_if}</dd></div>`}</dl>
    <dl class="buying-facts">${facts.map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`}<//>`;
}
export function Piles({ d }) {
  const open = d.stock_plan.filter((s) => s.status !== 'dropped' && s.status !== 'retired').sort((a, b) => Number(pile(a).done) - Number(pile(b).done) || String(a.needed_by ?? '9').localeCompare(String(b.needed_by ?? '9')));
  if (!open.length) return html`<p class="empty">Nothing is being gathered for this house.</p>`;
  return html`<div class="buying-piles">${open.map((s) => html`<${Pile} key=${s.id} s=${s} />`)}</div>`;
}
