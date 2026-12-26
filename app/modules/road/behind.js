// behind.js - what every answer on this screen rests on: where we stand,
// what an offer could be, and what still needs settling. The record of
// decisions, words and figures is record.js.
import { html } from '../../vendor/ui.js';
import { Section, Schedule, Row, Button } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { offerInputs, offerPlan } from '../../engine/offer.js';
import { monthIndex } from '../../engine/road-ahead/money.js';
import { sitDownMessage, rebaseMessage } from '../../engine/road-ahead/page/message.js';
import { ledgerRows, unreflected, sinceAccepted, judgementText } from '../../engine/road-ahead/page/record.js';
import { showFigure, unitOf } from '../../engine/road-ahead/page/figures.js';
import { howSure } from '../../home/plans/which-house.js';
import { day, gap, k, keysMonth, month, moves, named, plural } from './help.js';
import { copyOut, to } from './parts.js';
import { Decisions, Words, Figures, Changes, Rules } from './record.js';

const pounds = (v) => (v === null || v === undefined ? 'Not known' : `${v < 0 ? '-' : ''}\u00a3${Math.abs(Math.round(v)).toLocaleString('en-GB')}`);
const End = ({ v, c, note }) => html`<span class="t-end"><span class="row__fig">${v}</span><br /><small>${note ?? howSure(c)}</small></span>`;

function Stand({ w, today }) {
  const { P } = w.base; const conf = (key) => w.labels[key]?.confidence; const own = Object.fromEntries(ledgerRows(w.data.ledger).map((l) => [l.measure, l])); const cash = own.cash; const keys = keysMonth(w.base.roads); const from = P['timeline.bridge_from']; const rent = keys && from ? Math.max(0, monthIndex(keys) - monthIndex(from)) : null; const most = P['rules.rent_max_months'];
  return html`<${Section} title="Where we stand"><${Schedule}>
    <${Row} title="Cash the sums start from" sub=${cash?.ledger_value != null ? `The accounts said ${pounds(cash.ledger_value)}${cash.ledger_as_of ? ` on ${day(cash.ledger_as_of, today)}` : ''}${cash.differs ? '. The sums have not caught up' : ''}` : 'No confirmed balance to hold it up against'} end=${html`<${End} v=${pounds(P['cash.start_cash'])} c=${conf('cash.start_cash')} />`} />
    <${Row} title="Take-home pay a month" sub=${`On a salary of ${pounds(P['income.gross_salary_now'])}`} end=${html`<${End} v=${pounds(P['income.net_pay_now'])} c=${conf('income.net_pay_now')} />`} />
    <${Row} title="Pay after that" sub=${`A rise from ${month(P['income.pay_rise_month'])}, then ${pounds(P['income.annual_rise_from_2028'])} each April from 2028`} end=${html`<${End} v=${`+${pounds(P['income.pay_rise_2027'])}`} c=${conf('income.pay_rise_2027')} />`} />
    <${Row} title="Mortgage in principle" sub=${`Worked out on a salary of ${pounds(P['mortgage.mip_salary'])}`} end=${html`<${End} v=${pounds(P['mortgage.mip_amount'])} c=${conf('mortgage.mip_amount')} />`} />
    <${Row} title="Living with family, then renting" sub=${`With family until ${month(P['timeline.family_until'])}`} end=${html`<${End} v=${rent === null ? 'Not known' : plural(rent, 'month')} note="of renting" />`} />
    <${Row} title="Keys to the first house" sub=${rent !== null && most != null ? (rent > most ? `More renting than the ${plural(most, 'month')} you allow` : `Inside the ${plural(most, 'month')} of renting you allow`) : null} end=${html`<${End} v=${month(keys)} note="as planned" />`} /><//><//>`;
}

function Offer({ w }) {
  const { ready, missing, inputs } = offerInputs(w.data.variables, []); const about = w.labels['offer.property_ref']?.value ?? null;
  if (!ready) return html`<${Section} title="The most an offer could be"><p class="t-2">${missing.length > 5 ? 'No house has offer figures set down yet.' : `Waiting on: ${missing.join('; ')}.`}</p><//>`;
  const p = offerPlan(inputs); if (p.tender == null) return html`<${Section} title="The most an offer could be"><p class="t-2">On these figures no price keeps the money for the first weeks whole.</p><//>`; const b = p.atTender; const [safe, , , top] = p.range;
  const Line = ({ name, v, note, sum }) => html`<div class="road-sum" data-sum=${sum ? 'true' : null}><span>${name}${note && html`<small>${note}</small>`}</span><b data-over=${v < 0 ? 'true' : null}>${pounds(v)}</b></div>`;
  return html`<${Section} title="The most an offer could be" note=${`Set down for ${about ?? 'the house under offer'}, buying it in ${month(p.completion)}.`}><p class="road-say">On these figures a bid of <b>${pounds(safe.tender)}</b> to <b>${pounds(top.tender)}</b> keeps the ${pounds(b.reserve)} for the first weeks whole.</p>${p.unconfirmed.length > 0 && html`<p class="road-rests">A model: ${plural(p.unconfirmed.length, 'figure')} behind it ${p.unconfirmed.length === 1 ? 'is' : 'are'} not confirmed.</p>`}
    ${p.guide && html`<p>${p.guide.reserveUsed[0] <= 0 ? `Bidding the guide, ${pounds(p.guide.price)}, takes none of that ${pounds(b.reserve)}.` : `Bidding the guide, ${pounds(p.guide.price)}, takes ${p.guide.reserveUsed[1] <= 0 ? 'up to ' : `${pounds(p.guide.reserveUsed[1])} to `}${pounds(p.guide.reserveUsed[0])} of that ${pounds(b.reserve)}.`}</p>`}
    <div class="road-sums"><${Line} name="Cash on the day" v=${p.cash} /><${Line} name="Deposit" v=${b.deposit} note=${`the price less a loan of ${pounds(b.loan)}`} /><${Line} name="Stamp duty" v=${b.sdlt} note="first-time buyer" />${inputs.fees.map((f) => html`<${Line} key=${f.key ?? f.label} name=${f.label} v=${f.amount} />`)}<${Line} name="Kept for the first weeks" v=${b.reserve} /><${Line} name=${`Left at ${pounds(p.tender)}`} v=${b.margin} sum /></div><//>
    <${Section} title="What would move it" note=${`The most to bid if it happened, and what a bid of ${pounds(p.tender)} would then be short.`}><div class="road-sums">${p.sensitivities.map((s) => html`<div class="road-sum" key=${s.id}><span>${s.label.replace(/\((\d{4}-\d{2})\)/, (_, m) => `(${month(m)})`)}<small>${s.note}</small></span><span class="t-end"><b>${s.tender == null ? 'No price' : pounds(s.tender)}</b><small>${s.shortfall > 0 ? `${pounds(s.shortfall)} short` : 'nothing short'}</small></span></div>`)}</div>
    ${p.payment && html`<p class="t-s t-2 gap-t">${pounds(p.payment.loan)} over ${p.payment.years} years is ${pounds(p.payment.monthly)} a month at ${(p.payment.rate * 100).toFixed(1)}%, and ${pounds(p.payment.plusOne)} if the rate is a point higher.</p>`}${p.unconfirmed.length > 0 && html`<p class="t-s t-2">Not confirmed: ${p.unconfirmed.join('; ')}.</p>`}<//>`;
}

function Settle({ w, q, today }) {
  const d = w.data; const off = ledgerRows(d.ledger).filter((l) => l.differs); const cash = off.find((l) => l.measure === 'cash'); const waiting = unreflected(d.signals); const since = w.base.missing.length ? [] : sinceAccepted(d.runs, w.plainRuns(), w.base.key).filter((r) => r.run); const shifted = since.filter((r) => r.moved); const [y, m] = today.split('-').map(Number);
  const rebase = () => copyOut(rebaseMessage({ start: w.base.P['timeline.start'], model: cash.model_value, ledger: cash.ledger_value, asOf: cash.ledger_as_of, thisMonth: [y, m] }), 'to bring the sums up to date.'); const v = new Map(d.variables.map((x) => [x.key, x]));
  return html`<div class="road-sit"><p>Claude goes through these with you, one question at a time.</p><${Button} kind="main" icon="copy" onClick=${() => copyOut(sitDownMessage(), 'to start.')}>Copy: go through it with me<//></div>
    ${d.contradictions.length > 0 && html`<${Section} title="Two answers to one question" side=${d.contradictions.length}>${d.contradictions.map((c) => html`<div class="road-clash" key=${c.key}><h3>${c.topic}${c.value_at_stake != null && html`<small>${pounds(+c.value_at_stake)} at stake</small>`}</h3><div><p><b>${c.source_a}</b>${c.position_a}</p><p><b>${c.source_b}</b>${c.position_b}</p></div><p class="t-s t-2">It changes: ${c.what_it_changes.charAt(0).toLowerCase()}${c.what_it_changes.slice(1)}.</p></div>`)}<//>`}
    ${off.length > 0 && html`<${Section} title="The sums and the accounts disagree"><${Schedule}>${off.map((l) => html`<${Row} key=${l.measure} title=${l.label} sub=${`The sums use ${pounds(+l.model_value)}. The accounts say ${pounds(+l.ledger_value)}${l.ledger_as_of ? ` on ${day(l.ledger_as_of, today)}` : ''}`} end=${html`<${End} v=${pounds(Math.abs(l.gap))} note="apart" />`} />`)}<//>${cash && html`<p class="gap-t"><${Button} icon="copy" onClick=${rebase}>Copy: start from the accounts<//></p>`}<//>`}
    ${d.calibrate.length > 0 && html`<${Section} title="Worth confirming first" note="Each is a figure nobody has confirmed, and how far the answer could move because of it."><div class="road-swing" role="list">${d.calibrate.map((c) => { const row = v.get(c.variable_key); return html`<div role="listitem" key=${c.variable_key}><span class="road-swing__name"><b>${named(c.label ?? c.variable_key)}</b><small>${row ? `${showFigure(row.value, unitOf(row.key, row.unit))}, ${howSure(row.confidence)}. ` : ''}Moves ${moves(c.moves, d.roads, d.register)}</small></span><b>${k(+c.swing)}</b><span class="road-swing__bar" aria-hidden="true"><i style=${{ '--v': +c.swing / Math.max(...d.calibrate.map((x) => +x.swing)) }}></i></span></div>`; })}</div><//>`}
    ${d.revisit.length > 0 && html`<${Section} title="Limits to look at again"><${Schedule}>${d.revisit.map((j) => html`<${Row} key=${j.listing_code + j.field} href=${to(q, j.listing_code, { tab: 'money' })} title=${`${j.listing_name}: ${judgementText(j)}`} sub=${`${j.reason}. Said ${day(j.said_on, today)}${j.appraised_since ? `, worked out again ${day(j.appraised_since, today)}` : ''}`} />`)}<//><//>`}
    ${waiting.length > 0 && html`<${Section} title="Said, but not in the sums yet" side=${waiting.length}>${waiting.map((s) => html`<blockquote class="road-quote" key=${s.code}>${s.words}<footer>${[s.said_on && day(s.said_on, today), s.open_question].filter(Boolean).join('. ')}</footer></blockquote>`)}<//>`}
    ${since.length > 0 && html`<${Section} title="Since the figures were agreed" side=${html`<span class="nowrap">${day(since[0].run.accepted_at, today)}</span>`}>${shifted.length ? html`<${Schedule}>${shifted.map((r) => html`<${Row} key=${r.code} title=${r.name} sub=${r.fields.filter((f) => f.moved).map((f) => `${f.field === 'min_cash' ? 'Lowest cash' : 'Forever home'} ${k(f.was)}, now ${k(f.now)}`).join('. ')} end=${html`<${End} v=${`${r.fields[0].now >= r.fields[0].was ? '+' : '-'}${gap(r.fields[0].now - r.fields[0].was)}`} note="forever home" />`} />`)}<//>` : html`<p class="t-2">Nothing has moved by \u00a31k or more.</p>`}<//>`}`;
}

const SEE = [['stand', 'Where we stand', Stand], ['settle', 'To settle', Settle], ['offer', 'An offer', Offer], ['decisions', 'Decided', Decisions], ['words', 'In your words', Words], ['figures', 'Every figure', Figures], ['changes', 'What changed', Changes], ['rules', 'The rules', Rules]];
export function Behind(props) {
  const [see, , View] = SEE.find(([id]) => id === props.q.see) ?? SEE[0];
  return html`<div class="road-behind"><nav class="chips road-behind__nav" aria-label="Behind it">${SEE.map(([id, label]) => html`<button type="button" class=${`chip ${id === see ? 'chip--on' : ''}`} key=${id} aria-pressed=${id === see ? 'true' : 'false'} onClick=${() => setQuery({ see: id === 'stand' ? null : id, q: null })}>${label}</button>`)}</nav><div><${View} ...${props} /></div></div>`;
}
