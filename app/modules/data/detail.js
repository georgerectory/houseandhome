// detail.js - one measure, in full: the last twelve, this one day by day,
// why it moved, what it is made of, and its numbers.
import { html, useState } from '../../vendor/ui.js';
import { Section, Schedule, Row, Button, Icon } from '../../ui/kit.js';
import { AsTable } from '../../ui/charts.js';
import { Against, Columns, Grid, Ranks, Runs } from '../../ui/plots.js';
import { rows, today, byId } from '../../data/store.js';
import { members } from '../../data/session.js';
import { link, setQuery } from '../../shell/router.js';
import { MONTHS, say } from '../../shell/words.js';
import { EditSheet, mayEdit } from '../../home/edit.js';
import { byUse, calendar, compare, during, measure, over, running, why } from '../../domain/measures.js';
import { FUELS, rateOn, reads } from '../../domain/use.js';
import { byKind, byShop, kindOf, total } from '../../domain/spend.js';
import { bins, called, lately, period, yearBefore } from '../../domain/period.js';
import { amountOf, axis, bare, each as monthly, good, plainly, round, said, span, them, times, unitOf } from './words.js';
import { Paid } from './payments.js';
import { save } from './save.js';

const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** The last twelve, ending now; or, further back than that, ending there. */
export const twelve = (p) => { const t = today(); const now = lately(period(p.unit, null, t), 12, t); return now.some((q) => q.name === p.name) ? now : lately(p, 12, t); };
const to = (q) => setQuery({ at: q.going ? null : q.name });
/** A period's label under a column: J F M would not tell June from July. */
const short = (q) => (q.unit === 'year' ? q.name : q.unit === 'month' ? MONTHS[+q.name.slice(5) - 1].slice(0, 3) : `${+q.from.slice(8)} ${MONTHS[+q.from.slice(5, 7) - 1].slice(0, 3)}`);
const full = (q) => { const c = called(q, '9999'); return q.unit === 'week' ? c.replace(/ \d{4}$/, '') : c; };

/** Six sorts of spending have a colour. The rest are one, in grey. */
/** What a column of all spending is made of, from the bottom up. */
const FOLD = [['bills'], ['groceries'], ['home'], ['holidays'], ['out', 'Eating and going out', 5], ['transport'], ['rest', 'The rest', 0]].map(([id, name, tint]) => (name ? { id, name, tint } : kindOf(id)));
const part = (id) => (id === 'eating_out' || id === 'fun' ? 'out' : FOLD.some((k) => k.id === id) ? id : 'rest');
const folded = (list) => { const o = {}; for (const [k, v] of Object.entries(byKind(list))) o[part(k)] = (o[part(k)] ?? 0) + v; return o; };
const sureIn = (b, from, to2) => b.list.filter((x) => x.sure && x.on >= from && x.on <= to2);

/** The running total: whether this one is ahead of the usual, and since when. */
export function Running({ b, m, p }) {
  const t = today(); const places = bins(p, t); const r = running(b, m, p, places); const name = p.unit === 'week' ? 'That week' : called(p, t); const was = r.was && cap(them(r.which, p));
  return html`<${Section} title="Running total" class="data-run"><${Runs} places=${places.map((x) => (p.unit === 'year' && x.going ? { ...x, full: `${x.full}, so far` } : x))} also=${(i) => (p.unit === 'year' && places[i].going && r.was ? `${was}, to the end of it, ${amountOf(m)(r.was[i])}` : undefined)} label=${`${m.name}, running total ${span(p)}`} figure=${amountOf(m)} axis=${axis(m)} series=${[{ name: p.going ? cap(p.unit === 'week' ? 'this week' : name) : name, tint: m.tint, values: r.mine }, ...(r.was ? [{ name: was, quiet: true, values: r.was }] : [])]} />
    ${r.was && r.which === 'usual' && html`<p class="t-s t-2">Usual is the average of the last ${r.n} finished ${p.unit}s.</p>`}
    <${AsTable} head=${[p.unit === 'year' ? 'Month' : 'Day', name, ...(r.was ? [was] : [])]} rows=${places.map((x, i) => [x.full, r.mine[i] === null ? '-' : amountOf(m)(r.mine[i]), ...(r.was ? [amountOf(m)(r.was[i])] : [])])} /><//>`;
}

/** The last twelve side by side. Pressing one goes to it. */
function Twelve({ b, m, p }) {
  // Of years, only whole ones and this one: two months of the first would
  // look like a very quiet year.
  const list = twelve(p).filter((q) => p.unit !== 'year' || q.going || (during(b, m, q).n >= 292)); const at = list.findIndex((q) => q.name === p.name); const f = amountOf(m); const got = list.map((q) => during(b, m, q)); const unit = p.unit;
  const kinds = kindsOf(b, m); const parts = (q) => partsOf(b, m, q); const c = compare(b, m, p, 'usual');
  if (list.length < (p.unit === 'year' ? 3 : 2)) return null; const title = list.length === 12 && unit !== 'year' ? `The last twelve ${unit}s` : `Each ${unit}`;
  const table = html`<${AsTable} head=${[cap(unit), m.name, 'Days recorded']} rows=${list.map((q, i) => [full(q), f(got[i].value), `${got[i].n} of ${got[i].of}`]).reverse()} />`;
  if (m.mode === 'mean') { const out = m.id === 'warmth' ? list.map((q) => over(b, { id: 'outdoors', mode: 'mean' }, q.from, q.upto).value) : null; const drawn = [{ name: out ? 'Indoors' : m.name, tint: m.tint, values: got.map((g) => g.value) }, ...(out?.some((v) => v !== null) ? [{ name: 'Outdoors', quiet: true, values: out }] : [])]; return html`<${Section} title=${title}><${Runs} places=${list.map((q) => ({ label: short(q), full: full(q) }))} series=${drawn} at=${at} floor=${null} figure=${f} axis=${axis(m)} label=${`${m.name}, ${title.toLowerCase()}`} />${table}<//>`; }
  return html`<${Section} title=${title}><${Columns} steady=${kinds.length === 1} whole=${counted(m)} cols=${list.map((q) => ({ key: q.name, label: short(q), full: `${full(q)}${q.going ? ', so far' : ''}`, parts: parts(q), going: q.going }))} kinds=${kinds} figure=${f} axis=${axis(m)} at=${at} onPick=${(i) => to(list[i])} usual=${c.which && m.better && !p.going ? { value: c.was, name: 'Usual' } : null} label=${`${m.name}, ${title.toLowerCase()}. Pressing one goes to it`} />${table}<//>`;
}
const counted = (m) => m.id === 'jobs' || m.id === 'meals';
/** What a column of it is made of. */
const kindsOf = (b, m) => (m.all ? FOLD.filter((k) => m.id === 'spend' || k.id !== 'bills') : m.id === 'energy' ? b.priced.map((x) => ({ id: x, name: FUELS[x].name, tint: FUELS[x].tint })) : [{ id: m.id, name: m.name, tint: m.tint }]);
const mineIn = (m) => (x) => m.id === 'spend' || (m.id === 'apart' ? x.kind !== 'bills' : x.kind === m.id);
const partsOf = (b, m, q) => (m.all ? folded(sureIn(b, q.from, q.upto).filter(mineIn(m))) : m.id === 'energy' ? costs(b, q) : { [m.id]: over(b, m, q.from, q.upto).value ?? 0 });
/** Pounds by fuel, over the days every fuel was read. */
function costs(b, q) { const o = {}; for (let i = Math.max(0, b.at(q.from)); i <= Math.min(b.n - 1, b.at(q.upto)); i++) if (b.costs[i]) for (const f of b.priced) o[f] = (o[f] ?? 0) + b.costs[i][f]; return o; }

/** A year, a month at a time, with the year before marked across it. */
function Months({ b, m, p }) {
  const [pick, setPick] = useState(null); const t = today(); const places = bins(p, t); const old = yearBefore(p, t); const f = amountOf(m); const was = bins(old, t).map((x) => { const r = over(b, m, x.from, x.to); return r.n >= r.of * 0.8 ? r.value : null; }); const each = places.map((x) => (x.ahead ? null : over(b, m, x.from, x.to < t ? x.to : t).value)); const had = was.some((v) => v !== null); if (!had && each.filter((v) => v !== null).length < 2) return null; const newest = Math.max(0, places.findLastIndex((x) => !x.ahead)); const on = pick !== null && !places[pick].ahead ? pick : newest; const onPick = setPick;
  const named = places.map((x) => (x.going ? { ...x, full: `${x.full}, so far` } : x)); const table = html`<${AsTable} head=${['Month', p.name, ...(had ? [old.name] : [])]} rows=${named.map((x, i) => [x.full, x.ahead ? '-' : f(each[i]), ...(had ? [f(was[i])] : [])])} />`;
  return html`<${Section} title="Month by month">${m.mode === 'mean' ? html`<${Runs} places=${named} series=${[{ name: p.name, tint: m.tint, values: each }, ...(had ? [{ name: old.name, quiet: true, values: was }] : [])]} floor=${null} figure=${f} axis=${axis(m)} onPick=${onPick} label=${`${m.name}, month by month`} />`
    : html`<${Columns} cols=${named.map((x) => ({ ...x, parts: x.ahead ? {} : partsOf(b, m, { from: x.from, upto: x.to < t ? x.to : t }) }))} whole=${counted(m)} kinds=${kindsOf(b, m)} ghost=${had ? was : null} ghostName=${`In ${old.name}`} figure=${f} axis=${axis(m)} onPick=${onPick} label=${`${m.name}, month by month`} />`}
    <${Button} small icon="right" onClick=${() => setQuery({ by: null, at: places[on].going ? null : places[on].key })}>${`Open ${MONTHS[+places[on].key.slice(5) - 1]}`}<//>${table}<//>`;
}
/** This one, a day at a time. */
function Inside({ b, m, p }) {
  const t = today(); const places = bins(p, t); const f = amountOf(m); const each = places.map((x) => (x.ahead ? null : over(b, m, x.from, x.to < t ? x.to : t).value)); if (each.filter((v) => v !== null).length < 2) return null;
  const title = 'Day by day'; const table = html`<${AsTable} head=${['Day', m.name]} rows=${places.map((x, i) => [x.full, x.ahead ? '-' : f(each[i])])} />`;
  if (m.mode === 'mean') { const out = m.id === 'warmth' ? places.map((x) => (x.ahead ? null : over(b, { id: 'outdoors', mode: 'mean' }, x.from, x.to).value)) : null; return html`<${Section} title=${title}><${Runs} places=${places} series=${[{ name: out ? 'Indoors' : m.name, tint: m.tint, values: each }, ...(out?.some((v) => v !== null) ? [{ name: 'Outdoors', quiet: true, values: out }] : [])]} floor=${null} figure=${f} axis=${axis(m)} label=${`${m.name}, ${title.toLowerCase()}`} />${table}<//>`; }
  const c = compare(b, m, p); const usual = c.which && m.group === 'use' ? { value: c.was / c.days, name: `A day, ${c.which === 'usual' ? 'as usual' : them(c.which, p)}` } : null;
  return html`<${Section} title=${title}><${Columns} cols=${places.map((x, i) => ({ ...x, none: !x.ahead && each[i] === null, parts: partsOf(b, m, { from: x.from, upto: x.to }) }))} whole=${counted(m)} kinds=${kindsOf(b, m)} usual=${usual} figure=${f} axis=${axis(m)} label=${`${m.name}, ${title.toLowerCase()}, ${called(p, t)}`} />${table}<//>`;
}

/** Set against each fair thing it can be. */
function Beside({ b, m, p }) {
  const f = amountOf(m); const names = { usual: 'Usual', before: null, year: null }; const all = ['usual', 'before', 'year'].map((w) => [w, compare(b, m, p, w)]).filter(([w, c]) => c.which && !(p.unit === 'year' && w === 'before')); if (m.id === 'bills' && p.unit === 'week') return null; const lines = m.season && all.some(([w]) => w === 'year') ? all.filter(([w]) => w !== 'usual') : all; if (!lines.length) return null;
  return html`<${Section} title="Set against" note=${p.going ? `As far as ${say.day(lines[0][1].upto)}, day for day.` : null}><div class="ranks">${lines.map(([w, c]) => html`<div class="rank" key=${w}><span class="rank__name">${names[w] ?? cap(them(w, p))}</span><span class="rank__fig">${f(c.was)}</span><span class=${`rank__was ${good(m, c) === true ? 't-ok' : good(m, c) === false ? 't-warn' : ''}`}>${plainly(m, c, p)}${w === 'usual' ? `, over ${c.n} ${p.unit}s` : ''}</span></div>`)}</div><//>`;
}

/** Why a fuel cost what it did: price, weather and use, in pounds. */
function Because({ b, m, p }) {
  const c = compare(b, m, p); const w = why(b, m.id, p, c); if (!w) return null; const o = them(c.which, p); const bit = (name, v, sub) => (Math.abs(v) < 0.5 ? null : { name, v, sub }); const now = rateOn(b.rates, m.id, c.upto); const was = rateOn(b.rates, m.id, c.them.at(-1).p.upto); const per = m.id === 'water' ? 1000 : 1; const pence = (r) => `${(r.unit * per * 100).toFixed(m.id === 'water' ? 0 : 1)}p`; const what = m.id === 'water' ? 'a thousand litres' : 'a kWh';
  const list = [bit('Price', w.price, now && was && now.unit !== was.unit ? `${pence(now)} ${what}, was ${pence(was)}` : 'The standing charge'), bit('Weather', w.weather, w.colder ? 'It was colder' : 'It was milder'), bit('How much was used', w.use, w.use > 0 ? 'More than the weather asks for' : 'Less than the weather asks for')].filter(Boolean); if (m.id !== 'gas') { const u = list.find((x) => x.name === 'How much was used'); if (u) u.sub = w.use > 0 ? 'More of it' : 'Less of it'; }
  const same = Math.abs(w.by) < 1; return html`<${Section} title="What it cost" note=${`${say.pounds(w.was + w.by, true)} up to ${say.date(c.upto)}, ${same ? 'about the same as' : `${say.pounds(Math.abs(w.by), true)} ${w.by > 0 ? 'more' : 'less'} than`} ${o}.`}>${list.length ? html`<div class="ranks">${list.sort((a, z) => Math.abs(z.v) - Math.abs(a.v)).map((x) => html`<div class="rank" key=${x.name}><span class="rank__name">${x.name}</span><span class=${`rank__fig ${x.v > 0 ? 't-warn' : 't-ok'}`}>${say.pounds(Math.abs(x.v), true)} ${x.v > 0 ? 'more' : 'less'}</span><span class="rank__was">${x.sub}</span></div>`)}</div>` : null}<//>`;
}

/** Gas against cold: whether the house got easier to warm. */
function Cold({ b, p }) {
  const s = b.cold; if (!s || s.fits < 0.3) return null; const inside = (d) => d.on >= p.from && d.on <= p.upto; const points = b.used.filter((d) => d.gas !== null && d.cold !== null && d.on < b.today && !d.spread.includes('gas')).slice(-400).map((d) => ({ x: d.cold, y: d.gas, now: inside(d), full: say.day(d.on, true) })); if (points.length < 20) return null; const unit = rateOn(b.rates, 'gas', b.today)?.unit;
  return html`<${Section} title="Gas and the cold" note=${`Each degree colder outside takes about ${s.slope.toFixed(1)} kWh more a day${unit ? `, ${say.pounds(s.slope * unit, true)}` : ''}. Hot water and cooking take about ${Math.round(s.base)} kWh whatever the weather.`}><${Against} points=${points} line=${{ slope: s.slope, base: s.base, words: `${s.slope.toFixed(1)} kWh a degree` }} x=${{ name: 'degrees below 15.5 outside', unit: 'degrees colder', digits: 1 }} y=${{ name: 'gas in a day, kWh', unit: 'kWh', digits: 0 }} tint="heat" nowName=${called(p, b.today)} wasName="Before that" label="Gas used each day against how cold it was" />
    <p class="t-s t-2">When the house is better insulated the dots fall below the line.</p><//>`;
}

/** Thirteen months, a square a day. */
function Year({ b, m }) {
  const list = calendar(b, m); const got = list.flatMap((r) => r.cells).filter((v) => Number.isFinite(v)); if (got.length < 60) return null; const name = (r, d) => `${d + 1} ${MONTHS[+r.key.slice(5) - 1]}`; const f = amountOf(m);
  return html`<${Section} title="A year, day by day"><${Grid} rows=${list.map((r) => ({ key: r.key, label: MONTHS[+r.key.slice(5) - 1].slice(0, 3), cells: r.cells }))} heads=${Array.from({ length: 31 }, (_, i) => i + 1)} every=${7} tint=${m.tint} figure=${f} name=${name} label=${`${m.name}, each day for a year`} />
    <${AsTable} head=${['Day', m.name]} rows=${list.flatMap((r) => r.cells.map((v, d) => (v === undefined ? null : [name(r, d), f(v)]))).filter(Boolean).reverse()} /><//>`;
}

const moveWords = () => (now, was) => (was === undefined || was === null ? '' : Math.abs(now - was) < 1 ? 'As usual' : was < 0.5 ? 'Nothing usually' : `${round(now - was)} ${now > was ? 'more' : 'less'} than usual`);
/** What it is made of, by whatever is known of it. */
function MadeOf({ b, m, p, to: open }) {
  const f = amountOf(m);
  if (m.all) { const mine = sureIn(b, p.from, p.upto).filter(mineIn(m)); const o = byKind(mine); if (!mine.length) return null; const list = Object.entries(o).map(([k, value]) => { const x = compare(b, measure(k), p, 'usual'); return { key: k, name: kindOf(k).name, tint: kindOf(k).tint, value, was: x.which ? x.was : null, href: open(k) }; }).sort((x, y) => y.value - x.value); return html`<${Section} title="What it went on" note=${list.some((x) => x.was) ? 'The upright mark is what is usual.' : null}><${Ranks} rows=${list} figure=${f} change=${moveWords(f)} label="What it went on" /><//>`; }
  if (m.id === 'electricity') { const u = byUse(b, p.from, p.upto); if (!u.list.length) return null; const all = u.list.reduce((a, x) => a + x.value, 0); const top = u.list.filter((x) => x.name !== 'Everything else').slice(0, 9); const rest = all - top.reduce((a, x) => a + x.value, 0); const r = rateOn(b.rates, 'electricity', p.upto); return html`<${Section} title="What used it" note=${u.n < during(b, m, p).n ? `Known for ${u.n} of the days.` : null}><${Ranks} rows=${[...top, { name: 'Everything else', value: rest }].map((x) => ({ key: x.name, name: x.name, value: x.value, tint: x.name === 'Everything else' ? 0 : 'power' }))} figure=${f} change=${(v) => `${Math.round((v / all) * 100)}%${r ? `, ${say.pounds(v * r.unit, true)}` : ''}`} label="What used it" /><//>`; }
  if (m.id === 'energy') { const o = costs(b, p); return html`<${Section} title="Which of them"><${Ranks} rows=${b.priced.map((x) => { const r = rateOn(b.rates, x, p.upto); return { key: x, name: FUELS[x].name, tint: FUELS[x].tint, value: o[x] ?? 0, href: open(x), r, x }; })} figure=${(v) => say.pounds(v, true)} change=${(v, _, row) => `${(row.r.unit * (row.x === 'water' ? 1000 : 1) * 100).toFixed(row.x === 'water' ? 0 : 1)}p ${row.x === 'water' ? 'a thousand litres' : 'a kWh'}, and ${Math.round(row.r.standing * 100)}p a day whatever is used`} label="Cost by fuel" /><//>`; }
  if (m.id === 'jobs') { const mine = b.done.filter((l) => l.done_on >= p.from && l.done_on <= p.upto); if (!mine.length) return null; const who = members.value.map((x) => ({ key: x.id, name: x.name, value: mine.filter((l) => l.done_by === x.id).length, tint: 0 })).filter((x) => x.value); const by = new Map(); for (const l of mine) by.set(l.chore_id, (by.get(l.chore_id) ?? 0) + 1); const most = [...by].map(([k, value]) => ({ key: k, name: byId('chores', k)?.title ?? 'A job since put away', value, tint: 'clean', href: byId('chores', k) ? link('chores', k) : null })).sort((x, y) => y.value - x.value).slice(0, 8); return html`${who.length > 1 && html`<${Section} title="Between you"><${Ranks} rows=${who} figure=${f} label="Who did them" /><//>`}<${Section} title="Done most"><${Ranks} rows=${most} figure=${(v) => cap(times(v))} label="Done most" /><//>`; }
  if (m.id === 'meals') { const mine = b.ate.filter((l) => l.on_date >= p.from && l.on_date <= p.upto); if (!mine.length) return null; const by = new Map(); for (const l of mine) { const k = l.recipe_id ?? l.label; by.set(k, (by.get(k) ?? 0) + 1); } const who = members.value.map((x) => ({ key: x.id, name: x.name, value: mine.filter((l) => l.cook === x.id).length, tint: 0 })).filter((x) => x.value); const most = [...by].map(([k, value]) => ({ key: k, name: byId('recipes', k)?.name ?? String(k), value, tint: 2, href: byId('recipes', k) ? link('recipes', k) : null })).sort((x, y) => y.value - x.value).slice(0, 8); return html`${who.length > 1 && html`<${Section} title="Between you"><${Ranks} rows=${who} figure=${f} label="Who cooked" /><//>`}<${Section} title="Cooked most"><${Ranks} rows=${most} figure=${(v) => cap(times(v))} label="Cooked most" /><//>`; }
  return null;
}

function Money({ b, m, p, add }) {
  const mine = b.list.filter((x) => mineIn(m)(x) && x.on >= p.from && x.on <= p.upto); const [all, setAll] = useState(false); if (!mine.length) return null; const shops = byShop(mine.filter((x) => x.sure)).filter((x) => x.value > 0); const few = 8; const works = b.works.filter((w) => w.spent_on >= p.from && w.spent_on <= p.upto).reduce((a, w) => a + w.amount, 0);
  return html`${shops.length > 1 && html`<${Section} title="Who was paid"><${Ranks} rows=${shops.slice(0, 8).map((x) => ({ key: x.name, name: x.name, value: x.value, tint: m.all ? 0 : m.tint, n: x.n, href: link('data', 'payments') + `?q=${encodeURIComponent(x.name)}` }))} figure=${amountOf(m)} change=${(_, __, x) => cap(times(x.n))} label="Who was paid" /><//>`}
    <${Section} title=${mine.length === 1 ? 'One payment' : `${mine.length} payments`} side=${add && html`<${Button} small icon="plus" onClick=${() => add('spend')}>Payment<//>`}><${Paid} list=${all ? mine : mine.slice(0, few)} />
      <div class="flow gap-t">${mine.length > few && html`<${Button} aria-expanded=${all ? 'true' : 'false'} onClick=${() => setAll(!all)}>${all ? 'Show fewer' : `Show all ${mine.length}`}<//>`}<${Button} href=${link('data', 'payments')}>Find a payment<//><${Button} href=${link('data', 'statement')}>Bring in a statement<//></div>
      ${m.all && html`<p class="t-s t-2 gap-t">A present somebody is keeping from you is never counted here.${works > 0 ? html` Work on the house, ${say.pounds(works)}, is <a href="#/money">in Money</a>.` : ''}</p>`}<//>`;
}

/** The meters behind it, for a house whose readings are typed. */
function Readings({ m, add }) {
  const [open, setOpen] = useState(null); const mine = [...reads(rows('readings'), m.id)].reverse(); if (!mine.length && !add) return null; const [all, setAll] = useState(false);
  return html`<${Section} title="Meter readings" side=${add && html`<${Button} small icon="plus" onClick=${() => add('readings')}>Reading<//>`}>${mine.length ? html`<${Schedule}>${mine.slice(0, all ? undefined : 3).map((r) => html`<${Row} key=${r.id} title=${`${r.value.toLocaleString('en-GB')} ${r.unit === 'm3' ? 'cubic metres' : r.unit === 'ft3' ? 'hundreds of cubic feet' : 'kWh'}`} sub=${[say.day(r.on_date, true), r.estimated && 'estimated', r.new_meter && 'new meter'].filter(Boolean).join(', ')} onOpen=${mayEdit() ? () => setOpen(r) : null} />`)}<//>${mine.length > 3 && html`<${Button} small kind="quiet" onClick=${() => setAll(!all)}>${all ? 'Show fewer' : `Show all ${mine.length}`}<//>`}` : html`<p class="t-2">None typed. The house reads this meter itself.</p>`}
    ${open && html`<${EditSheet} list="readings" row=${open} onClose=${() => setOpen(null)} />`}<//>`;
}

const SEE = { electricity: ['energy', 'Energy and water, now'], gas: ['energy', 'Energy and water, now'], water: ['energy', 'Energy and water, now'], energy: ['energy', 'Energy and water, now'], internet: ['network', 'Network'], warmth: ['climate', 'Warmth and air'], damp: ['climate', 'Warmth and air'], jobs: ['chores', 'Jobs'], meals: ['recipes', 'Recipes'], bills: ['bills', 'Bills'], groceries: ['shopping', 'Shopping'], presents: ['occasions', 'Birthdays and cards'], works: ['money', 'Money'], home: ['buying', 'Buying for the house'] };
export function Detail({ b, m, p, to: open, add, titled, said: already }) {
  const got = during(b, m, p); const c = compare(b, m, p); const words = m.id === 'bills' && p.unit === 'week' ? 'Bills fall on their own days, so one week is not set against another' : c.which ? said(m, c, p) : monthly(m, got, p) || said(m, c, p); const g = good(m, c); const fuel = ['electricity', 'gas', 'water'].includes(m.id); const see = SEE[m.id]; const head = titled && html`<h2 class="data-title">${m.title ?? m.name}</h2>`;
  const facts = m.money && m.group === 'spend' ? b.list.filter(mineIn(m)).map((x) => [x.on, x.amount, x.shop ?? '', x.what, kindOf(x.kind).name, x.is === 'paid' ? 'paid' : 'due']) : b.line[m.id].map((v, i) => [b.used[i].on, v === null ? '' : Math.round(v * 1000) / 1000]).filter((r) => r[1] !== ''); const csv = () => save(`${m.id}.csv`, [m.money && m.group === 'spend' ? ['date', 'pounds', 'paid to', 'what', 'sort', 'state'] : ['date', m.money ? 'pounds' : m.unit], ...facts]);
  if (got.value === null) return html`${head}<p class="data-big">Not known</p><p class="t-2">Nothing was recorded ${span(p).replace('so far ', '')}.</p><${Twelve} b=${b} m=${m} p=${p} />${fuel && html`<${Readings} m=${m} add=${add} />`}`;
  return html`${head}${!already && html`<div class="data-answer"><p class="data-big">${bare(m, got.value)}${unitOf(m, got.value) && html`<small> ${unitOf(m, got.value)}</small>`} <small>${m.mode === 'mean' ? `on average ${span(p).replace('so far ', '')}` : span(p)}</small></p><p class=${g === true ? 't-ok' : g === false ? 't-warn' : ''}>${words}${words && c.which && p.going && !/same/.test(words) ? ` by ${say.date(c.upto)}` : ''}${words && '.'}</p>${got.n < got.of && m.group !== 'spend' && html`<p class="t-s t-2">${got.n} of ${got.of} days recorded.</p>`}</div>`}
    ${m.all && html`<${Running} b=${b} m=${m} p=${p} />`}${p.unit === 'year' && html`<${Months} b=${b} m=${m} p=${p} />`}<${Twelve} b=${b} m=${m} p=${p} />
    ${m.all && html`<${MadeOf} b=${b} m=${m} p=${p} to=${open} />`}${m.group !== 'spend' && p.unit !== 'year' && html`<${Inside} b=${b} m=${m} p=${p} />`}
    ${fuel && b.priced.includes(m.id) && html`<${Because} b=${b} m=${m} p=${p} />`}${!m.all && html`<${MadeOf} b=${b} m=${m} p=${p} to=${open} />`}<${Beside} b=${b} m=${m} p=${p} />
    ${m.group === 'spend' && html`<${Money} b=${b} m=${m} p=${p} add=${add} />`}${m.id === 'gas' && html`<${Cold} b=${b} p=${p} />`}${['electricity', 'gas', 'water', 'warmth', 'jobs', 'spend', 'apart'].includes(m.id) && html`<${Year} b=${b} m=${m} />`}
    ${fuel && html`<${Readings} m=${m} add=${add} />`}<div class="flow gap-t data-foot">${see && html`<${Button} href=${link(see[0])} icon="right">${see[1]}<//>`}<${Button} icon="take" onClick=${csv}>Save as a spreadsheet<//></div>`;
}
