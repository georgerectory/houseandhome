// Money. The pot, what the next deposit does, and what is due.
//
// No isolated calculators: the split shown here, the projection below it
// and the dashboard's table all come from the same allocate() call on
// the same rows, so two pages can never disagree about the same money.
import { requireAuth } from '../core/auth.js';
import { mountShell, showProperty, render, confidenceBanner } from '../core/shell.js';
import { load, loadRoadAhead } from '../core/store.js';
import { fundable, totalOutstanding, confidenceSummary, houseFunds } from '../../../app/engine/selectors.js';
import { emptyState } from '../core/page.js';
import { money, preciseMoney, provenance, titleCase, escape } from '../core/format.js';
import { allocate, projectFunding } from '../../../app/engine/allocate.js';
import { purchaseHtml, cashHtml, realisticPlan, isOfferHouse, notForThisHouse } from './forest/sections.js';
import { offerHtml } from './forest/offer.js';
import { routesHtml } from './forest/routes.js';

/** What each carried group turns into once someone has been through it.
 *  Mirrors GROUPS in tools/carry-lib.mjs, which is what validates a blob
 *  on the way in. */
const CARRIED_MEANS = {
  shopping_list: 'Purchases on the shopping list.',
  one_time_costs: 'One-off setup costs.',
  ongoing_bills: 'Bills that count toward running costs.',
  subscriptions: 'Subscriptions, with a review date.',
  expenses: 'Recorded spending against items.',
  gift_cards: 'Held against a purchase, or dismissed.',
  savings: 'Informs the pot. Never sets it.',
  investments_history: 'Reference only.',
  debts: 'Informs affordability. Never sets it.',
};

const user = await requireAuth();
if (!user) throw new Error('redirecting to login');

mountShell('money.html', { user });

const d = await load();
showProperty(d.property, d.properties);
const queue = fundable(d);
const monthly = d.pot?.monthly_contribution ?? 0;
const opts = { decay: d.allocation_settings?.decay, floorShare: d.allocation_settings?.floor_share };
const split = allocate(queue, monthly, opts);
const projection = projectFunding(queue, monthly, opts);
const outstanding = totalOutstanding(d);
// How much of that total rests on a figure nobody has checked. The
// pattern comes from shopping_totals, which is the best-designed money
// total in the system: report the number AND the share of it that is
// still a guess, on the same line, so a projection cannot be read as a
// budget.
const queueRows = fundable(d);
const byId = new Map((d.items ?? []).map((i) => [i.id, i]));
const TRUSTED_COST = new Set(['confirmed', 'actual']);
const unconfirmedShare = queueRows.reduce((sum, q) => {
  const src = byId.get(q.id);
  if (TRUSTED_COST.has(src?.cost_confidence)) return sum;
  return sum + Math.max(0, (q.targetCost ?? 0) - q.allocatedBalance);
}, 0);
const costTrusted = unconfirmedShare === 0;
const potProv = provenance(d.pot?.contribution_confidence);

const soonest = projection.filter((p) => p.monthsToFund).sort((a, b) => a.monthsToFund - b.monthsToFund);

// The carried-over archive. Grouped for display and NEVER summed into
// anything above: these are figures from an earlier system, captured
// during a search that has since moved on, and not one of them has been
// checked. They are a prompt sheet for a review conversation.
const funds = houseFunds(d);
const carried = d.carried_finance ?? [];
const carriedGroups = [...carried.reduce((m, r) => {
  const g = r.source_group ?? 'other';
  if (!m.has(g)) m.set(g, []);
  m.get(g).push(r);
  return m;
}, new Map())].sort((a, b) => b[1].length - a[1].length);

const road = await loadRoadAhead().catch(() => null);
const offerHouse = isOfferHouse(road?.variables ?? [], d.property, d.propertyIsDefault ?? true);
const housePart = d.property ? `<section class="section" id="purchase">
    <h2>${escape(d.property.name)}: the purchase</h2>
    ${offerHouse ? purchaseHtml(road?.variables ?? [], road?.decisions ?? []) : notForThisHouse(d.property)}
  </section>
  <section class="section" id="offer">
    <h2>The offer</h2>
    ${offerHouse ? offerHtml(road?.variables ?? [], d.cost_rollup ?? []) : notForThisHouse(d.property)}
  </section>
  ${routesHtml(road?.variables ?? []) ? `<section class="section" id="routes">
    <h2>Routes to the next home</h2>
    ${routesHtml(road?.variables ?? [])}
  </section>` : ''}
  <section class="section" id="cash-over-time">
    <h2>When the work could be paid for</h2>
    ${cashHtml(realisticPlan(road?.variables, d.cost_rollup, d.rooms))}
  </section>` : '';

render('[data-page-root]', `
  ${confidenceBanner(confidenceSummary(d))}
  ${housePart}

  ${!potProv.trusted ? `<div class="notice notice--warn" role="status">
    <span class="notice__title">The contribution figure is not confirmed</span>
    The pot is set to ${escape(money(monthly))} a month, but that figure is
    ${escape(potProv.label.toLowerCase())}. The database refuses to run a real
    allocation against an unconfirmed contribution, so everything below is a
    projection, not a plan.
  </div>` : ''}

  ${funds.accounts.length ? `<section class="section">
    <div class="section__head"><h2>What is actually held</h2>
      <span class="num">${escape(money(funds.netPosition))}</span></div>
    <p class="lede">Confirmed balances only, netted. A liability is stored as a positive
      amount owed and subtracted here, so a total can never be wrong because someone
      forgot which way round a debt goes.${funds.undrawnFacilities > 0
        ? ` With overdrafts and credit limits drawn down in full you could lay hands on
            ${escape(money(funds.availableToDraw))} — but ${escape(money(funds.undrawnFacilities))}
            of that is borrowing, not money, and a lender will not count it toward a deposit.`
        : ''}${funds.unconfirmed.length
        ? ` ${funds.unconfirmed.length} account${funds.unconfirmed.length === 1 ? '' : 's'}
            below ${funds.unconfirmed.length === 1 ? 'is' : 'are'} not confirmed and
            ${funds.unconfirmed.length === 1 ? 'counts' : 'count'} toward nothing.` : ''}</p>
    <div class="table-wrap"><table class="table">
      <thead><tr><th>Account</th><th>Kind</th><th class="num">Balance</th>
        <th class="num">For the house</th><th>As of</th><th>Record</th></tr></thead>
      <tbody>${[...funds.accounts].sort((a, b) =>
        Number(a.is_liability) - Number(b.is_liability)
        || Number(b.balance ?? 0) - Number(a.balance ?? 0)).map((a) => {
        const p = provenance(a.confidence);
        const bal = Number(a.balance ?? 0);
        return `<tr>
          <td>${escape(a.name)}${a.facility_limit
            ? `<br><span class="prov">${escape(money(Number(a.facility_limit) - bal))} of
               ${escape(money(a.facility_limit))} still available</span>` : ''}</td>
          <td>${escape(titleCase(a.kind))}</td>
          <td class="num ${p.valueCls}">${a.is_liability ? '&minus;' : ''}${escape(money(bal))}</td>
          <td class="num">${a.earmark_pct ? escape(money(bal * a.earmark_pct / 100)) : '—'}</td>
          <td>${escape(a.as_of ?? '—')}</td>
          <td><span class="${p.cls}">${escape(p.label)}</span></td>
        </tr>`;
      }).join('')}</tbody>
    </table></div>
  </section>` : ''}

  <section class="verdict">
    <span class="verdict__label">Outstanding across the whole list</span>
    <span class="verdict__value verdict__value--num value--provisional">${escape(money(outstanding))}</span>
    <p class="verdict__note">
      ${unconfirmedShare > 0
        ? `${escape(money(unconfirmedShare))} of that rests on a figure nobody has checked.`
        : 'Every figure behind this has been confirmed.'}
      ${monthly > 0
        ? (costTrusted
          ? `At ${escape(money(monthly))} a month that clears in about
             ${Math.ceil(outstanding / monthly)} months, assuming the list stops
             changing — which it will not.`
          // The rule this page used to break, stated in CLAUDE.md:
          // never assert "this will take N months" from an unconfirmed
          // figure. A month count computed from drafted estimates reads
          // as a plan and is arithmetic on a guess.
          : `A timeline is not worth printing from drafted estimates — the answer
             would move by years on one confirmed quote. Confirm the costs and this
             becomes a date.`)
        : 'Set a monthly contribution to see a timeline.'}</p>
  </section>

  <section class="section">
    <div class="section__head"><h2>Where the next deposit goes</h2></div>
    <p class="lede">Share follows priority rank, not cost. A geometric curve puts
    most of the money at the top of the list, and an equal floor share keeps every
    item moving — the bottom of the list gets very little, but never nothing.</p>
    ${split.length ? `<div class="table-wrap"><table class="table">
      <thead><tr><th>#</th><th>Item</th><th class="num">Share</th><th class="num">%</th><th class="num">Saved after</th><th class="num">Target</th></tr></thead>
      <tbody>${split.map((r) => `<tr>
        <td class="num">${r.rank}</td>
        <td>${escape(r.title)}</td>
        <td class="num">${escape(preciseMoney(r.amount))}</td>
        <td class="num">${(r.weight * 100).toFixed(2)}</td>
        <td class="num">${escape(preciseMoney(r.balanceAfter))}</td>
        <td class="num value--provisional">${escape(money(r.targetCost))}</td>
      </tr>`).join('')}</tbody>
    </table></div>` : emptyState('Nothing costed to fund yet.')}
  </section>

  <section class="section">
    <div class="section__head"><h2>What completes first</h2></div>
    <p class="lede">Cheap items near the top of the list clear early even though
    their share is small, because their target is small. That is the fast-win
    behaviour falling out of the curve rather than being a special rule.</p>
    ${soonest.length ? `<div class="table-wrap"><table class="table">
      <thead><tr><th>Item</th><th class="num">Target</th><th class="num">Months</th></tr></thead>
      <tbody>${soonest.slice(0, 15).map((p) => `<tr>
        <td>${escape(p.title)}</td>
        <td class="num value--provisional">${escape(money(p.targetCost))}</td>
        <td class="num">${p.monthsToFund}</td>
      </tr>`).join('')}</tbody>
    </table></div>` : emptyState('No projection available.')}
  </section>

  ${carried.length ? `<section class="section">
    <div class="section__head"><h2>Carried over, not yet reviewed</h2>
      <span class="band__count num">${carried.length}</span></div>
    <p class="lede">Figures brought across from the earlier system. They were captured
      during a property search that has since moved on, so items have been bought,
      prices have changed and circumstances have shifted. <strong>None of them is
      counted in anything above</strong> — not the outstanding total, not the
      allocation, not the projection. They are here so nothing is forgotten, not so
      anything is assumed.</p>
    <div class="table-wrap"><table class="table">
      <thead><tr><th>Group</th><th class="num">Lines</th><th>What it becomes once reviewed</th></tr></thead>
      <tbody>${carriedGroups.map(([g, rows]) => `<tr>
        <td>${escape(titleCase(g))}</td>
        <td class="num">${rows.length}</td>
        <td>${escape(CARRIED_MEANS[g] ?? 'Reviewed, then kept or dismissed.')}</td>
      </tr>`).join('')}</tbody>
    </table></div>
    <p class="lede">Reviewing a line is a conversation, not a form: say what is still
      real and at what amount, and it moves to a table that does count.</p>
  </section>` : ''}

  <section class="section">
    <div class="section__head"><h2>Bills</h2></div>
    ${d.bills?.length ? `<div class="table-wrap"><table class="table">
      <thead><tr><th>Bill</th><th>Category</th><th>Cadence</th><th class="num">Amount</th><th>Status</th></tr></thead>
      <tbody>${d.bills.map((b) => {
        const p = provenance(b.confidence);
        return `<tr>
          <td>${escape(b.name)}</td>
          <td>${escape(titleCase(b.category))}</td>
          <td>${escape(titleCase(b.cadence))}</td>
          <td class="num ${p.valueCls}">${b.amount == null ? 'Not set' : escape(money(b.amount))}</td>
          <td><span class="${p.cls}">${escape(p.label)}</span></td>
        </tr>`;
      }).join('')}</tbody>
    </table></div>` : emptyState('No bills recorded.')}
  </section>
`);
