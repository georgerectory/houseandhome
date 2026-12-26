// Appliances: what is running and when it is done, what each go costs,
// and the papers that came with them.
import { html } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, HoldButton, Meter, State, Note, styles, say as tell } from '../../ui/kit.js';
import { Strips } from '../../ui/charts.js';
import { KIND_ICON } from '../../ui/icons.js';
import { say } from '../../shell/words.js';
import { home, stateOf, ofKind, minute, beat } from '../../home/runtime.js';
import { open, send } from '../../home/control.js';
import { ready, heard, says, lately, NotYet } from '../../home/ready.js';
import { rows } from '../../data/store.js';
import { daysBetween, atClock, addDays, dateKey, MIN } from '../../kernel/time.js';
import { KINDS, activity, known, NOT_KNOWN } from '../../kernel/capabilities.js';
import { goes, perGo, fridgeSaid } from './sums.js';

await styles(import.meta.url);
const CYCLES = ['dishwasher', 'washer', 'vacuum']; const HOT = ['oven', 'hob', 'kettle', 'coffee']; const ALL = [...CYCLES, ...HOT, 'fridge', 'charger'];
const fitted = (...k) => ofKind(...k).filter((d) => d.status === 'in_use');
/** On, off, or null: it has not said, or has stopped answering. */
const busy = (d) => (heard(d) ? activity(d, stateOf(d.id)) : null); const running = (d) => busy(d) === true;
const pence = (v) => (v < 0.995 ? `${(v * 100).toFixed(v < 0.0995 ? 1 : 0)}p` : say.pounds(v, true));
const start = (d) => { if (send(d.id, { phase: 'running' })) tell(`${d.name} started`, { undo: () => send(d.id, { phase: 'idle' }) }); };

function Running({ h }) {
  void beat.value; const t = h.sim.time(); const on = fitted(...CYCLES).filter(running); const hot = fitted('oven', 'hob').filter(running); const oven = hot.find((d) => d.kind === 'oven'); const who = h.house.people(); const away = who.length > 0 && who.every((p) => p.home === false);
  if (!on.length && !hot.length) { const last = fitted(...CYCLES).map((d) => ({ d, s: goes(h.house, d, t, stateOf).at(-1) })).filter((x) => x.s).sort((a, b) => b.s.to - a.s.to)[0]; const every = fitted(...CYCLES, ...HOT); const quiet = every.filter((d) => busy(d) === null).length; if (quiet === every.length) return html`<p class="t-2">${quiet ? 'Not known. No appliance has said whether it is on.' : 'No appliance is linked to the house yet.'}</p>`; return html`<p class="appliances__still">Nothing${quiet ? ' known to be' : ' is'} running</p>${quiet > 0 && html`<p class="t-2">No reading from ${quiet} of ${every.length}.</p>`}${last && html`<p class="t-2">${last.d.name} finished ${say.past(last.s.to)}.</p>`}`; }
  return html`${away && hot.length > 0 && html`<${Note} kind="alarm" title=${`${hot.map((d, i) => (i ? d.name.toLowerCase() : d.name)).join(' and ')} on, nobody in`} act=${oven && html`<${Button} small kind="alarm" onClick=${() => { if (send(oven.id, { on: false })) tell(`${oven.name} off`); }}>Oven off<//>`}>${hot.some((d) => d.kind === 'hob') ? 'The hob can only be turned off by hand.' : null}<//>`}
    ${on.map((d) => { const s = stateOf(d.id); const len = s.cycleLength ?? null; const left = known(s.minutesLeft) ? Math.max(1, s.minutesLeft) : null; return html`<div class="appliances__run" key=${d.id}><div class="appliances__line"><span class="appliances__left">${left === null ? 'On' : say.minutes(left)}</span><p>${d.name}<br /><span class="t-2">${s.programme ? `${s.programme}. ` : ''}${left === null ? 'When it will be done is not known' : `Done at ${say.clock(t + left * MIN)}`}</span></p><${HoldButton} onDone=${() => { if (send(d.id, { phase: 'idle' })) tell(`${d.name} stopped`); }}>Stop<//></div>${len && left !== null && html`<${Meter} value=${1 - left / len} tint=${KINDS[d.kind].layer} label=${`${Math.round((1 - left / len) * 100)}% done`} />`}</div>`; })}
    ${hot.length > 0 && html`<${Schedule}>${hot.map((d) => { const from = goes(h.house, d, t, stateOf).at(-1); return html`<${Row} key=${d.id} icon="oven" tint="heat" title=${d.name} sub=${from ? `On since ${say.when(from.since ?? from.from)}` : 'On'} onOpen=${() => open(d.id)} end=${known(stateOf(d.id).watts) && html`<span class="row__fig">${say.watts(stateOf(d.id).watts)}</span>`} />`; })}<//>`}`;
}

function Machines({ h }) {
  void minute.value; const t = h.sim.time(); const list = ofKind(...CYCLES, 'oven', 'coffee', 'kettle', 'charger').sort((a, b) => (a.status === 'in_use' ? 0 : 1) - (b.status === 'in_use' ? 0 : 1) || ALL.indexOf(a.kind) - ALL.indexOf(b.kind));
  return html`<${Section} title="Machines"><${Schedule}>${list.map((d) => {
    if (d.status !== 'in_use') return html`<${Row} key=${d.id} off icon=${KIND_ICON[d.kind]} title=${d.name} onOpen=${() => open(d.id)} end=${html`<${State} is="planned" />`} />`;
    const is = busy(d); const on = is === true; const last = goes(h.house, d, t, stateOf).filter((x) => !x.now).at(-1); const act = CYCLES.includes(d.kind) ? { label: 'Start', go: () => start(d) } : { coffee: { label: 'Make', go: () => { if (send(d.id, { on: true })) tell(`${d.name} on`, { undo: () => send(d.id, { on: false }) }); } }, kettle: { label: 'Boil', go: () => { if (send(d.id, { on: true })) tell('Kettle on', { undo: () => send(d.id, { on: false }) }); } } }[d.kind];
    return html`<${Row} key=${d.id} icon=${KIND_ICON[d.kind]} tint=${on ? (d.kind === 'oven' ? 'heat' : KINDS[d.kind].layer) : null} title=${d.name} sub=${is === null ? NOT_KNOWN : on ? 'Running now' : last ? `Last used ${say.past(last.from)}` : `Not used ${lately(h)}`} onOpen=${() => open(d.id)} end=${is === false && act && html`<${Button} small onClick=${act.go}>${act.label}<//>`} />`; })}<//><//>`;
}

function Fridge() {
  return fitted('fridge').map((d) => { const s = stateOf(d.id); const bad = heard(d) && (s.open || s.temp > 5); return html`<${Section} key=${d.id} title="Fridge"><${Schedule}><${Row} icon=${KIND_ICON.fridge} lead=${says(d, 'temp') ? html`<span class=${`appliances__temp ${bad ? 't-warn' : ''}`}>${s.temp.toFixed(1)}\u00b0</span>` : null} title=${d.name} sub=${s.online === false ? 'Not answering' : fridgeSaid(s)} onOpen=${() => open(d.id)} end=${bad && html`<${State} is="attention" />`} /><//><//>`; });
}

function Costs({ h }) {
  void minute.value; const t = h.sim.time(); const unit = h.tariff.electricity.unit;
  const list = fitted(...CYCLES, ...HOT, 'fridge').map((d) => ({ d, g: perGo(h.house, d, t, stateOf) })).filter((x) => x.g.kwh * unit >= 0.01).sort((a, b) => b.g.kwh - a.g.kwh); if (!list.length) return null; const n = list[0].g.days; const all = list.reduce((a, x) => a + x.g.kwh, 0);
  return html`<${Section} title="What each costs" side=${`${say.pounds(all * unit, true)} in ${n === 7 ? 'seven days' : `${n} full ${n === 1 ? 'day' : 'days'}`}`}><${Schedule}>${list.map(({ d, g }) => html`<${Row} key=${d.id} icon=${KIND_ICON[d.kind]} title=${d.name} sub=${d.kind === 'fridge' ? `Always on, ${pence((g.kwh / g.days) * unit)} a day` : g.each ? `${pence(g.each * unit)} a go, ${g.times} ${g.times === 1 ? 'time' : 'times'}` : `${g.times} ${g.times === 1 ? 'time' : 'times'}`} onOpen=${() => open(d.id)} end=${html`<span class="row__fig">${say.pounds(g.kwh * unit, true)}</span>`} />`)}<//>
    <p class="t-s t-2 gap-t">To midnight last night, at ${+(unit * 100).toFixed(1)}p a kWh. <a href="#/energy?show=week">All electricity</a></p><//>`;
}

function Week({ h }) {
  void minute.value; const t = h.sim.time(); const from = atClock(addDays(dateKey(t), -7), 0); const list = fitted(...CYCLES, 'oven').map((d) => ({ d, s: goes(h.house, d, t, stateOf).filter((x) => x.to > from).map((x) => ({ ...x, from: Math.max(from, x.from) })) })).filter((x) => x.s.length); if (!list.length) return null;
  return html`<${Section} title="When they ran" side="The last week"><${Strips} label="When each machine ran this week" from=${from} to=${t} rows=${list.map(({ d, s }) => ({ name: d.name, tint: d.kind === 'oven' ? 'heat' : KINDS[d.kind].layer, spells: s }))} /><//>`;
}

function Papers({ h }) {
  const today = dateKey(h.sim.time()); const list = rows('records').filter((r) => ALL.includes(r.device) && r.status === 'active').sort((a, b) => (a.ends_on ?? '9').localeCompare(b.ends_on ?? '9')); if (!list.length) return null;
  return html`<${Section} title="Papers" side=${html`<a href="#/records">Records</a>`}><${Schedule}>${list.map((r) => { const n = r.ends_on ? daysBetween(today, r.ends_on) : null; return html`<${Row} key=${r.id} icon="records" title=${`${r.title} ${r.kind}`} sub=${n === null ? null : n < 0 ? `Ended ${say.day(r.ends_on, true)}` : `Ends ${say.day(r.ends_on, true)}`} href=${`#/records/${encodeURIComponent(r.id)}`} end=${n !== null && n >= 0 && n < 60 && html`<span class="t-warn">${say.inDays(n)}</span>`} />`; })}<//><//>`;
}

export default function Appliances() {
  if (!ready()) return html`<${NotYet} title="Appliances" />`; const h = home.value;
  return html`<${Page} title="Appliances"><div class="cols cols--2"><div><${Running} h=${h} /><${Machines} h=${h} /><${Fridge} /></div><div><${Week} h=${h} /><${Costs} h=${h} /><${Papers} h=${h} /></div></div><//>`;
}
