// Data: what the home costs, uses and does, a period at a time.
//
// Time is the control and subject is the list. On a phone the answer and
// the list come first and one thing opens over them; with room, the list
// stays on the left and what was chosen fills the right.
import { html, useEffect, useMemo, useState } from '../../vendor/ui.js';
import { Page, Section, Button, Segmented, State, Blank, styles } from '../../ui/kit.js';
import { rows, today, source } from '../../data/store.js';
import { shared } from '../../data/mine.js';
import { route as where, setQuery, link } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { mayEdit, EditSheet } from '../../home/edit.js';
import { minute, home, caught, pretend, behind } from '../../home/runtime.js';
import { NotYet } from '../../home/ready.js';
import { record } from '../../home/record.js';
import { MEASURES, allOf, changed, compare, during, measure, over } from '../../domain/measures.js';
import { beside, brief, called, lately, period } from '../../domain/period.js';
import { Spark, Twelve } from '../../ui/plots.js';
import { bare, each, good, reason, round, said, span, unitOf } from './words.js';
import { Detail, Running, twelve } from './detail.js';
import { Payments } from './payments.js';
import { Statement } from './statement.js';

await styles(import.meta.url);
const WIDE = matchMedia('(min-width: 1040px)');
function useWide() { const [on, set] = useState(WIDE.matches); useEffect(() => { const look = () => set(WIDE.matches); WIDE.addEventListener('change', look); return () => WIDE.removeEventListener('change', look); }, []); return on; }

/** Week, month or year, and the way back and on. It stays in reach. */
function When({ p, first }) {
  const t = today(); const to = (q) => setQuery({ by: q.unit === 'month' ? null : q.unit, at: q.going ? null : q.name }); const back = beside(p, -1, t);
  // Going from a month to its weeks stays where the reader was looking.
  const unit = (u) => to(period(u, p.going ? null : u === 'week' ? p.to : u === 'month' ? p.to.slice(0, 7) : p.to.slice(0, 4), t));
  return html`<div class="data-when"><${Segmented} label="How long" value=${p.unit} onChange=${unit} options=${[{ id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }, { id: 'year', label: 'Year' }]} />
    <div class="data-step" role="group" aria-label="Which one"><${Button} icon="left" label=${`Back to ${called(back, t)}`} disabled=${!first || back.to < first} onClick=${() => to(back)} /><span aria-live="polite">${brief(p)}</span><${Button} icon="right" label=${p.going ? 'On: this is the latest' : `On to ${called(beside(p, 1, t), t)}`} disabled=${p.going} onClick=${() => to(beside(p, 1, t))} /></div></div>`;
}

/** The answer, before any chart: one figure, and what to make of it. */
function Answer({ b, p, top, moved }) {
  const got = during(b, top, p); const c = compare(b, top, p); const words = c.which ? said(top, c, p) : each(top, got, p) || said(top, c, p); const biggest = moved.find((x) => x.m.kind && c.which && Math.sign(x.by) === Math.sign(c.by) && Math.abs(x.by) > Math.abs(c.by) * 0.4); const loose = top.all ? over(b, { id: 'unsure' }, p.from, p.upto).value : 0;
  if (got.value === null) return html`<div class="data-answer"><p class="data-big">Not known</p><p>${top.money ? 'No payment was written down' : 'Nothing was recorded'} ${p.going ? 'yet' : 'then'}.</p></div>`;
  return html`<div class="data-answer"><p class="data-big">${bare(top, got.value)}${unitOf(top, got.value) && html`<small> ${unitOf(top, got.value)}</small>`} <small>${top.money ? 'spent' : ''} ${span(p)}${top.id === 'apart' ? `, and ${bare(top, during(b, measure('bills'), p).value)} of bills` : ''}</small></p>
    <p>${b.billsOnly && top.all ? 'Bills only: no other payment is written down yet.' : words ? `${words}${p.going && c.which && !/same/.test(words) ? ` by ${say.date(c.upto)}` : ''}.${biggest ? ` Mostly ${biggest.by > 0 ? 'more' : 'less'} on ${biggest.m.name.toLowerCase()}.` : ''}` : ''}</p>
    ${loose >= 0.5 && html`<p class="t-2 t-s">About ${say.pounds(loose)} more in <a href="#/bills">bills nobody has confirmed</a>.</p>`}</div>`;
}

const Changed = ({ list, p, to }) => html`<${Section} title="What changed">${list.length ? html`<div class="ranks" role="list">${list.map((x) => html`<div role="listitem" key=${x.m.id}><a class="rank" href=${to(x.m.id)}><span class="rank__name">${x.m.name}</span><span class=${`rank__fig ${x.by > 0 ? 't-warn' : 't-ok'}`}>${round(x.by)} ${x.by > 0 ? 'more' : 'less'}</span><span class="rank__was">${reason(x, p)}</span></a></div>`)}</div>` : html`<p class="t-2">Nothing out of the ordinary.</p>`}<//>`;

/** One measure as a line: how much, how that compares, and its last twelve. */
function Line({ b, m, p, list, on, to }) {
  const r = during(b, m, p); const c = compare(b, m, p); const all = list.map((q) => during(b, m, q).value); const words = r.value === null ? 'Not recorded' : m.id === 'bills' && p.unit === 'week' ? '' : c.which ? said(m, c, p) : each(m, r, p) || said(m, c, p); const g = good(m, c); const at = list.findIndex((q) => q.name === p.name);
  return html`<div role="listitem"><a class="data-line" href=${to(m.id)} aria-current=${on ? 'true' : null}><span class="data-line__name">${m.name}</span><span class="data-line__fig">${r.value === null ? '' : html`${bare(m, r.value)}${unitOf(m, r.value) && html`<small> ${unitOf(m, r.value)}</small>`}`}</span><span class=${`data-line__was ${g === true ? 't-ok' : g === false ? 't-warn' : ''}`}>${words}</span>${m.mode === 'mean' ? html`<${Spark} values=${all} tint=${m.tint} />` : html`<${Twelve} values=${all} tint=${m.tint} at=${at} going=${list.at(-1).going} />`}</a></div>`;
}
const GROUPS = [['spend', 'Spending'], ['use', 'Used'], ['rooms', 'The rooms'], ['everyday', 'Everyday']];
/** What is worth a line: anything ever recorded, and of the sorts of
 *  spending the six that come to most. */
export function shown(b, list, secret, unit) {
  const has = (m) => list.some((q) => { const v = during(b, m, q).value; return v !== null && (!m.kind || v !== 0); }); const sum = (m) => list.reduce((a, q) => a + (during(b, m, q).value ?? 0), 0); const all = MEASURES.filter((m) => !(secret && m.money) && (!m.all || m === allOf(unit)) && has(m)); const kinds = all.filter((m) => m.kind).sort((x, y) => sum(y) - sum(x)).slice(0, 6); return all.filter((m) => !m.kind).concat(kinds).sort((x, y) => (x.kind && y.kind ? kinds.indexOf(x) - kinds.indexOf(y) : MEASURES.indexOf(x) - MEASURES.indexOf(y)));
}

function List({ b, p, see, to, secret, add }) {
  // A year is drawn by its months: there are too few years to be a shape.
  const t = today(); const list = p.unit === 'year' ? lately(period('month', p.going ? null : `${p.name}-12`, t), 12, t) : twelve(p); const show = shown(b, list, secret, p.unit);
  return GROUPS.map(([id, name]) => { const mine = show.filter((m) => m.group === id); const ours = id === 'spend' ? 'spend' : id === 'use' ? 'readings' : null; if (!mine.length && (!ours || (id === 'spend' && secret))) return null;
    return html`<${Section} key=${id} title=${name} side=${ours && add && html`<${Button} small icon="plus" onClick=${() => add(ours)}>${ours === 'spend' ? 'Payment' : 'Reading'}<//>`}>${mine.length ? html`<div class="data-lines" role="list" aria-label=${name}>${mine.map((m) => html`<${Line} key=${m.id} b=${b} m=${m} p=${p} list=${list} on=${see === m.id} to=${to} />`)}</div>` : html`<p class="t-2">${id === 'spend' ? 'No payment is written down yet. A bank statement brings in a year of them at once.' : 'No meter has been read. Read one today and again in a week, and the use between the two shows here.'}</p>`}<//>`; });
}

const First = ({ add }) => html`<${Blank} icon="data" title="What the home costs and uses" act=${add && html`<div class="flow"><${Button} kind="main" icon="plus" onClick=${() => add('spend')}>A payment<//><${Button} icon="plus" onClick=${() => add('readings')}>A meter reading<//><${Button} href=${link('data', 'statement')}>Bring in a bank statement<//></div>`} ask="Here are our energy prices: put the unit rate and standing charge in for me.">Every payment, meter reading, job and dinner adds up here, set against what is usual for you. After three months it can say what is out of the ordinary. Start with any one of these.<//>`;

export default function Data({ route }) {
  const wide = useWide(); const [adding, setAdding] = useState(null); const t = today(); const [part, id] = route.rest;
  const b = useMemo(record, [t, Math.floor(minute.value / 5), caught.value, home.value, source.value, ...['days', 'readings', 'rates', 'spend', 'bills', 'orders', 'works', 'chore_logs', 'meals'].map(rows)]); const secret = shared(); const add = mayEdit() ? setAdding : null;
  const form = adding && html`<${EditSheet} list=${adding} title=${adding === 'spend' ? 'Write down a payment' : 'Read a meter'} onClose=${() => setAdding(null)} />`;
  if (behind.value) return html`<${NotYet} title="Data" />`;
  if (part === 'payments' && !secret) return html`<${Payments} b=${b} id=${id} add=${add} />${form}`; if (part === 'statement' && !secret) return html`<${Statement} b=${b} />`;
  const p = period(route.query.by, route.query.at, t); const one = measure(route.query.see ?? part ?? ''); const asked = one?.all ? allOf(p.unit) : one; const see = asked && !(secret && asked.money) ? asked : null; const to = (m) => { const q = new URLSearchParams({ ...route.query, see: m }); return `#/data?${q}`; };
  if (!Object.values(b.first).some(Boolean) && !b.used.some((d) => d.electricity !== null)) return html`<${Page} title="Data"><${First} add=${add} /><//>${form}`;
  const top = measure(secret || !b.first.money ? (b.fuels.includes('electricity') ? 'electricity' : 'jobs') : allOf(p.unit).id); const main = see ?? top; const invented = source.value === 'example' || pretend.value; const start = b.from;
  const moved = secret ? [] : changed(b, p); const over = html`<${Answer} b=${b} p=${p} top=${top} moved=${moved} />`; const lists = html`${!secret && (moved.length > 0 || compare(b, allOf(p.unit), p).which) && html`<${Changed} list=${moved} p=${p} to=${to} />`}<${List} b=${b} p=${p} see=${wide ? main.id : null} to=${to} secret=${secret} add=${add} />`; const tag = invented && html`<${State} is="simulated">Example figures<//>`;
  if (see && !wide) { const q = new URLSearchParams(route.query); q.delete('see'); return html`<${Page} title=${see.title ?? see.name} back=${{ href: `#/data${q.size ? `?${q}` : ''}`, label: 'Data' }} acts=${tag}><${When} p=${p} first=${start} /><${Detail} b=${b} m=${see} p=${p} to=${to} add=${add} /><//>${form}`; }
  return html`<${Page} title="Data" acts=${tag}><${When} p=${p} first=${start} />${wide ? html`<div class="data-two"><div class="data-left">${over}${lists}</div><div class="data-right"><${Detail} key=${main.id} b=${b} m=${main} p=${p} to=${to} add=${add} titled said=${main === top} /></div></div>` : html`${over}${top.all && html`<${Running} b=${b} m=${top} p=${p} />`}${lists}`}<//>${form}`;
}
