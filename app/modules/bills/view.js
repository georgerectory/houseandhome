// Bills: when money leaves, how much of it anybody has checked, and what
// could cost less. Read only: a money figure is changed in conversation.
import { html, useState } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Figures, Figure, Blank, Button, Empty, State, styles } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { rows, today } from '../../data/store.js';
import { bills as ours, shared } from '../../data/mine.js';
import { link } from '../../shell/router.js';
import { howSureLong } from '../../home/plans/which-house.js';
import { home, minute, pretend } from '../../home/runtime.js';
import { ready } from '../../home/ready.js';
import { days as energyDays } from '../../domain/energy.js';
import { dueNext, savings, yearly } from '../../domain/bills.js';
import { dateKey, addDays } from '../../kernel/time.js';
import { splitTotals, month, stand, labelled, sure, each, working, byMonth, against, DAYS } from './help.js';

await styles(import.meta.url);
/** An amount as far as it is known: "about" until somebody has checked. */
const money = (b, v = b.amount) => (v === null || v === undefined ? 'Not known' : `${sure(b) ? '' : 'about '}${say.pounds(v)}`);
const Key = ({ of }) => html`<i class="bills-key" data-sure=${of ? 'true' : null} aria-hidden="true"></i>`;

function Line({ list }) {
  const t = today(); const stems = stand(list); const small = labelled(stems, 330, 88); const wide = labelled(stems, 900, 88);
  return html`<div class="bills-line" aria-hidden="true"><div class="bills-line__in">${stems.map((s) => html`<span key=${s.id} class="bills-stem" data-sure=${sure(s.bill) ? 'true' : null} style=${{ '--x': s.x, '--h': s.h, '--nth': s.nth }}><i></i>${(small.has(s.id) || wide.has(s.id)) && html`<b class=${small.has(s.id) ? null : 'is-wide'}>\u00a3${Math.round(s.bill.amount)}</b>`}</span>`)}
    ${[0, 7, 14, 21, 28].map((n) => html`<small key=${n} class="bills-tick" style=${{ '--x': n / DAYS }}>${n ? say.date(addDays(t, n)) : 'Today'}</small>`)}</div></div>`;
}
const Leaves = ({ x }) => { const d = x.on.slice(8); return html`<${Row} lead=${html`<span class="bills-day"><b>${+d}</b><small>${say.date(x.on).split(' ')[1]}</small></span>`} title=${x.bill.name} href=${link('bills', x.bill.id)} sub=${[x.days <= 1 ? say.near(x.on) : null, ['monthly', 'variable'].includes(x.bill.cadence) ? null : { annual: 'Once a year', quarterly: 'Every quarter', weekly: 'Every week', biannual: 'Every six months', one_off: 'Once' }[x.bill.cadence]].filter(Boolean).join('. ') || null} end=${html`<span class="bills-sum">${money(x.bill)}</span>`} />`; };

const Idea = ({ s, b }) => html`<div class="bills-idea"><b>${s.title}</b><span class="bills-idea__sum">${sure(b) && !s.id.startsWith('end-') ? '' : html`<small>about </small>`}${say.pounds(s.about)}<small> a year</small></span><p>${working(s, b)}${s.id.startsWith('idle-') ? ` Last used ${say.date(b.last_used_on)}.` : ''} ${sure(b) ? b.confirmed_at ? `Checked ${say.date(dateKey(Date.parse(b.confirmed_at)))}.` : 'Checked.' : html`<span class="bills-unsure"><${Key} /> The ${say.pounds(b.amount, !Number.isInteger(b.amount))} is not confirmed.</span>`}</p></div>`;

/** Paid against used, both as a year, on one scale. */
function Used({ x, tariff }) {
  const top = Math.max(x.paid, x.used); const gap = (x.used - x.paid) / 12; const near = Math.abs(gap) * 12 < x.paid * 0.1;
  return html`<div class="bills-used"><h3>${x.title}</h3><p>${near ? 'What is paid is about what is used.' : `At this use, about ${say.pounds(Math.abs(gap))} a month ${gap > 0 ? 'more than is being paid' : 'less than is being paid'}.`}</p>
    <dl><dt>Paid</dt><dd><i class="bills-bar" data-sure=${x.sure ? 'true' : null} style=${{ '--v': x.paid / top }}></i><span>${x.sure ? '' : 'about '}${say.pounds(x.paid)}</span></dd><dt>Used</dt><dd><i class="bills-bar" style=${{ '--v': x.used / top }}></i><span>about ${say.pounds(x.used)}</span></dd></dl>
    <details><summary>The working</summary><p>${x.how.join(' ')} ${x.id === 'energy' ? `At ${(tariff.electricity.unit * 100).toFixed(1)}p and ${(tariff.gas.unit * 100).toFixed(1)}p a kWh, with the standing charges.` : `At ${say.pounds(tariff.water.perLitre * 1000, true)} for 1,000 litres, with the standing charge.`} From the last seven full days.</p></details></div>`;
}
function Use() {
  void minute.value; const h = home.value; if (pretend.value) return html`<${Section} title="Paid against used"><p class="t-2"><${State} is="planned" /> Needs the meters read by the house.</p><//>`;
  if (!ready()) return null; const list = against({ bills: ours(), week: energyDays(h.house.history, h.tariff, today(), 8).slice(0, 7), tariff: h.tariff }); if (!list.length) return null;
  return html`<${Section} title="Paid against used" side=${html`<${State} is=${h.feed === 'simulated' || h.example ? 'simulated' : 'live'}>${h.feed === 'simulated' || h.example ? 'Simulated meters' : 'From the meters'}<//>`} note="As a year, from the last week of readings.">${list.map((x) => html`<${Used} key=${x.id} x=${x} tariff=${h.tariff} />`)}<p class="gap-t"><${Button} small icon="energy" href="#/energy">Energy and water<//></p><//>`;
}

/** Everything known about one bill, and how sure anybody is of it. */
function One({ b }) {
  const t = today(); const next = dueNext(b, t).on; const old = b.is_active === false || (b.ends_on && b.ends_on < t); const word = (b.provider ?? b.name).toLowerCase().split(' ')[0]; const login = rows('logins').find((l) => l.status === 'active' && word.length > 2 && l.service.toLowerCase().includes(word)); const papers = rows('records').filter((r) => r.status === 'active' && word.length > 2 && r.title.toLowerCase().includes(word));
  const facts = [['Paid to', b.provider], ['Next leaves', !old && next && `${say.day(next)}, ${say.inDays(Math.round((Date.parse(next) - Date.parse(t)) / 864e5))}`], ['Contract ends', b.deal_ends_on && say.day(b.deal_ends_on, true)], ['Ends', b.ends_on && say.day(b.ends_on, true)], ['Was', b.previous_amount != null && say.pounds(b.previous_amount, true)], ['Last used', b.last_used_on && say.day(b.last_used_on, true)], ['How sure', `${howSureLong(b.confidence)}${b.confirmed_at ? `, ${say.date(dateKey(Date.parse(b.confirmed_at)))}` : ''}`], ['Where it came from', b.source], ['Worth knowing', b.notes]].filter(([, v]) => v);
  return html`<${Page} title=${b.name} lede=${old ? 'Not paid any more.' : null} back=${{ href: '#/bills', label: 'Bills' }}><${Figures} across=${2}><${Figure} label=${html`<${Key} of=${sure(b)} /> ${sure(b) ? 'Confirmed' : 'Not confirmed'}`} value=${say.pounds(b.amount, !Number.isInteger(b.amount))} unit=${each(b)} /><${Figure} label=${sure(b) ? 'In a year' : 'In a year, about'} value=${b.amount == null ? 'Not known' : say.pounds(yearly(b))} /><//>
    <dl class="bills-facts gap-t">${facts.map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
    ${(login || papers.length > 0) && html`<${Section} title="Kept with it"><${Schedule}>${login && html`<${Row} icon="key" title=${login.service} sub="Login" href=${link('records', login.id)} />`}${papers.map((r) => html`<${Row} key=${r.id} icon="records" title=${r.title} sub=${`${r.kind[0].toUpperCase()}${r.kind.slice(1)}`} href=${link('records', r.id)} />`)}<//><//>`}
    <p class="gap-t t-2 t-s">Tell Claude when this has changed or ended, and it is written down with the reason.</p><//>`;
}

export default function Bills({ route }) {
  const [all, setAll] = useState(false); const bills = ours(); const t = today();
  if (shared()) return html`<${Page} title="Bills"><${Empty}>Money is not shown on a shared screen.<//><//>`;
  const one = route.rest[0] && bills.find((b) => b.id === route.rest[0]); if (one) return html`<${One} key=${one.id} b=${one} />`;
  if (!bills.length) return html`<${Page} title="Bills"><${Blank} icon="bills" title="Every bill in one place" ask="Set up our bills with me, one at a time: council tax, energy, water, broadband, insurance and phones.">What leaves each month and on which day, when a deal ends, and what could cost less.<//><//>`;
  const s = splitTotals(bills, t); const m = month(bills, t); const ideas = savings({ bills, today: t }); const sums = byMonth(bills, t); const bill = (x) => bills.find((b) => x.id.endsWith(b.id)); const n = (k) => `${k} ${k === 1 ? 'bill' : 'bills'}`; const later = bills.filter((b) => b.is_active !== false && b.deal_ends_on && b.deal_ends_on >= t && !ideas.some((i) => i.id === `end-${b.id}`)).sort((a, b) => (a.deal_ends_on < b.deal_ends_on ? -1 : 1));
  return html`<${Page} title="Bills"><${Figures} across=${2}>
      <${Figure} label=${html`<${Key} of=${true} /> Confirmed`} value=${say.pounds(s.sure.month)} unit="a month" note=${`${say.pounds(s.sure.year)} a year, ${n(s.sure.n)}`} />
      <${Figure} label=${html`<${Key} /> Not confirmed`} value=${say.pounds(s.unsure.month)} unit="a month" note=${`about ${say.pounds(s.unsure.year)} a year, ${n(s.unsure.n)}`} /><//>
    <${Section} title=${`The next ${DAYS} days`} note=${m.list.length ? `${say.pounds(m.sure)} is confirmed, about ${say.pounds(m.unsure)} is not.` : 'Nothing is written down to leave in that time. Tell Claude the day each bill is paid, and it is drawn here.'}>${m.list.length > 0 && html`<${Line} list=${m.list} />`}<//>
    <div class="cols cols--2 bills-cols"><div><${Schedule} label="The next thirty days">${m.list.map((x) => html`<${Leaves} key=${x.id} x=${x} />`)}<//></div>
      <div>${ideas.length > 0 && html`<${Section} title="Worth a look"><div class="bills-ideas">${ideas.map((i) => html`<${Idea} key=${i.id} s=${i} b=${bill(i)} />`)}</div><//>`}
        ${later.length > 0 && html`<${Section} title="Contracts end"><${Schedule}>${later.map((b) => html`<${Row} key=${b.id} icon="calendar" title=${b.name} href=${link('bills', b.id)} end=${html`<span class="row__when">${say.day(b.deal_ends_on)}</span>`} />`)}<//><//>`}<${Use} /></div></div>
    <${Section} title="Every bill, as a month" side=${html`<${Button} small icon=${all ? 'up' : 'down'} aria-expanded=${all ? 'true' : 'false'} onClick=${() => setAll(!all)}>${all ? 'Fewer' : `All ${sums.length}`}<//>`}><dl class="bills-each">${sums.slice(0, all ? 99 : 4).map((x) => html`<div key=${x.bill.id}><dt><a href=${link('bills', x.bill.id)}>${x.bill.name}<small>${[['monthly', 'variable'].includes(x.bill.cadence ?? 'monthly') ? null : `${money(x.bill)} ${each(x.bill)}`, sure(x.bill) ? (x.bill.confirmed_at ? `Checked ${say.date(dateKey(Date.parse(x.bill.confirmed_at)))}` : 'Confirmed') : 'Not confirmed'].filter(Boolean).join('. ')}</small></a></dt><dd>${x.month === null ? '' : `${sure(x.bill) ? '' : 'about '}${say.pounds(x.month)}`}</dd><i class="bills-bar" data-sure=${sure(x.bill) ? 'true' : null} style=${{ '--v': x.v }}></i></div>`)}</dl><//>
    <p class="gap-t t-2 t-s">Read only here. Tell Claude when an amount is right, or has changed.</p><//>`;
}
