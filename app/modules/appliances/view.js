// Appliances: what is running and when it is done, what each go costs,
// and the papers that came with them.
import { html } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, HoldButton, Meter, Note, styles, say as tell } from '../../ui/kit.js';
import { Strips } from '../../ui/charts.js';
import { KIND_ICON } from '../../ui/icons.js';
import { say } from '../../shell/words.js';
import { home, stateOf, minute, beat } from '../../home/runtime.js';
import { open, send } from '../../home/control.js';
import { ready, heard, says, lately, NotYet } from '../../home/ready.js';
import { fitted, silence, NotLinked } from '../house/first.js';
import { rows } from '../../data/store.js';
import { daysBetween, atClock, addDays, dateKey, MIN } from '../../kernel/time.js';
import { KINDS, activity, known } from '../../kernel/capabilities.js';
import { goes, perGo, fridgeSaid, sayGoes } from './sums.js';

await styles(import.meta.url);
const CYCLES = ['dishwasher', 'washer', 'vacuum']; const HOT = ['oven', 'hob', 'kettle', 'coffee']; const ALL = [...CYCLES, ...HOT, 'fridge', 'charger'];
/** On, off, or null: it has not said, or has stopped answering. */
const busy = (d) => (heard(d) ? activity(d, stateOf(d.id)) : null); const running = (d) => busy(d) === true;
const pence = (v) => (v < 0.995 ? `${(v * 100).toFixed(v < 0.0995 ? 1 : 0)}p` : say.pounds(v, true));
const start = (d) => { if (send(d.id, { phase: 'running' })) tell(`${d.name} started`, { undo: () => send(d.id, { phase: 'idle' }) }); };

function Running({ h }) {
  void beat.value; const t = h.sim.time(); const on = fitted(...CYCLES).filter(running); const hot = fitted('oven', 'hob').filter(running); const now = [...hot, ...fitted('kettle', 'coffee', 'charger').filter(running)]; const oven = hot.find((d) => d.kind === 'oven'); const who = h.house.people(); const away = who.length > 0 && who.every((p) => p.home === false);
  const every = fitted(...ALL).filter((d) => d.kind !== 'fridge'); if (!every.length) return null;
  if (!on.length && !now.length) { const last = fitted(...CYCLES).map((d) => ({ d, s: goes(h.house, d, t, stateOf).at(-1) })).filter((x) => x.s).sort((a, b) => b.s.to - a.s.to)[0]; const dumb = every.filter((d) => busy(d) === null); const quiet = dumb.length; if (quiet === every.length) return html`<p class="t-2">${silence(every.find((d) => stateOf(d.id)?.heard))}. No appliance is saying whether it is on.</p>`; return html`<p class="appliances__still">Nothing${quiet ? ' known to be' : ' is'} running</p>${quiet > 0 && html`<p class="t-2">${quiet === 1 ? `${dumb[0].name}: ${silence(dumb[0]).toLowerCase()}.` : `No reading from ${quiet} of ${every.length}.`}</p>`}${last && html`<p class="t-2">${last.d.name} finished ${say.past(last.s.to)}.</p>`}`; }
  return html`${away && hot.length > 0 && html`<${Note} kind="alarm" title=${`${hot.map((d, i) => (i ? d.name.toLowerCase() : d.name)).join(' and ')} on, nobody in`} act=${oven && html`<${Button} small kind="alarm" onClick=${() => { if (send(oven.id, { on: false })) tell(`${oven.name} off`); }}>Oven off<//>`}>${hot.some((d) => d.kind === 'hob') ? 'The hob can only be turned off by hand.' : null}<//>`}
    ${on.map((d) => { const s = stateOf(d.id); const len = s.cycleLength ?? null; const left = known(s.minutesLeft) ? Math.max(1, s.minutesLeft) : null; return html`<div class="appliances__run" key=${d.id}><div class="appliances__line"><span class="appliances__left">${left === null ? 'On' : say.minutes(left)}</span><p><button type="button" class="row__open row__title" onClick=${() => open(d.id)}>${d.name}</button><span class="t-2">${s.programme ? `${s.programme}. ` : ''}${left === null ? 'When it will be done is not known' : `Done at ${say.clock(t + left * MIN)}`}</span></p><${HoldButton} onDone=${() => { if (send(d.id, { phase: 'idle' })) tell(`${d.name} stopped`); }}>Stop<//></div>${len && left !== null && html`<${Meter} value=${1 - left / len} tint=${KINDS[d.kind].layer} label=${`${Math.round((1 - left / len) * 100)}% done`} />`}</div>`; })}
    ${now.length > 0 && html`<${Schedule}>${now.map((d) => { const from = goes(h.house, d, t, stateOf).at(-1); return html`<${Row} key=${d.id} icon=${KIND_ICON[d.kind]} tint=${hot.includes(d) ? 'heat' : KINDS[d.kind].layer} title=${d.name} sub=${from ? `On since ${say.when(from.since ?? from.from)}` : 'On'} onOpen=${() => open(d.id)} end=${known(stateOf(d.id).watts) && html`<span class="row__fig">${say.watts(stateOf(d.id).watts)}</span>`} />`; })}<//>`}`;
}

/** Everything that is not running: that is large, above. */
function Machines({ h }) {
  void minute.value; const t = h.sim.time(); const list = fitted(...ALL).filter((d) => d.kind === 'fridge' || !running(d)).sort((a, b) => ALL.indexOf(a.kind) - ALL.indexOf(b.kind)); if (!list.length) return null;
  return html`<${Section} title="Machines"><${Schedule}>${list.map((d) => {
    if (d.kind === 'fridge') { const s = stateOf(d.id); return html`<${Row} key=${d.id} icon=${KIND_ICON.fridge} title=${d.name} sub=${heard(d) ? fridgeSaid(s) : silence(d)} onOpen=${() => open(d.id)} end=${says(d, 'temp') && html`<span class=${`row__fig ${warm(d) ? 't-warn' : ''}`}>${s.temp.toFixed(1)}\u00b0</span>`} />`; }
    const is = busy(d); const last = goes(h.house, d, t, stateOf).filter((x) => !x.now).at(-1); const act = CYCLES.includes(d.kind) ? { label: 'Start', go: () => start(d) } : { coffee: { label: 'Make', go: () => { if (send(d.id, { on: true })) tell(`${d.name} on`, { undo: () => send(d.id, { on: false }) }); } }, kettle: { label: 'Boil', go: () => { if (send(d.id, { on: true })) tell('Kettle on', { undo: () => send(d.id, { on: false }) }); } } }[d.kind];
    return html`<${Row} key=${d.id} icon=${KIND_ICON[d.kind]} title=${d.name} sub=${is === null ? silence(d) : last ? `Last used ${say.past(last.from)}` : `Not used ${lately(h)}`} onOpen=${() => open(d.id)} end=${is === false && act && html`<${Button} small onClick=${act.go}>${act.label}<//>`} />`; })}<//><//>`;
}

const warm = (d) => heard(d) && stateOf(d.id).temp > 5;
/** Food that is not being kept cold comes before anything that is running. */
const Fridge = () => fitted('fridge').filter((d) => heard(d) && (stateOf(d.id).open || warm(d))).map((d) => { const s = stateOf(d.id); return html`<div class="appliances__cold" key=${d.id}><${Note} kind="warn" title=${s.open ? `${d.name} door open` : `${d.name} at ${s.temp.toFixed(1)}\u00b0`}>${s.open ? (says(d, 'temp') ? `${s.temp.toFixed(1)}\u00b0 inside.` : null) : 'It should be 5\u00b0 or below. Check the door is shut.'}<//></div>`; });

function Costs({ h }) {
  void minute.value; const t = h.sim.time(); const unit = h.tariff.electricity?.unit; if (!unit) return null;
  const list = fitted(...CYCLES, ...HOT, 'fridge').map((d) => ({ d, g: perGo(h.house, d, t, stateOf) })).filter((x) => x.g.kwh * unit >= 0.01).sort((a, b) => b.g.kwh - a.g.kwh); if (!list.length) return null; const n = list[0].g.days; const all = list.reduce((a, x) => a + x.g.kwh, 0);
  return html`<${Section} title="What each costs" side=${`${say.pounds(all * unit, true)}, ${n === 7 ? 'last 7 days' : `${n} full ${n === 1 ? 'day' : 'days'}`}`}><${Schedule}>${list.map(({ d, g }) => html`<${Row} key=${d.id} icon=${KIND_ICON[d.kind]} title=${d.name} sub=${d.kind === 'fridge' ? `Always on, ${pence((g.kwh / g.days) * unit)} a day` : sayGoes(g, g.each && pence(g.each * unit))} onOpen=${() => open(d.id)} end=${html`<span class="row__fig">${say.pounds(g.kwh * unit, true)}</span>`} />`)}<//>
    <p class="t-s t-2 gap-t">To midnight last night, at ${+(unit * 100).toFixed(1)}p a kWh. <a href="#/data?see=electricity&by=week">All electricity</a></p><//>`;
}

function Week({ h }) {
  void minute.value; const t = h.sim.time(); const from = atClock(addDays(dateKey(t), -7), 0); const list = fitted(...CYCLES, 'oven').map((d) => ({ d, s: goes(h.house, d, t, stateOf).filter((x) => x.to > from).map((x) => ({ ...x, from: Math.max(from, x.from) })) })).filter((x) => x.s.length); if (!list.length) return null;
  return html`<${Section} title="When they ran" side="Last 7 days"><${Strips} label="When each machine ran in the last 7 days" from=${from} to=${t} rows=${list.map(({ d, s }) => ({ name: d.name, tint: d.kind === 'oven' ? 'heat' : KINDS[d.kind].layer, spells: s }))} /><//>`;
}

function Papers({ h }) {
  const today = dateKey(h.sim.time()); const list = rows('records').filter((r) => ALL.includes(r.device) && r.status === 'active').sort((a, b) => (a.ends_on ?? '9').localeCompare(b.ends_on ?? '9')); if (!list.length) return null;
  return html`<${Section} title="Papers" side=${html`<a href="#/records">Records</a>`}><${Schedule}>${list.map((r) => { const n = r.ends_on ? daysBetween(today, r.ends_on) : null; return html`<${Row} key=${r.id} icon="records" title=${`${r.title} ${r.kind}`} sub=${n === null ? null : n < 0 ? `Ended ${say.day(r.ends_on, true)}` : `Ends ${say.day(r.ends_on, true)}`} href=${`#/records/${encodeURIComponent(r.id)}`} end=${n !== null && n >= 0 && n < 60 && html`<span class="t-warn">${say.inDays(n)}</span>`} />`; })}<//><//>`;
}

export default function Appliances() {
  if (!ready()) return html`<${NotYet} title="Appliances" />`; const h = home.value;
  if (!fitted(...ALL).length) return html`<${Page} title="Appliances"><${NotLinked} icon="appliances" title="No appliance is linked yet" kinds=${ALL} what="the washing machine, the dishwasher and the other appliances" layer="power">Once they are, this says what is running and when it will be done, and what each go costs.<//><${Papers} h=${h} /><//>`;
  return html`<${Page} title="Appliances"><div class="cols cols--2"><div><${Fridge} /><${Running} h=${h} /><${Machines} h=${h} /></div><div><${Week} h=${h} /><${Costs} h=${h} /><${Papers} h=${h} /></div></div><//>`;
}
