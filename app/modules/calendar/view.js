// Calendar: what is coming, the days that are clear for something big,
// and the month.
import { html, useMemo, useState } from '../../vendor/ui.js';
import { Page, Section, Schedule, Button, Segmented, styles } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { route, setQuery } from '../../shell/router.js';
import { rows, today } from '../../data/store.js';
import { mode } from '../../data/session.js';
import { bills } from '../../data/mine.js';
import { diary, diaryFor } from '../../data/diary.js';
import { now } from '../../data/now.js';
import { usePlans } from '../../data/plans.js';
import { home, minute } from '../../home/runtime.js';
import { goodDays, notInDiary, occasions } from '../../domain/dates.js';
import { coming } from '../../domain/bills.js';
import { dueOn } from '../../domain/chores.js';
import { arrivals, dinners, endings } from '../../domain/joined.js';
import { dayWeather } from '../../sim/weather.js';
import { daysBetween } from '../../kernel/time.js';
import { doable } from '../../home/plans/plan.js';
import { ahead, fitDays, runsOf, span, weeks, year } from './sums.js';
import { calendar, fileName, hand } from './ics.js';
import { Item, Quick } from './parts.js';
import { Clear, RunSheet } from './clear.js';
import { EventSheet, find } from './event.js';
import { Month } from './month.js';
import { Year } from './year.js';

await styles(import.meta.url);
const VIEWS = [{ id: 'next', label: 'Coming up' }, { id: 'clear', label: 'Clear days' }, { id: 'month', label: 'Month' }];

/** The date down the side, then what is on it. */
function Day({ d, k }) {
  const run = d.clear !== null ? { key: d.key, to: d.to } : null; const n = daysBetween(d.key, d.to) + 1;
  return html`<div class="calendar-ahead__day" data-today=${d.key === k ? '' : null}><h3><span>${d.key === k ? 'Today' : say.day(d.key).slice(0, 3)}</span><b>${+d.key.slice(8)}</b></h3><div class="calendar-ahead__what">${d.items.map((x) => html`<${Item} key=${x.id} x=${x} k=${d.key} />`)}
    ${!d.items.length && !run && html`<p class="calendar-clear">Nothing more today</p>`}${run && html`<button type="button" class="calendar-clear" onClick=${() => setQuery({ clear: d.key })}>${d.items.length ? `${Math.round(d.clear)} h clear` : n > 1 ? `Clear until ${say.weekday(d.to)}` : 'Clear'}</button>`}</div></div>`;
}
function Agenda({ list, k, more, all }) {
  let month = k.slice(0, 7);
  return html`<div class="calendar-ahead">${list.map((d) => { const m = d.key.slice(0, 7); const head = m !== month; month = m; return html`${head && html`<h3 class="calendar-ahead__month" key=${m}>${monthName(m)}</h3>`}<${Day} key=${d.key} d=${d} k=${k} />`; })}</div><div class="flow calendar-foot"><${Button} icon="down" onClick=${more}>Further ahead<//><${Button} kind="quiet" icon="out" onClick=${all}>Calendar file<//></div>`;
}
const monthName = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 1, 1)).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });

export default function Calendar() {
  void minute.value; const q = route.value.query; const k = today(); const [reach, setReach] = useState(21); const { data } = usePlans('house'); const h = home.value;
  const view = VIEWS.some((v) => v.id === q.view) ? q.view : 'next'; const events = diary().filter((e) => e.status !== 'cancelled'); const people = rows('people'); const place = h?.house.place;
  const who = useMemo(() => occasions({ people, occasions: rows('occasions'), today: k }), [people, rows('occasions'), k]);
  // Nobody forecasts for a real house yet, so only the example has a sky.
  const clear = useMemo(() => goodDays({ events, today: k, days: 366, weather: mode.value === 'example' ? (t) => dayWeather(t, place) : null }), [diary(), k, mode.value, place]);
  const jobs = useMemo(() => (data?.work_item_readiness ? notInDiary(doable(data.work_item_readiness, data.items, { minutes: 2400 }), events, k) : []), [data, diary(), k]);
  const plan = useMemo(() => fitDays(clear.slice(0, 30), jobs), [clear, jobs]); const months = useMemo(() => year(k, clear), [k, clear]);
  const chores = rows('chores').filter((c) => c.status === 'active' && c.every_days >= 28 && c.kind !== 'admin').map((chore) => ({ chore, on: dueOn(chore, rows('chore_logs'), k) })).filter(({ chore: c, on }) => !c.months?.length || c.months.includes(+on.slice(5, 7)));
  const arriving = arrivals(rows('orders'), k); const ending = endings(rows('records'));
  const lines = (t, days, from = 0, on = events) => ahead({ events: on, occasions: who, bills: coming(bills(), k, 400), jobs: chores, arriving, ending, dinner: days === 1 ? dinners(rows('meals'), rows('recipes')) : [], clear, today: t, now: from, days });
  const day = /^\d{4}-\d\d-\d\d$/.test(q.day ?? '') ? q.day : null; const month = /^\d{4}-\d\d$/.test(q.m ?? '') ? q.m : (day ?? k).slice(0, 7); const shown = day ?? k; const wide = weeks(month).flat(); const there = diaryFor(wide[0], wide.at(-1)).filter((e) => e.status !== 'cancelled'); const [on] = lines(shown, 1, shown === k ? now() : 0, there);
  const run = q.clear && runsOf(clear).find((r) => r.key <= q.clear && r.to >= q.clear); const event = q.event && find(q.event);
  const all = () => hand(calendar({ events: rows('events').filter((e) => e.status !== 'cancelled' && (e.repeats ? !e.repeats_until || e.repeats_until >= k : span(e).to >= k)), occasions: who, stamp: now() }), fileName('House and Home', now()));
  return html`<${Page} title="Calendar">
    <div class="calendar" data-view=${view}><div class="calendar-top"><${Quick} day=${view === 'month' ? day : null} placeholder=${view === 'month' && day ? `${say.near(day)}: dentist 3pm` : 'Dentist Tuesday 3pm'} done=${(key) => { if (view === 'month') setQuery({ day: key, m: null }); }} /><${Segmented} label="Show" options=${VIEWS} value=${view} onChange=${(v) => setQuery({ view: v === 'next' ? null : v })} /></div>
      <div class="calendar-line"><${Section} title="The year ahead" side="Gaps are clear days"><${Year} months=${months} chosen=${view === 'month' || q.m ? month : null} onMonth=${(m) => setQuery({ m, day: null, view: 'month' })} /><//></div>
      <div class="calendar-next"><${Section} title="Coming up"><${Agenda} list=${lines(k, reach, now())} k=${k} more=${() => setReach(reach + 30)} all=${all} /><//></div>
      <div class="calendar-side"><div class="calendar-free"><${Clear} days=${clear} plan=${plan} /></div>
        <div class="calendar-mon"><${Month} id=${month} today=${k} chosen=${shown} events=${there} occasions=${who} clear=${clear} onDay=${(d) => setQuery({ day: d, m: null })} onMonth=${(m) => setQuery({ m, day: null })}>
          ${(day || month === k.slice(0, 7)) && html`<div class="calendar-one"><h3>${say.near(shown)}</h3>${on?.items.length ? html`<${Schedule}>${on.items.map((x) => html`<${Item} key=${x.id} x=${x} k=${shown} />`)}<//>` : html`<p class="t-2">${shown < k ? 'Nothing kept' : 'Nothing in'}</p>`}</div>`}<//></div></div></div>
    ${event && html`<${EventSheet} key=${event.id} e=${event} onClose=${() => setQuery({ event: null })} />`}${run && !event && html`<${RunSheet} key=${run.key} run=${run} jobs=${jobs} onClose=${() => setQuery({ clear: null })} />`}<//>`;
}
