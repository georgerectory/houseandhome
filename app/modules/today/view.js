// Today: what needs somebody, what is next, the house, and what the rest
// of the day and the week hold. Read at half past seven with a coat on,
// and again at ten at night, so what comes first follows the clock.
import { html, useEffect } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, State, Tick, Icon, Who, Empty } from '../../ui/kit.js';
import { Drawing } from '../house/drawing.js';
import { go, link } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { lines, roundFor, wanted } from '../../shell/lines.js';
import { needs } from '../../shell/needs.js';
import { finding } from '../../shell/find.js';
import { rows, today, close } from '../../data/store.js';
import { now } from '../../data/now.js';
import { person } from '../../data/session.js';
import { bills, goals, shared } from '../../data/mine.js';
import { diary } from '../../data/diary.js';
import { home, caught, beat, minute, pretend, unlinked, ofKind, stateOf, activeNow } from '../../home/runtime.js';
import { open, scene } from '../../home/control.js';
import { movingIn } from '../../home/moving.js';
import { says } from '../../home/ready.js';
import { doneJob, doneToday, tickGoal } from '../../home/acts.js';
import { occasions, goodDays, nextClear, onDay } from '../../domain/dates.js';
import { arrivals, dinners } from '../../domain/joined.js';
import { likely, cost } from '../../domain/shopping.js';
import { minutes as cookMinutes } from '../../domain/recipes.js';
import { coming } from '../../domain/bills.js';
import { wantsToday } from '../../domain/goals.js';
import { naming } from '../../domain/well.js';
import { days, whole, only } from '../../domain/energy.js';
import { dayWeather } from '../../sim/weather.js';
import { addDays, atClock, dateKey, daysBetween, local, HOUR, MIN } from '../../kernel/time.js';
import { known } from '../../kernel/capabilities.js';

/** Dinner is somewhere about seven, and nobody is still deciding at nine. */
const DINNER = 19 * 60; const EVENING = 17 * 60; const LATE = 21 * 60;
/** A screen on the wall does not say who is in. */
const NOBODY = [];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const clockNow = () => local(now()).minutes;

/** One line of a day: what it is, whose it is, and when. */
function Item({ x }) { return html`<${Row} icon=${x.icon} title=${x.title} sub=${x.sub} href=${x.href} onOpen=${x.onOpen} end=${html`${(x.who ?? []).map((id) => { const p = person(id); return p && html`<${Who} key=${id} person=${p} />`; })}${x.end ?? html`<span class="row__when">${x.when}</span>`}`} />`; }
const List = ({ title, items, side }) => items.length > 0 && html`<${Section} title=${title} side=${side}><${Schedule}>${items.map((x) => html`<${Item} key=${x.key} x=${x} />`)}<//><//>`;

/** Everything with a time of its own on a day, in order: the diary, the
 *  dinner, what arrives, what leaves the account. `at` puts it in order,
 *  and is null for what only has a day. */
function dayOf(k) {
  const t = now(); const here = k === today(); const m = clockNow(); const near = (e) => (e.all_day ? 'All day' : e.starts_at <= t ? `Until ${say.clock(e.ends_at ?? e.starts_at + HOUR)}` : say.clock(Math.max(e.starts_at, atClock(k, 0))));
  const out = onDay(diary(), k).filter((e) => !here || (e.ends_at ?? e.starts_at + HOUR) > t).map((e) => ({ key: e.id, icon: 'calendar', title: e.title, sub: e.location, who: e.people, href: `#/calendar?event=${encodeURIComponent(e.id)}`, at: e.all_day ? atClock(k, 0) : e.starts_at, when: near(e) }));
  if (!here || m < LATE) {
    const d = dinners(rows('meals'), rows('recipes')).find((x) => x.on === k); const at = atClock(k, DINNER); const when = here ? 'Tonight' : 'Dinner';
    if (d) { const cook = d.meal.cook && person(d.meal.cook); out.push({ key: `d-${k}`, icon: 'recipes', title: d.recipe?.name ?? d.meal.label, sub: [d.recipe && say.minutes(cookMinutes(d.recipe)), cook && `${cook.name} cooking`].filter(Boolean).join(', '), href: d.recipe ? link('recipes', d.recipe.id) : '#/recipes', at, when }); } else if (rows('recipes').some((r) => r.status === 'active')) out.push({ key: `d-${k}`, icon: 'recipes', title: 'Dinner: not decided', sub: here ? 'See what could be made' : null, href: '#/recipes', at: here && m >= 15 * 60 ? at : null, when, idle: true });
  }
  if (!shared()) for (const { order: o, on, late } of arrivals(rows('orders'), today())) if (on === k) out.push({ key: `o-${o.id}`, icon: 'buying', title: o.label, sub: late ? `${o.shop}, expected ${say.nearby(o.arrives_on)}` : o.shop, href: '#/shopping', at: null, when: late ? 'Late' : 'Arriving' });
  for (const b of coming(bills(), today(), 7)) if (b.on === k) out.push({ key: `b-${b.bill.id}`, icon: 'bills', title: b.bill.name, sub: 'Leaves the account', href: link('bills', b.bill.id), at: null, when: here ? 'Today' : '' });
  return out.sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity) || a.title.localeCompare(b.title));
}
/** Machines that are running, each by when it will have finished. */
const running = () => (caught.value >= 1 && !pretend.value ? ofKind('washer', 'dishwasher', 'vacuum').filter(activeNow) : []).map((d) => { const s = stateOf(d.id); return { key: d.id, runs: true, icon: d.kind === 'vacuum' ? 'vacuum' : 'appliances', title: d.name, sub: s.programme, onOpen: () => open(d.id), at: known(s.minutesLeft) ? now() + s.minutesLeft * MIN : null, when: known(s.minutesLeft) ? `${Math.max(1, Math.ceil(s.minutesLeft))} min left` : 'Running' }; });

/** What comes first, and what is left for further down: the next two
 *  things today or, once the day is done, tomorrow. */
function plan() {
  void minute.value; const k = today(); const day = [...dayOf(k), ...running()].sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity)); const m = clockNow(); const next = day.filter((x) => x.at !== null && !(x.runs && m >= LATE)).slice(0, 2); const tomorrow = m >= EVENING ? dayOf(addDays(k, 1)).filter((x) => !x.idle) : [];
  if (next.length || !tomorrow.length) return { title: 'Next', next, rest: day.filter((x) => !next.includes(x)), tomorrow, also: 'Tomorrow', from: tomorrow.length ? 2 : 1 };
  return { title: 'Tomorrow', next: tomorrow.slice(0, 3), rest: day, tomorrow: tomorrow.slice(3), also: 'Also tomorrow', from: 2 };
}

/** What is broken, a line each. An alarm is not here: it is over every
 *  screen already. A low battery is not either: it can wait its turn. */
function Needs() {
  const { rows: bad } = needs(); if (!bad.length) return null; const show = bad.length > 4 ? bad.slice(0, 3) : bad; const more = bad.slice(show.length);
  return html`<${Section} title="Needs you"><${Schedule}>${show.map((x) => html`<${Row} key=${x.id} icon="alert" tint="warn" title=${x.title} sub=${x.sub} onOpen=${x.device ? () => open(x.device.id) : null} href=${x.device ? null : '#/system?see=needs'} />`)}
    ${more.length > 0 && html`<${Row} icon="alert" tint="warn" title=${`${more.length} more`} sub=${naming(more.map((x) => x.title))} href="#/system?see=needs" />`}<//><//>`;
}
/** Low batteries, all in one line. */
function flat() { const { low } = needs(); const one = low.length === 1 ? low[0] : null; return low.length ? { key: 'flat', icon: 'info', title: one ? `Battery low: ${one.device.name}` : `${low.length} batteries low`, sub: one ? `${one.level}% left` : naming(low.map((x) => x.device.name)), ...(one ? { onOpen: () => open(one.device.id) } : { href: '#/system?see=batteries' }), end: html`<span></span>` } : null; }
/** The way in, for as long as there is something still to find out. */
function Moving() { const m = movingIn(); return m && html`<${Section} title="Moving in" side=${html`<a href="#/moving">${m.known} of ${m.of} known</a>`}><${Schedule}><${Row} icon="key" title=${m.next} sub=${m.group} href=${m.href} /><//><//>`; }

function Scenes() { const s = pretend.value ? [] : home.value?.house.scenes ?? []; const icon = { evening: 'lights', film: 'tv', bright: 'sun', night: 'moon', out: 'door' }; return s.length > 0 && html`<div class="scenes" role="group" aria-label="Scenes">${s.map((x) => html`<button type="button" class="scene" key=${x.id} disabled=${caught.value < 1} onClick=${() => scene(x.id)}><${Icon} name=${icon[x.id] ?? 'scenes'} /><span>${x.name}</span></button>`)}</div>`; }
/** Late on, the last look round: what is open, and what is still lit. */
function LastLook() {
  void minute.value; const m = clockNow(); if ((m < LATE && m > 4 * 60) || pretend.value || unlinked.value || caught.value < 1) return null; const doors = lines.security(); const lights = lines.lights(); if (doors.state === 'planned') return null;
  return html`<${Schedule}><${Row} icon="security" tint=${doors.state === 'attention' ? 'warn' : null} title=${doors.text} sub=${lights.state === 'planned' ? null : `Lights: ${lights.text[0].toLowerCase()}${lights.text.slice(1)}`} href="#/security" /><//>`;
}
function Costs() {
  void beat.value; const h = home.value; if (!h || caught.value < 1) return null; if (pretend.value) return html`<p class="pretend"><${State} is="simulated">Example house<//><span>Shown until yours is linked.</span></p>`;
  if (unlinked.value) return html`<p class="pretend"><span>Your own house. Nothing in it is linked yet.</span></p>`; const m = ofKind('elec_meter').find((d) => d.status === 'in_use'); if (!m) return null; const w = days(h.house.history, h.tariff, dateKey(h.sim.time()), 8); const full = w.slice(0, 7).filter((d) => whole(h.house.history, d.key)); const so = w.at(-1); const stop = html`<span class="sr">, </span>`;
  // Units, not pounds, on a screen anybody may be standing at.
  if (shared()) return html`<a class="costs" href="#/energy">${says(m, 'watts') ? html`<span><b>${say.watts(stateOf(m.id).watts)}</b> now${stop}</span>` : html`<span class="t-2">Power in use not known</span>`}${known(so.kwh) && html`<span><b>${so.kwh.toFixed(1)} kWh</b> so far today</span>`}</a>`;
  return html`<a class="costs" href="#/energy">${says(m, 'watts') ? html`<span><b>${say.watts(stateOf(m.id).watts)}</b> now${stop}</span>` : html`<span class="t-2">Power in use not known${stop}</span>`}${known(so.kwh) && html`<span><b>${say.pounds(so.total, true)}</b> so far today${only(Object.keys(so.cost))}${stop}</span>`}${full.length > 0 && html`<span class="t-2">Usual day ${say.pounds(full.reduce((a, d) => a + d.total, 0) / full.length, true)}</span>`}</a>`;
}

/** The rest of today: what is left of the diary, then what may be done
 *  at any time in it. */
function Rest({ items }) {
  const k = today(); const basket = wanted(); const low = likely({ products: rows('products'), basket: rows('basket'), today: k, within: 2 }); const goal = clockNow() < LATE ? wantsToday(goals(), rows('goal_logs'), k)[0] : null; const pounds = shared() ? 0 : cost(basket, rows('products')); const all = [...items];
  if (basket.length || low.length) all.push({ key: 'shop', icon: 'shopping', title: basket.length ? `${basket.length} to buy` : 'Running low', sub: low.length ? `${basket.length ? 'Low: ' : ''}${low.slice(0, 3).map((x) => x.p.name.toLowerCase()).join(', ')}` : null, href: '#/shopping', end: pounds > 0 ? html`<span class="row__fig">${say.pounds(pounds)}</span>` : html`<span></span>` });
  if (goal) all.push({ key: 'goal', icon: 'goals', title: goal.goal.title, sub: goal.p.line, href: link('goals', goal.goal.id), end: html`<${Button} small icon="check" label=${`Did it: ${goal.goal.title}`} onClick=${() => tickGoal(goal.goal)}>Did it<//>` });
  const tired = flat(); if (tired) all.push(tired);
  return html`<${List} title="Today" items=${all} />`;
}
function Jobs() {
  const late = clockNow() >= LATE; const r = late ? null : roundFor(20); const done = rows('chores').filter((c) => doneToday(c)); const jobs = [...new Map((r?.jobs ?? []).map((j) => [j.chore.id, j.chore])).values()].slice(0, 4); if (!jobs.length && !done.length) return null; const left = jobs.reduce((a, c) => a + c.minutes, 0);
  return html`<${Section} title="Jobs" side=${html`<span>${left ? `${say.minutes(left)} in all` : late ? 'Done today' : 'All done'}</span><a href="#/chores">All jobs</a>`}><${Schedule}>${jobs.map((c) => html`<${Row} key=${c.id} lead=${html`<${Tick} on=${false} label=${c.title} onChange=${() => doneJob(c)} />`} title=${c.title} end=${html`<small>${c.minutes} min</small>`} />`)}${done.slice(0, 3).map((c) => html`<${Row} key=${c.id} done lead=${html`<${Tick} on=${true} label=${`${c.title}, done`} onChange=${() => close('chore_logs', doneToday(c).id)} />`} title=${c.title} end=${(() => { const p = person(doneToday(c).done_by); return p && html`<${Who} person=${p} />`; })()} />`)}<//><//>`;
}
/** The week ahead, by date, with birthdays in their place, and the next
 *  day that has nothing in it. */
function Ahead({ from }) {
  const k = today(); const all = occasions({ people: rows('people'), occasions: rows('occasions'), today: k }); const out = []; const seen = new Set();
  for (let i = from; i <= 7; i += 1) { const on = addDays(k, i); const at = say.near(on); for (const o of all.filter((x) => x.on === on)) out.push({ key: o.key, icon: 'occasions', title: o.title, href: link('occasions', o.key), when: at }); for (const x of dayOf(on)) if (!x.key.startsWith('d-') && !seen.has(x.key)) { seen.add(x.key); out.push({ ...x, when: /^\d/.test(x.when) ? `${i === 1 ? at : say.day(on).slice(0, 3)} ${x.when}` : at }); } }
  const next = all.find((o) => o.days > 7 && o.days <= 31); const free = nextClear(goodDays({ events: diary(), today: k, days: 15 })); const show = out.slice(0, 7);
  if (!out.length && next) show.push({ key: next.key, icon: 'occasions', title: next.title, href: link('occasions', next.key), when: cap(say.inDays(next.days)) });
  if (free && diary().length) show.push({ key: 'free', icon: 'calendar', title: free.free >= 12 ? 'A clear day' : `${Math.floor(free.free)} h clear`, sub: free.run > 1 ? `${free.run} days running` : null, href: `#/calendar?clear=${free.key}`, when: daysBetween(k, free.key) ? say.near(free.key) : 'Today' });
  return html`<${List} title="Coming up" items=${show} side=${html`<a href="#/calendar">${out.length > 7 ? `${out.length - 7} more` : 'Calendar'}</a>`} />`;
}

/** The sky in a few words, with what a coat or a car would want to know. */
function sky(h) {
  const w = h.sim.weather(); if (!w) return ''; const cold = Math.round(w.temp); const is = w.rain > 0 ? 'raining' : w.cloud < 0.35 ? 'clear' : w.cloud < 0.65 ? 'some cloud' : 'cloudy'; const m = clockNow(); let later = '';
  if (h.feed === 'simulated') { const d = dayWeather(now()); const n = dayWeather(now() + 24 * HOUR); if (m < 14 * 60) later = `Up to ${Math.round(d.hi)}\u00b0 later${d.rain > 1 ? ', with rain' : ', dry'}.`; else if (n.lo <= 1) later = `Down to ${Math.round(n.lo)}\u00b0 overnight.`; }
  return `${cold <= 0 ? 'Frost, ' : ''}${cold}\u00b0 and ${is}. ${later}`;
}
/** Who is not at home, when their phones have said. Not on a wall. */
function out(h) { if (shared()) return ''; const away = h.house.people().filter((p) => p.home === false).map((p) => person(p.id)?.name).filter(Boolean); return away.length ? `${away.join(' and ')} ${away.length > 1 ? 'are' : 'is'} out.` : ''; }

export default function Today() {
  const h = home.value; void minute.value; const k = today(); const real = h && caught.value >= 1 && !pretend.value; const p = plan();
  useEffect(() => { document.title = 'Today - House & Home'; }, [k]);
  const empty = !p.next.length && !p.rest.length && !p.tomorrow.length && !rows('basket').length && !rows('events').length && !rows('chores').length;
  return html`<${Page} title=${say.weekday(k)} lede=${[`${say.date(k)}.`, real && sky(h), real && out(h)].filter(Boolean).join(' ')}>
    <div class="hub"><div class="hub__needs"><${Needs} /><${Moving} /><${List} title=${p.title} items=${p.next} /></div>
      <div class="hub__house"><${Drawing} kept people=${shared() ? NOBODY : null} onPick=${(hit) => go(hit?.device ? `/house?see=${encodeURIComponent(hit.device)}` : hit?.room ? `/house?room=${encodeURIComponent(hit.room)}` : '/house')} /><${LastLook} /><${Costs} /><${Scenes} /></div>
      <div class="hub__day">${empty ? html`<${Section} title="Today"><${Empty} act=${html`<div><${Button} icon="plus" onClick=${() => { finding.value = true; }}>Write something down<//></div>`}>Nothing is written down for today. A date, a job or some shopping will show here.<//><//>` : html`<${Rest} items=${p.rest} /><${List} title=${p.also} items=${p.tomorrow} /><${Jobs} /><${Ahead} from=${p.from} />`}</div></div><//>`;
}
