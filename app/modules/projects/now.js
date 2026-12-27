// now.js - what could be done today, what is in the way, and the clear
// days that would take the bigger jobs.
import { html } from '../../vendor/ui.js';
import { Section, Schedule, Row, Segmented, Button, Icon } from '../../ui/kit.js';
import { link, setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { today } from '../../data/store.js';
import { diary } from '../../data/diary.js';
import { mode } from '../../data/session.js';
import { home } from '../../home/runtime.js';
import { dayWeather } from '../../sim/weather.js';
import { fitDays, goodDays, notInDiary } from '../../domain/dates.js';
import { daysBetween } from '../../kernel/time.js';
import { upcoming } from '../../engine/diary.js';
import { doable, stuck, holdingUp, isOpen, readyWord } from '../../home/plans/plan.js';
import { listed, plural } from '../../home/plans/which-house.js';
import { haveKeys } from '../../home/plans/stage.js';
import { Job, Few, howLong, whose, where } from '../../home/plans/parts.js';
import { NotSorted } from './first.js';

/** What to start with on the day the house is theirs. How long there is
 *  today, and the days that are clear, wait until then. */
function OnceOurs({ d }) {
  const list = doable(d.work_item_readiness, d.items, { minutes: 2400 });
  return html`<${Section} title="First, once it is yours" note="These wait for nothing but the keys.">${list.length ? html`<${Few} label="First, once it is yours" list=${list} show=${5} row=${(i) => html`<${Job} key=${i.id} i=${i} />`} />` : html`<p class="empty">Nothing can start on the first day: each job waits for another, or for something to be bought.</p>`}<//>`;
}

const TIMES = [{ id: '30', label: '30 min' }, { id: '120', label: '2 hours' }, { id: '480', label: 'A day' }];

function Today({ d, q }) {
  const minutes = TIMES.some((t) => t.id === q.time) ? q.time : '120'; const list = doable(d.work_item_readiness, d.items, { minutes: +minutes, setting: q.dry ? 'indoor' : null }); const [first, ...rest] = list;
  return html`<${Section} title="Today" side=${html`<${Segmented} label="How long there is" options=${TIMES} value=${minutes} onChange=${(v) => setQuery({ time: v === '120' ? null : v })} />`}>
    ${first ? html`<a class="projects-first" href=${link('projects', first.id)}><b>${first.title}</b><span>${where(first, howLong(first) ?? 'Nobody has timed it', whose(first))}</span></a>${rest.length > 0 && html`<${Few} label="Also possible" list=${rest} show=${5} row=${(i) => html`<${Job} key=${i.id} i=${i} />`} />`}` : html`<p class="empty">Nothing is ready that fits${q.dry ? ' indoors' : ''}.</p>`}
    <div class="projects-more projects-dry"><${Button} small pressed=${q.dry ? 'true' : 'false'} onClick=${() => setQuery({ dry: q.dry ? null : '1' })}>Indoors only<//></div><//>`;
}

function Stuck({ d }) {
  const list = stuck(d.work_item_readiness, d.items, d.knowledge_links); const by = new Map(d.work_item_readiness.map((r) => [r.id, r])); const holds = holdingUp(list, d.work_item_readiness, d.items, d.knowledge_links); const stopped = list.filter((s) => s.job.readiness === 'blocked'); const kind = new Map(d.items.map((i) => [i.id, i.kind])); const broke = d.work_item_readiness.filter((r) => r.readiness === 'waiting_on_money'); const buys = broke.filter((r) => kind.get(r.id) === 'purchase').length;
  const money = [broke.length - buys ? plural(broke.length - buys, 'job') : null, buys ? plural(buys, 'thing to buy', 'things to buy') : null].filter(Boolean).join(', '); const names = (jobs) => (jobs.length > 2 ? `${jobs[0].title}, then ${jobs.length - 1} more` : jobs.map((j) => j.title).join(', '));
  const all = [...stopped.map((s) => html`<${Row} key=${s.job.id} title=${s.job.title} sub=${s.job.summary ?? 'No reason written down'} href=${link('projects', s.job.id)} end=${html`<small>Stopped</small>`} />`), ...holds.map((h) => html`<${Row} key=${h.item.id} title=${h.item.title} sub=${`Holds up: ${names(h.holds)}`} href=${link('projects', h.item.id)} end=${html`<small class="projects-state">${h.item.kind === 'purchase' ? 'To buy' : h.can ? html`<span class="projects-can">Can start</span>` : readyWord(by.get(h.item.id)?.readiness)}</small>`} />`)];
  if (!all.length && !money) return null;
  return html`<${Section} title="In the way" side=${all.length > 0 && plural(list.length, 'job stuck', 'jobs stuck')}>${all.length ? html`<${Few} label="What is holding work up" list=${all} show=${5} row=${(x) => x} />` : html`<p class="empty">Nothing waits on anything else.</p>`}
    ${money && html`<${Schedule}><${Row} title="Waiting for money" sub=${money} href="#/money" end=${html`<${Icon} name="right" class="t-2" />`} /><//>`}<//>`;
}

/** The same sum as the Calendar, so the two cannot disagree. Nobody
 *  forecasts for a real house yet, so only the example has a sky. */
function ClearDays({ d }) {
  const events = diary(); const k = today(); const place = home.value?.house.place; const days = goodDays({ events, today: k, days: 366, weather: mode.value === 'example' ? (t) => dayWeather(t, place) : null }).slice(0, 30); const jobs = notInDiary(doable(d.work_item_readiness, d.items, { minutes: 2400 }), events, k); const plan = fitDays(days, jobs);
  if (!days.length) return html`<${Section} title="Clear days"><p class="empty">None in the next year.</p><//>`;
  return html`<${Section} title="Clear days" side=${html`<a href="#/calendar">Calendar</a>`}><div class="sched" role="list" aria-label="Clear days and what would fill them">${(plan.length ? plan : days.slice(0, 3).map((x) => ({ ...x, jobs: [], taking: 1 }))).map((x) => html`<div class="projects-day" role="listitem" key=${x.key}><p class="projects-day__name">${say.near(x.key)}${x.taking > 1 ? `, ${x.taking} days` : ''}<small>${Math.round(x.free)} h clear</small></p>${x.jobs.length ? x.jobs.map((j) => html`<a class="projects-day__job" key=${j.id} href=${link('projects', j.id)}><span>${j.title}</span><small>${j.setting === 'outdoor' ? 'outside, ' : ''}${say.minutes(j.duration_max_minutes ?? j.duration_min_minutes)}</small></a>`) : html`<p class="t-s t-2">Nothing ready to fill it</p>`}</div>`)}</div><//>`;
}

/** What is dated: the diary, and jobs with a day of their own. */
function Dates({ d }) {
  const k = today(); const own = d.items.filter((i) => isOpen(i) && i.execute_on && i.execute_on >= k).map((i) => ({ source: 'job', id: i.id, title: i.title, on_date: i.execute_on, days_until: daysBetween(k, i.execute_on), description: whose(i) }));
  const list = upcoming([...d.whats_next.map((w) => ({ ...w, days_until: w.on_date ? daysBetween(k, w.on_date) : w.days_until })), ...own]);
  if (!list.length) return null;
  return html`<${Section} title="Dates ahead"><${Few} label="Dates ahead" list=${list} show=${5} row=${(w) => html`<${Row} key=${`${w.source}${w.id}`} title=${w.title} sub=${[w.location ?? w.description, w.open_items ? plural(w.open_items, 'job hangs on it', 'jobs hang on it') : null].filter(Boolean).map((x) => x.replace(/[.]$/, '')).join(' \u00b7 ') || null} href=${w.source === 'job' ? link('projects', w.id) : null} end=${html`<span class="projects-when"><b>${say.date(w.on_date)}</b><small>${say.inDays(w.days_until)}</small></span>`} />`} /><//>`;
}

export function Now({ d, q }) {
  if (!listed(d)) return html`<${NotSorted} d=${d} />`; const keys = haveKeys(d);
  return html`<div class="cols cols--main"><div>${keys ? html`<${Today} d=${d} q=${q} />` : html`<${OnceOurs} d=${d} />`}<${Stuck} d=${d} /></div><div>${keys && html`<${ClearDays} d=${d} />`}<${Dates} d=${d} /></div></div>`;
}
