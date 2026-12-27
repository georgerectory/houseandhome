// have.js - what is actually there: accounts netted, what is not counted
// and why, the bills, and the old figures nobody has checked, which are
// never added to anything.
import { html } from '../../vendor/ui.js';
import { Section, Schedule, Row, Figures, Figure } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { lines } from '../../shell/lines.js';
import { houseFunds } from '../../engine/selectors.js';
import { isTrusted } from '../../engine/format.js';
import { Fold, money, plural, howSure } from '../../home/plans/which-house.js';
import { nice } from '../../home/plans/plan.js';
import { NoMoney } from './first.js';

const KIND = { savings: 'Savings', current_account: 'Current account', credit_card: 'Credit card', loan: 'Loan', overdraft: 'Overdraft', investment: 'Investment', pension: 'Pension', cash: 'Cash' };
const BECOMES = { shopping_list: ['Things to buy', 'Once checked, a line on the buying list'], one_time_costs: ['One-off costs', 'Once checked, a job with a price'], one_off_costs: ['One-off costs', 'Once checked, a job with a price'], ongoing_bills: ['Bills', 'Once checked, a bill'], subscriptions: ['Subscriptions', 'Once checked, a bill with a review date'], expenses: ['Spending', 'Once checked, spending against a job'], gift_cards: ['Gift cards', 'Held against something to buy, or dropped'], savings: ['Savings', 'Tells the pot something, never sets it'], investments_history: ['Investments', 'To look back on only'], debts: ['Debts', 'Once checked, an account'] };
const EVERY = { monthly: ' a month', weekly: ' a week', annual: ' a year', yearly: ' a year', quarterly: ' a quarter' };

/** Nothing confirmed and nothing in it is an account nobody has read, not
 *  an empty one. What a card has left is a debt to come, never a balance. */
const unread = (a) => a.balance == null || (!isTrusted(a.confidence) && Number(a.balance) === 0); const spare = (a) => Math.max(0, Number(a.facility_limit ?? 0) - (a.is_liability ? Number(a.balance ?? 0) : 0));
const inTurn = (a, b) => Number(!!a.is_liability) - Number(!!b.is_liability) || Number(b.balance ?? 0) - Number(a.balance ?? 0);
const Account = ({ a }) => html`<${Row} title=${a.name} sub=${[KIND[a.kind] ?? nice(a.kind), a.earmarked_for && a.earmark_pct ? `${a.earmark_pct}% for ${a.earmarked_for}` : null, a.as_of ? `on ${say.date(a.as_of)}` : 'no date'].filter(Boolean).join(' \u00b7 ')} end=${html`<span class="money-end">${unread(a) ? html`<span class="t-2">Not known</span>` : html`<span class="row__fig">${a.is_liability && Number(a.balance) > 0 ? '\u2212' : ''}${money(Number(a.balance))}</span>${!isTrusted(a.confidence) && html`<small>${howSure(a.confidence)}</small>`}`}${isTrusted(a.confidence) && spare(a) > 0 && html`<small>${`${money(spare(a))} left to borrow`}</small>`}</span>`} />`;
export function Have({ d }) {
  const f = houseFunds(d); const good = f.accounts.filter((a) => isTrusted(a.confidence)).sort(inTurn); const loose = [...f.unconfirmed].sort(inTurn); const old = d.carried_finance.filter((c) => (c.review_status ?? 'pending') === 'pending');
  const groups = [...old.reduce((m, c) => { const k = c.source_group ?? 'other'; if (!m.has(k)) m.set(k, []); m.get(k).push(c); return m; }, new Map())].sort((a, b) => b[1].length - a[1].length); const bills = lines.bills?.();
  if (!d.accounts.length && !old.length) return html`<${NoMoney} d=${d} />`;
  return html`${good.length ? html`<${Figures} across=${3}><${Figure} label="Ours" value=${money(Math.round(f.netPosition))} note="after what is owed" /><${Figure} label="For the work" value=${money(Math.round(f.earmarkedAssets))} note=${f.totalAssets ? `of ${money(Math.round(f.totalAssets))} saved` : null} /><${Figure} label="Owed" value=${money(Math.round(f.totalLiabilities))} note=${f.totalLiabilities ? 'taken off what is ours' : null} /><//>${f.undrawnFacilities > 0 && html`<p class="money-borrow"><b>${money(Math.round(f.undrawnFacilities))}</b> more could be borrowed. That is not money, and a lender will not count it towards a deposit.</p>`}` : html`<p class="empty">No balance is confirmed, so there is no total to give.</p>`}
    <div class="cols cols--2 money-body"><div>${good.length > 0 && html`<${Section} title="Counted" side="Confirmed"><${Schedule}>${good.map((a) => html`<${Account} key=${a.id} a=${a} />`)}<//><//>`}
      ${loose.length > 0 && html`<${Section} title="Not counted" side="Not confirmed"><${Schedule}>${loose.map((a) => html`<${Account} key=${a.id} a=${a} />`)}<//><//>`}
      <${Section} title="Bills"><${Schedule}><${Row} title="Every bill" sub=${bills?.text ?? null} href="#/bills" /><//><//></div>
    <div>${groups.length > 0 && html`<${Section} title="From the old system" side=${plural(old.length, 'line')} note="Never checked here, and counted in nothing. Go through one with Claude and it moves to where it belongs."><div class="sched" role="list">${groups.map(([k, list]) => html`<${Fold} key=${k} title=${BECOMES[k]?.[0] ?? nice(k)} sub=${plural(list.length, 'line')}><p class="t-s t-2">${BECOMES[k]?.[1] ?? 'Kept or dropped once checked'}</p><${Schedule}>${list.map((c) => html`<${Row} key=${c.id} title=${c.label} end=${html`<small>${c.amount == null ? 'No figure' : `was ${money(Number(c.amount))}${EVERY[c.cadence] ?? ''}`}</small>`} />`)}<//><//>`)}</div><//>`}</div></div>`;
}
