// next.js - which house next, and what to do about it this week. One
// house said first, with why; then every house being chased, on one
// price scale, as a list or side by side.
import { html } from '../../vendor/ui.js';
import { Section, Schedule, Row, Segmented } from '../../ui/kit.js';
import { AsTable } from '../../ui/charts.js';
import { setQuery } from '../../shell/router.js';
import { FILTERS } from '../../engine/road-ahead/page/state.js';
import { chased, leader, priceOf, scaleFor, runIn, thisWeek, k, gap, day, short, daysBetween, plural, DEPENDS } from './help.js';
import { Sketch, PriceLine, Scale, Key, Mark, Room, Rests, RunIn, DateMark, to } from './parts.js';
import { homeOf, waitsOn } from './links.js';
import { SideBySide } from './side.js';

const soon = (n) => (n < 0 ? `${plural(-n, 'day')} late` : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`);

function Lead({ w, list, today, q }) {
  const { lead, clear, before } = leader(list); const { x } = lead; const p = priceOf(x); const run = runIn(w.data.pipeline, x.row.code, today); const check = x.row.next_checks?.[0]; const scale = scaleFor(list.map((s) => priceOf(s.x))); const cash = x.now?.cash_left;
  return html`<section class="road-lead" aria-label="Which house next"><div class="road-lead__top"><div><p class="road-lead__say">${clear ? 'The one to chase' : !lead.stops.length ? 'First on the list' : `None of the ${list.length} can go ahead as things are. The nearest is`}</p><h2 class="road-lead__name"><a href=${to(q, x.row.code)}>${x.row.name}</a></h2><p class="t-2">${x.row.property_type}</p></div><${Sketch} row=${x.row} /></div>
    <p class="road-lead__why">${clear ? html`Likely to go for ${gap(p.room)} less than ${p.yours ? 'your' : 'its'} limit. The money says ${x.now.grade.replace(/ \(.*/, '').toLowerCase()}, with ${cash > 0 ? `${k(cash)} left` : 'nothing left'} after buying.` : `${lead.stops.map((s) => s.text).join('. ') || 'No figures have been worked out for it yet'}.`}</p>
    ${x.now && html`<div class="road-three"><div><${Mark} is="guide">${p.guide?.kind ?? 'Guide'}<//><b>${k(p.guide?.at)}</b></div><div><${Mark} is="likely">Likely<//><b>${k(p.likely)}</b></div><div><${Mark} is="limit">${p.yours ? 'Your limit' : 'Limit'}<//><b>${k(p.limit)}</b></div></div><${PriceLine} p=${p} scale=${scale} /><${Rests} on=${DEPENDS.verdict} labels=${w.labels} own=${[x.row]} href=${to(q, x.row.code, { tab: 'money', see: 'rests' })} />`}
    <div class="road-do"><h3>${run?.next ? soon(daysBetween(today, run.next.due_on)) : 'Next'}</h3><p>${run?.next ? run.next.label : check ? `${check}. No date set.` : 'No step is written down for it.'}</p>${run && html`<${RunIn} run=${run} today=${today} />`}</div>
    ${before.length > 0 && html`<p class="road-before">Put ahead of ${before.map((b, i) => html`${i ? '; ' : ''}<a href=${to(q, b.code)}>${short(b.name)}</a>, ${b.stops[0].text.charAt(0).toLowerCase()}${b.stops[0].text.slice(1)}`)}.</p>`}</section>`;
}

function Shortlist({ w, list, q, today }) {
  const prices = list.map((s) => priceOf(s.x)); const scale = scaleFor(prices); const side = q.view === 'side' && list.length > 1;
  return html`<${Section} title="Being chased" side=${list.length > 1 && html`<${Segmented} label="How to show them" value=${side ? 'side' : 'list'} options=${[{ id: 'list', label: 'List' }, { id: 'side', label: 'Side by side' }]} onChange=${(v) => setQuery({ view: v === 'side' ? 'side' : null, with: null })} />`}>
    ${side ? html`<${SideBySide} w=${w} list=${list.map((s) => s.x)} q=${q} today=${today} />` : html`<div class="road-list" role="list">${list.map((s, i) => html`<article class="road-item" role="listitem" key=${s.code}><${Sketch} row=${s.x.row} small /><div class="road-item__body"><h3><a class="row__open" href=${to(q, s.code)}>${s.name}</a></h3><p>${s.sale || s.description}</p></div><${Room} p=${prices[i]} />
      <div class="road-item__line"><${PriceLine} p=${prices[i]} scale=${scale} /></div>${s.stops.length > 0 && html`<p class="road-item__stop">${s.stops.map((x) => x.text).join('. ')}</p>`}</article>`)}${scale && html`<div class="road-item road-item--scale"><${Scale} scale=${scale} /></div>`}</div>
      <${Key} /><${AsTable} head=${['', 'Guide or asking', 'Likely', 'Limit', 'Room']} rows=${list.map((s, i) => [s.name, k(prices[i].guide?.at), k(prices[i].likely), `${k(prices[i].limit)}${prices[i].yours ? ', yours' : ''}`, prices[i].room === null ? 'Not known' : `${prices[i].room < 0 ? '-' : ''}${gap(prices[i].room)}`])} />`}<//>`;
}

export function Next({ w, q, today }) {
  const list = chased(w, today); const week = thisWeek(w.data, today); const live = w.data.register.filter(FILTERS[0].test).length; const review = w.data.register.filter((r) => r.status === 'unreviewed').length; const at = (i) => { const d = waitsOn(i.title, w.data.decisions); return i.lots.length === 1 ? to(q, i.lots[0].code) : d ? to(q, null, homeOf('decision', d.code).more) : i.diary ? null : to(q, null, { tab: 'auctions' }); };
  return html`<div class="cols cols--main"><div>${list.length ? html`<${Lead} w=${w} list=${list} today=${today} q=${q} /><${Shortlist} w=${w} list=${list} q=${q} today=${today} />` : html`<p class="empty">No house is being chased just now.${live ? html` <a href=${to(q, null, { tab: 'houses' })}>${plural(live, 'house')} on the watch list</a>.` : ''}</p>`}</div>
    <div><${Section} title=${week.soon.length ? 'This week' : 'Coming up'}>${week.soon.length || week.then ? html`<${Schedule}>${(week.soon.length ? week.soon : [week.then]).map((i) => html`<${Row} key=${`${i.on}${i.title}${i.sub}`} lead=${html`<${DateMark} on=${i.on} />`} title=${i.title} sub=${i.sub} href=${at(i)} />`)}<//>${week.soon.length > 0 && week.then && html`<p class="t-s t-2 gap-t">Then ${week.then.title.charAt(0).toLowerCase()}${week.then.title.slice(1)}, ${day(week.then.on, today)}.</p>`}` : html`<p class="t-2">Nothing has a date.</p>`}<//>
      ${review > 0 && html`<${Section} title="Not looked at yet"><${Schedule}><${Row} icon="eye" title=${plural(review, 'house')} sub="Waiting for a yes or a no" href=${to(q, null, { tab: 'houses', f: 'unreviewed' })} /><//><//>`}</div></div>`;
}
