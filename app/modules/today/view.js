// Today: the house, what needs somebody, and what the day holds.
import { html } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, State, Tick, Icon, Who } from '../../ui/kit.js';
import { Drawing } from '../house/drawing.js';
import { go, link } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { roundFor, wanted } from '../../shell/lines.js';
import { rows, today } from '../../data/store.js';
import { now } from '../../data/now.js';
import { person } from '../../data/session.js';
import { home, caught, beat, minute, ourTroubles, pretend, ofKind, stateOf, activeNow } from '../../home/runtime.js';
import { open, scene } from '../../home/control.js';
import { says } from '../../home/ready.js';
import { doneJob, doneToday, tickGoal } from '../../home/acts.js';
import { nextEvent, occasions, goodDays, nextClear, onDay } from '../../domain/dates.js';
import { likely, cost } from '../../domain/shopping.js';
import { minutes as cookMinutes } from '../../domain/recipes.js';
import { coming } from '../../domain/bills.js';
import { wantsToday } from '../../domain/goals.js';
import { bills, goals } from '../../data/mine.js';
import { diary } from '../../data/diary.js';
import { days, whole, only } from '../../domain/energy.js';
import { sayWeather } from '../../sim/weather.js';
import { dateKey } from '../../kernel/time.js';
import { known } from '../../kernel/capabilities.js';

function Needs() {
  void minute.value; const t = ourTroubles(); if (!t.length) return null; const show = t.slice(0, 3);
  return html`<${Section} title="Needs you" class="needs"><${Schedule}>${show.map((x) => html`<${Row} key=${x.id} icon=${x.level === 'info' ? 'info' : 'alert'} tint=${x.level === 'alarm' ? 'alarm' : x.level === 'warn' ? 'warn' : null} title=${x.title} sub=${x.sub} onOpen=${x.device ? () => open(x.device.id) : null} />`)}${t.length > 3 && html`<${Row} title=${`${t.length - 3} more`} href="#/system" />`}<//><//>`;
}
function Scenes() { const h = home.value; const s = h?.house.scenes ?? []; const icon = { evening: 'lights', film: 'tv', bright: 'sun', night: 'moon', out: 'door' }; return html`<div class="scenes" role="group" aria-label="Scenes">${s.map((x) => html`<button type="button" class="scene" key=${x.id} disabled=${caught.value < 1} onClick=${() => scene(x.id)}><${Icon} name=${icon[x.id] ?? 'scenes'} /><span>${x.name}</span></button>`)}</div>`; }
function Jobs() {
  const r = roundFor(20); const done = rows('chores').filter((c) => doneToday(c)); const jobs = [...new Map((r?.jobs ?? []).map((j) => [j.chore.id, j.chore])).values()].slice(0, 4); if (!jobs.length && !done.length) return null; const left = jobs.reduce((a, c) => a + c.minutes, 0);
  return html`<${Section} title="Jobs" side=${html`<a href="#/chores">${left ? say.minutes(left) : 'All done'}</a>`}><${Schedule}>${jobs.map((c) => html`<${Row} key=${c.id} lead=${html`<${Tick} on=${false} label=${c.title} onChange=${() => doneJob(c)} />`} title=${c.title} end=${html`<small>${c.minutes} min</small>`} />`)}${done.slice(0, 3).map((c) => html`<${Row} key=${c.id} done lead=${html`<${Tick} on=${true} label=${`${c.title}, done`} onChange=${() => { const l = doneToday(c); import('../../data/store.js').then((m) => m.close('chore_logs', l.id)); }} />`} title=${c.title} end=${(() => { const p = person(doneToday(c).done_by); return p && html`<${Who} person=${p} />`; })()} />`)}<//><//>`;
}
function Day() {
  void minute.value; const t0 = now(); const k = today(); const list = onDay(diary(), k).filter((e) => (e.ends_at ?? e.starts_at) > t0); const next = list.length ? null : nextEvent(diary(), t0); const meal = rows('meals').find((m) => m.on_date === k && m.status !== 'dropped'); const dish = meal && rows('recipes').find((r) => r.id === meal.recipe_id); const basket = wanted(); const low = likely({ products: rows('products'), basket: rows('basket'), today: k, within: 2 }); const bill = coming(bills(), k, 3)[0]; const goal = wantsToday(goals(), rows('goal_logs'), k)[0];
  const running = caught.value >= 1 && !pretend.value ? ofKind('washer', 'dishwasher', 'vacuum').filter(activeNow) : [];
  const ev = (e) => html`<${Row} key=${e.id} icon="calendar" title=${e.title} sub=${e.location} href=${`#/calendar?event=${encodeURIComponent(e.id)}`} end=${html`<span class="row__when">${e.all_day ? 'All day' : say.when(e.starts_at)}</span>`} />`;
  return html`<${Section} title="Today"><${Schedule}>${list.map(ev)}${next && ev(next)}
    <${Row} icon="recipes" title=${dish ? dish.name : 'Dinner: not decided'} sub=${dish ? `${say.minutes(cookMinutes(dish))}${meal.cook ? `, ${person(meal.cook)?.name} cooking` : ''}` : 'See what could be made'} href=${dish ? `#/recipes/${dish.id}` : '#/recipes'} end=${html`<span class="row__when">Tonight</span>`} />
    ${running.map((d) => { const s = stateOf(d.id); return html`<${Row} key=${d.id} icon=${d.kind === 'vacuum' ? 'vacuum' : 'appliances'} title=${d.name} sub=${s.programme} onOpen=${() => open(d.id)} end=${known(s.minutesLeft) && html`<span class="row__when">${Math.ceil(s.minutesLeft)} min</span>`} />`; })}
    ${(basket.length > 0 || low.length > 0) && html`<${Row} icon="shopping" title=${basket.length ? `${basket.length} to buy` : 'Running low'} sub=${low.length ? `Low: ${low.slice(0, 3).map((x) => x.p.name.toLowerCase()).join(', ')}` : null} href="#/shopping" end=${basket.length > 0 && cost(basket, rows('products')) > 0 && html`<span class="row__fig">${say.pounds(cost(basket, rows('products')))}</span>`} />`}
    ${goal && html`<${Row} icon="goals" title=${goal.goal.title} sub=${goal.p.line} href=${link('goals', goal.goal.id)} end=${html`<${Button} small icon="check" onClick=${() => tickGoal(goal.goal)}>Did it<//>`} />`}
    ${bill && html`<${Row} icon="bills" title=${bill.bill.name} sub="Leaves the account" href=${link('bills', bill.bill.id)} end=${html`<span class="row__when">${say.inDays(bill.days)}</span>`} />`}<//><//>`;
}
function Ahead() {
  const k = today(); const o = occasions({ people: rows('people'), occasions: rows('occasions'), today: k }).slice(0, 3); const free = nextClear(goodDays({ events: diary(), today: k, days: 45 }));
  return html`<${Section} title="Coming up"><${Schedule}>${o.map((x) => html`<${Row} key=${x.key} icon="occasions" title=${x.title} href=${link('occasions', x.key)} end=${html`<span class="row__when">${say.inDays(x.days)}</span>`} />`)}${free && html`<${Row} icon="projects" title=${free.free >= 12 ? 'A clear day' : `${Math.floor(free.free)} h clear`} sub=${free.run > 1 ? `${free.run} days running` : null} href=${`#/calendar?clear=${free.key}`} end=${html`<span class="row__when">${say.near(free.key)}</span>`} />`}<//><//>`;
}
function Costs() {
  void beat.value; const h = home.value; if (!h || caught.value < 1) return null; if (pretend.value) return html`<p class="pretend"><${State} is="simulated">Example house<//><span>Yours takes its place once its own computer is connected.</span></p>`; const m = ofKind('elec_meter').find((d) => d.status === 'in_use'); if (!m) return null; const w = days(h.house.history, h.tariff, dateKey(h.sim.time()), 8); const full = w.slice(0, 7).filter((d) => whole(h.house.history, d.key)); const so = w.at(-1);
  return html`<a class="costs" href="#/energy">${says(m, 'watts') ? html`<span><b>${say.watts(stateOf(m.id).watts)}</b> now</span>` : html`<span class="t-2">Power in use not known</span>`}${known(so.kwh) && html`<span><b>${say.pounds(so.total, true)}</b> so far today${only(Object.keys(so.cost))}</span>`}${full.length > 0 && html`<span class="t-2">Usual day ${say.pounds(full.reduce((a, d) => a + d.total, 0) / full.length, true)}</span>`}</a>`;
}

export default function Today() {
  const h = home.value; void minute.value; const k = today(); const w = h && caught.value >= 1 && !pretend.value ? h.sim.weather() : null;
  return html`<${Page} title=${say.weekday(k)} lede=${w ? `${say.date(k)}. ${sayWeather(w)}.` : say.date(k)}>
    <div class="hub"><div class="hub__needs"><${Needs} /></div><div class="hub__house"><${Drawing} kept onPick=${(hit) => go(hit?.device ? `/house?see=${encodeURIComponent(hit.device)}` : hit?.room ? `/house?room=${encodeURIComponent(hit.room)}` : '/house')} /><${Costs} /><${Scenes} /></div><div class="hub__day"><${Day} /><${Jobs} /><${Ahead} /></div></div><//>`;
}
