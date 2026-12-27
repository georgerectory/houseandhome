// print.js - the whole plan for the house as one document, for paper or
// for somebody across a table: what is known of it, the drawings, the
// work in order, what it costs, when the money would be there, and the
// offer. It works nothing out: every sum is the one its own screen shows.
import { html, useMemo } from '../../vendor/ui.js';
import { Section, Schedule, Row, Button, Note, styles } from '../../ui/kit.js';
import { link } from '../../shell/router.js';
import { MONTHS } from '../../shell/words.js';
import { today } from '../../data/store.js';
import { mode } from '../../data/session.js';
import { shared } from '../../data/mine.js';
import { loadPlans, usePlans } from '../../data/plans.js';
import { variable } from '../../engine/cash-plan.js';
import { offerInputs, offerPlan } from '../../engine/offer.js';
import { levelSvg } from '../../engine/floorplan-svg.js';
import { isTrusted } from '../../engine/format.js';
import { HousePage, howSure, howSureLong, money, plural, workedOut } from '../../home/plans/which-house.js';
import { TAGS, forThisHouse, missing, moneyPlan, leftOut, neverFits, rollup, spans, whole } from '../../home/plans/costs.js';
import { BANDS, isWork, nice, readings } from '../../home/plans/plan.js';
import { allIn } from '../../home/plans/room.js';
import { roomy, useDrawn } from '../../home/plans/drawn.js';
import { stage } from '../../home/plans/stage.js';
import { NoWork } from './first.js';

// The ink of a plan has one home, and this only borrows it.
await styles(import.meta.url, '../drawings/plan.css');

const round = (v) => money(Math.round(Number(v))); const month = (ym) => (ym ? `${MONTHS[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}` : 'Not in 20 years');
const Grid = ({ head, rows, last }) => html`<div class="scroll-x"><table class="table projects-doc__table"><thead><tr>${head.map((h, i) => html`<th key=${h} class=${i ? 'n' : ''} scope="col">${h}</th>`)}</tr></thead><tbody>${rows.map((r, k) => html`<tr key=${k} data-last=${last && k === rows.length - 1 ? 'true' : null}>${r.map((c, i) => (i ? html`<td class="n" key=${i}>${c}</td>` : html`<th scope="row" key=${i}>${c}</th>`))}</tr>`)}</tbody></table></div>`;
const Part = ({ title, to, of, children }) => html`<${Section} title=${title} side=${to && html`<a href=${to}>${of}</a>`}>${children}<//>`;
const Points = ({ list }) => html`<ul class="projects-doc__list">${list.map((x, i) => html`<li key=${i}>${x}</li>`)}</ul>`;

function Buying({ road }) {
  const v = (k) => road.variables.find((x) => x.key === k); const lines = [['Decision in principle', 'mortgage.dip_max_expected'], ['Savings now', 'cash.isa_balance_est'], ['Kept for the first weeks', 'cash.works_buffer'], ['Take-home pay', 'income.net_pay_now'], ['A month after the move', 'costs.planned_post_move']].map(([name, k]) => [name, v(k)]).filter(([, x]) => x?.value != null).map(([name, x]) => [name, round(typeof x.value === 'object' ? x.value.total : x.value), nice(howSure(x.confidence))]);
  const decided = road.decisions.filter((x) => x.is_current !== false && x.decided).sort((a, b) => String(b.decided_on ?? '').localeCompare(String(a.decided_on ?? ''))).slice(0, 8);
  return html`<${Part} title="Buying it" to=${link('road')} of="The road">${lines.length ? html`<${Grid} head=${['', 'Amount', 'How sure']} rows=${lines} />` : html`<p class="t-2">No figures are written down.</p>`}${decided.length > 0 && html`<h3>Decided</h3><${Points} list=${decided.map((x) => html`<b>${x.title}</b> ${x.decided}`)} />`}<//>`;
}
const STATE = ['derelict', 'poor', 'tired', 'sound', 'good', 'finished'];
function Condition({ d, road }) {
  const rated = STATE.map((s) => [s, d.rooms.filter((r) => r.condition === s)]).filter(([, l]) => l.length); const not = d.rooms.filter((r) => !STATE.includes(r.condition)); const by = new Map(d.items.map((i) => [i.id, i])); const asked = (d.work_notes ?? []).filter((n) => n.kind === 'question' && (n.status ?? 'active') === 'active');
  const open = [...asked.map((n) => html`${n.body}${by.has(n.work_item_id) && html` <a href=${link('projects', n.work_item_id)}>${by.get(n.work_item_id).title}</a>`}`), ...(road?.contradictions ?? []).map((c) => html`<b>${c.topic}</b> ${c.source_a}: ${c.position_a}. ${c.source_b}: ${c.position_b}.`)];
  return html`<${Part} title="Condition" to=${link('drawings')} of="Drawings">${rated.length > 0 && html`<${Schedule}>${rated.map(([s, l]) => html`<${Row} key=${s} title=${nice(s)} sub=${html`<span class="projects-doc__rooms">${l.map((r) => html`<a key=${r.id} href=${allIn(r.name)}>${r.name}</a>`)}</span>`} />`)}<//>`}${not.length > 0 && html`<p class="t-s t-2 gap-t">${rated.length ? `Nobody has rated: ${not.map((r) => r.name).join(', ')}.` : 'Nobody has rated a room yet.'}</p>`}
    ${d.house_facts.length > 0 && html`<h3>Known about it</h3><${Points} list=${d.house_facts.map((f) => html`<b>${f.fact}</b> ${f.detail ?? ''} <small>${isTrusted(f.confidence) ? 'Confirmed' : howSureLong(f.confidence)}</small>`)} />`}${open.length > 0 && html`<h3>Not settled</h3><${Points} list=${open} />`}<//>`;
}
/** As it is, and the version after it. The rest are in Drawings. */
function Floors({ d, drawn }) {
  const some = useMemo(() => (drawn.stages ?? []).slice(0, 2).flatMap((s) => s.building.levels.map((l) => ({ key: `${s.id}/${l.id}`, name: `${s.name}, ${l.name.toLowerCase()}`, to: `${link('drawings')}?stage=${s.id}&floor=${l.id}`, svg: roomy(levelSvg(s.building, l.id, [], { roomNames: Object.fromEntries(d.rooms.map((r) => [r.key, r.name])), title: `${l.name}, ${s.name}`, rooms: true, sizes: true, swings: true, grid: false, furniture: false, labels: false, dimensions: false, clearance: false, plot: false })) }))), [drawn.stages, d]);
  if (drawn.none) return null;
  return html`<${Part} title="Drawings" to=${link('drawings')} of="Every version">${drawn.error ? html`<p class="t-2">${drawn.error}</p>` : !drawn.stages ? html`<p class="wait" role="status">Unrolling the drawing</p>` : html`<div class="projects-doc__plans">${some.map((f) => html`<figure key=${f.key}><div class="drawings-paper projects-doc__plan" dangerouslySetInnerHTML=${{ __html: f.svg }}></div><figcaption><a href=${f.to}>${f.name}</a></figcaption></figure>`)}</div>`}<//>`;
}
function Work({ d, ctx }) {
  const at = readings(d.items.filter(isWork), ctx, { done: false, links: d.knowledge_links }); const when = (b) => (b.to > b.from ? `${BANDS[b.from]} to ${BANDS[b.to].toLowerCase()}` : BANDS[b.from]);
  return html`<${Part} title="The work, in order" to=${`${link('projects')}?tab=roadmap`} of="Roadmap">${at.line.phases.map((p) => html`<div key=${p.key}><h3>${p.label}</h3><${Schedule}>${p.bars.map((b) => html`<${Row} key=${b.id} title=${b.title} sub=${b.kids.map((k) => k.title).join(', ') || null} href=${b.item ? link('projects', b.id) : null} end=${html`<small>${when(b)}</small>`} />`)}<//></div>`)}${at.parked.length > 0 && html`<h3>Parked</h3><p>${at.parked.map((i) => i.title).join(', ')}</p>`}<//>`;
}
function Costs({ d }) {
  const line = (r) => [r.label, round(r.low), round(r.base), round(r.high), round(r.base - r.unsure)]; const head = ['', 'Least', 'Likely', 'Most', 'Confirmed']; const list = rollup(d.cost_rollup, 'room', d.rooms); const all = whole(list); const tags = TAGS.map(([k, label]) => [label, rollup(d.cost_rollup, k, d.rooms)]).filter(([, l]) => l.length);
  if (!list.length) return html`<${Part} title="What it costs" to=${`${link('money')}?tab=costs`} of="Costs"><p class="t-2">No open work has a price yet.</p><//>`;
  return html`<${Part} title="What it costs" to=${`${link('money')}?tab=costs`} of="Costs"><${Grid} head=${head} rows=${[...list.map(line), line({ ...all, label: 'All the open work' })]} last />
    ${tags.length > 0 && html`<h3>Other ways to look at it</h3><p class="t-2">These overlap, and some are alternatives, so they do not add up to anything.</p>${tags.map(([label, l]) => html`<${Grid} key=${label} head=${[label, ...head.slice(1)]} rows=${l.map(line)} />`)}`}<//>`;
}
function Cash({ d, road }) {
  const plan = moneyPlan(road, d, today()); const to = `${link('money')}?tab=time`; if (!plan.ready) return html`<${Part} title="When the money would be there" to=${to} of="Over time"><p class="t-2">This needs ${missing(plan).join(', and ')}.</p><//>`;
  const a = spans(plan, plan.plain); const b = plan.withBonus && spans(plan, plan.withBonus); const loose = plan.items.some((i) => i.unconfirmedCost > 0); const show = (g) => (g.month && loose ? g.month.slice(0, 4) : month(g.month)); const out = leftOut(d.cost_rollup, plan, d.items); const never = neverFits(a);
  return html`<${Part} title="When the money would be there" to=${to} of="Over time"><p>A model, not a forecast. It starts with ${round(plan.startCash)} and adds what is spare each month: one thing at a time, in this order, each paid for once the money is there.${b ? ` The last column counts a bonus of ${round(plan.bonus)} each April, which is never certain.` : ''}</p>
    <${Grid} head=${['', 'Cost', 'Planned money only', ...(b ? ['With the bonus'] : [])]} rows=${a.map((g, i) => [g.label, `${g.unconfirmed ? 'about ' : ''}${round(g.cost)}`, show(g), ...(b ? [show(b[i])] : [])])} />${never && html`<p class="gap-t">${never}</p>`}${out > 0 && html`<p class="t-2 gap-t">Not in this: about ${round(out)} of work to the whole house.</p>`}<//>`;
}
function Offer({ d, road }) {
  const { ready, inputs } = offerInputs(road.variables, d.cost_rollup); const p = ready ? offerPlan(inputs) : null; const to = `${link('road')}?tab=behind&see=offer`; if (p?.tender == null) return html`<${Part} title="The offer" to=${to} of="The road"><p class="t-2">${ready ? 'On these figures no price keeps the money for the first weeks whole.' : 'Not enough is written down to work one out.'}</p><//>`;
  const b = p.atTender; const [safe, , , top] = p.range; const tidy = (t) => t.replace(/\((\d{4}-\d\d)\)/, (_, m) => `(${month(m)})`); const over = p.payment?.planned != null && p.payment.monthly > p.payment.planned; const under = inputs.guide && p.tender < inputs.guide;
  return html`<${Part} title="The offer" to=${to} of="The road"><p>On these figures a bid of <b>${round(safe.tender)}</b> to <b>${round(top.tender)}</b>, buying in ${month(p.completion)}, keeps the ${round(b.reserve)} for the first weeks whole.</p>${p.unconfirmed.length > 0 && html`<p class="t-2">A model, not a promise. ${plural(p.unconfirmed.length, 'figure')} behind it ${p.unconfirmed.length === 1 ? 'is' : 'are'} not confirmed: ${p.unconfirmed.join(', ')}.</p>`}
    <${Grid} head=${['On the day', 'Cash', 'Most to bid']} rows=${p.range.map((r) => [r.label, round(r.cash), r.tender == null ? 'No price' : round(r.tender)])} />
    <${Grid} head=${[`A bid of ${round(p.tender)}`, 'Amount']} rows=${[['Cash on the day', round(p.cash)], [`Deposit, with a loan of ${round(b.loan)}`, round(b.deposit)], ['Stamp duty, first-time buyer', round(b.sdlt)], ...inputs.fees.map((f) => [f.label, f.amount == null ? 'Not known' : round(f.amount)]), ['Kept for the first weeks', round(b.reserve)], ['Left over', round(b.margin)]]} last />
    <${Grid} head=${['If it happened', 'Short on the day', 'Most to bid']} rows=${p.sensitivities.map((s) => [tidy(s.label), s.shortfall > 0 ? round(s.shortfall) : 'Nothing', s.tender == null ? 'No price' : round(s.tender)])} />
    <${Grid} head=${['Buying in', 'Cash', 'Most to bid']} rows=${p.byMonth.map((m) => [month(m.month), round(m.cash), m.tender == null ? 'No price' : round(m.tender)])} />
    ${p.guide && html`<p>${p.guide.reserveUsed[0] > 0 ? `Bidding the guide, ${round(p.guide.price)}, takes up to ${round(p.guide.reserveUsed[0])} of the ${round(b.reserve)} for the first weeks.` : `Bidding the guide, ${round(p.guide.price)}, takes none of the money for the first weeks.`}${under ? ` The bid above is ${round(inputs.guide - p.tender)} under it.` : ''}</p>`}
    ${p.payment && html`<p>${round(p.payment.loan)} over ${p.payment.years} years is ${round(p.payment.monthly)} a month at ${(p.payment.rate * 100).toFixed(2)}%, and ${round(p.payment.plusOne)} if the rate is a point higher.${over ? ` That is more than the ${round(p.payment.planned)} planned for it.` : ''}</p>`}<//>`;
}

function Paper({ d, ctx, drawn, road }) {
  const own = workedOut(d); const cash = !shared(); const mine = road.data && own && forThisHouse(road.data, d) ? road.data : null; const known = mine && stage(d) !== 'ours' && variable(mine.variables, 'offer.property_ref');
  return html`<div class="projects-doc"><p class="t-2">${mode.value !== 'live' ? 'An example: every word and figure is invented. ' : ''}As it stood on ${+today().slice(8)} ${month(today())}. A figure nobody has confirmed says so.</p>
    ${road.error && html`<${Note} kind="alarm" title="Could not read the money figures" act=${html`<${Button} onClick=${() => loadPlans('road', { again: true })}>Try again<//>`}>${road.error}<//>`}
    ${cash && known && html`<${Buying} road=${mine} />`}<${Condition} d=${d} road=${cash ? mine : null} /><${Floors} d=${d} drawn=${drawn} /><${Work} d=${d} ctx=${ctx} />
    ${!cash ? html`<p class="t-2">Money is not shown on a shared screen.</p>` : !own ? html`<p class="t-2">Costs, the money and the offer are worked out for the house being worked on, not for ${d.property?.name ?? 'a house that is not chosen'}.</p>` : html`<${Costs} d=${d} />${mine && html`<${Cash} d=${d} road=${mine} />`}${known ? html`<${Offer} d=${d} road=${mine} />` : road.data && stage(d) !== 'ours' && html`<p class="t-2">No offer has been worked out for this house.</p>`}`}</div>`;
}

export function PrintedPlan({ contextOf }) {
  const road = usePlans('road'); const house = usePlans('house'); const drawn = useDrawn(house.data?.property); const ready = !!house.data && !road.busy && (drawn.none || drawn.stages); const bare = (d) => drawn.none && !d.items.length && !d.rooms.length && !d.house_facts.length;
  return html`<${HousePage} bare title=${(d) => (d.property ? `The plan for ${d.property.name}` : 'The plan')} back=${{ href: '#/projects', label: 'Projects' }} acts=${(d) => (bare(d) ? null : html`<${Button} small kind="main" disabled=${!ready} onClick=${() => print()}>Print<//>`)}>${(d) => (bare(d) ? html`<${NoWork} d=${d} />` : html`<${Paper} d=${d} ctx=${contextOf(d)} drawn=${drawn} road=${road} />`)}<//>`;
}
