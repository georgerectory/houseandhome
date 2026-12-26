// pot.js - what is still to find, how sure it is, and where the next
// money goes. Trying another amount changes nothing but this screen.
import { html, useState } from '../../vendor/ui.js';
import { Section, Schedule, Row, Figures, Figure, Range, Note } from '../../ui/kit.js';
import { link } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { isTrusted } from '../../engine/format.js';
import { Price, money, plural, howSure } from '../../home/plans/which-house.js';
import { Few } from '../../home/plans/parts.js';
import { fillsFirst, otherwise, shareOut, standing } from './sums.js';

const part = (v, of) => (of ? Math.min(1, v / of) : 0); const round = (v) => money(Math.round(v));
/** Saved already, and what this adds, on the length of what it costs. */
const Fund = ({ r }) => html`<span class="money-fund" role="img" aria-label=${`${money(r.before, true)} put aside, ${money(r.amount, true)} more, of ${round(r.targetCost)}`} style=${{ '--was': part(r.before, r.targetCost), '--now': part(r.before + r.amount, r.targetCost) }}><i></i><b></b></span>`;

export function Pot({ d }) {
  const s = standing(d); const monthly = Number(d.pot?.monthly_contribution ?? 0); const sure = isTrusted(d.pot?.contribution_confidence); const [amount, set] = useState(monthly || 100);
  const split = shareOut(d, amount); const first = fillsFirst(d, amount); const loose = Math.round((1 - part(s.sure, s.left)) * 100); const other = otherwise(d);
  if (!s.cost) return html`<p class="empty">Nothing has a price yet, so there is nothing to save for.</p>`;
  return html`<${Figures} across=${3}><${Figure} label="Still to find" value=${round(s.left)} note=${s.sure === s.left ? plural(s.n, 'thing') : `roughly, ${plural(s.n, 'thing')}`} /><${Figure} label="Put aside" value=${round(s.aside)} note=${s.paid ? `${s.paid} paid for` : null} /><${Figure} label="Confirmed" value=${round(s.sure)} note="of what is to find" /><//>
    <div class="cols cols--main money-body"><div><${Section} title=${`Where the next ${money(amount)} goes`} note="Most to the top of the list, never more than a thing costs, and something to everything on it. It follows the order of the work, not the price.">
      ${monthly > 0 && !sure && html`<${Note} title=${`${money(monthly)} a month is ${howSure(d.pot.contribution_confidence)}`}>No real money is shared out until that is confirmed.<//>`}
      <div class="money-try"><span>Try another amount</span><${Range} value=${amount} min=${50} max=${Math.max(2000, monthly * 2)} step=${50} label="Amount to share out" unit=" pounds" onChange=${set} /><b>${money(amount)}</b></div>
      <${Few} label="Where it goes" list=${split} show=${8} row=${(r) => html`<${Row} key=${r.id} title=${r.title} href=${link('projects', r.id)} sub=${html`<${Fund} r=${r} />${r.fundedAfter ? `Paid for${r.balanceAfter - r.targetCost >= 0.01 ? `, with ${say.pounds(r.balanceAfter - r.targetCost, true)} over` : ''}` : `${say.pounds(r.balanceAfter, true)} of ${r.sure ? '' : 'about '}${round(r.targetCost)}`}`} end=${html`<span class="row__fig">+${say.pounds(r.amount, true)}</span>`} />`} /><//></div>
    <div>${first.list.length > 0 && html`<${Section} title="Full first" note=${first.dated ? `At ${money(amount)} a month.` : `The order at ${money(amount)} a month. No dates, because ${loose > 98 ? 'nearly all' : `${loose}%`} of the money is for prices nobody has confirmed.`}>
        <${Few} label="In the order they fill" list=${first.list} show=${6} row=${(r) => html`<${Row} key=${r.id} lead=${html`<span class="money-nth">${first.list.indexOf(r) + 1}</span>`} title=${r.title} href=${link('projects', r.id)} end=${html`<span class="money-end"><${Price} value=${r.targetCost} sure=${r.sure} />${first.dated && html`<small>${plural(r.months, 'month')}</small>`}</span>`} />`} /><//>`}
      <${Section} title="How sure the prices are"><div class="money-sure" role="img" aria-label=${s.how.map((h) => `${h.name} ${round(h.value)}`).join(', ')}>${s.how.map((h) => html`<i key=${h.key} class=${`money-sure__${h.key}`} style=${{ '--w': h.value }}></i>`)}</div>
        <${Schedule}>${s.how.map((h) => html`<${Row} key=${h.key} lead=${html`<i class=${`money-key money-sure__${h.key}`}></i>`} title=${h.name} end=${html`<span class="row__fig">${round(h.value)}</span>`} />`)}<//><//>
      ${other.length > 0 && html`<${Section} title="Not from the pot"><${Schedule}>${other.map((o) => html`<${Row} key=${o.key} title=${o.name} sub=${o.titles.length > 3 ? plural(o.n, 'job') : o.titles.join(', ')} end=${html`<${Price} value=${o.value} sure=${o.sure} />`} />`)}<//><//>`}</div></div>`;
}
