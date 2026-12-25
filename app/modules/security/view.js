// Security: shut and locked or not, who came and went, what the
// cameras look at, and the alarms that must work on the day.
import { html } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, HoldButton, State, Note, Icon, styles, say as tell } from '../../ui/kit.js';
import { KIND_ICON } from '../../ui/icons.js';
import { say } from '../../shell/words.js';
import { home, stateOf, ofKind, minute, beat, latest, roomName } from '../../home/runtime.js';
import { open, send } from '../../home/control.js';
import { ready, heard, NotYet } from '../../home/ready.js';
import { rows } from '../../data/store.js';
import { lastDone, dueOn } from '../../domain/chores.js';
import { spells } from '../../domain/spells.js';
import { DAY, dateKey, daysBetween, sunPosition } from '../../kernel/time.js';
import { doors, doorIs, sayDoors, rings, sayIn, timeline } from './sums.js';
import { View } from './scenes.js';

await styles(import.meta.url);
const fitted = (...k) => ofKind(...k).filter((d) => d.status === 'in_use'); const planned = (...k) => ofKind(...k).filter((d) => d.status !== 'in_use');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1); const sure = { confirmed: true };
const ask = (id, settings, text) => { if (send(id, settings, sure)) tell(text); };

function Now({ h }) {
  void beat.value; const all = doors(h.house).map((d) => ({ ...d, is: doorIs(d, stateOf) })); const { title, bad, wide, loose, quiet } = sayDoors(all); const alarm = fitted('alarm')[0]; const a = alarm && stateOf(alarm.id); const people = h.house.people(); const empty = people.length > 0 && !people.some((p) => p.home);
  const moving = empty ? fitted('motion').filter((d) => stateOf(d.id)?.motion) : []; const alerts = fitted('smoke', 'leak').filter((d) => stateOf(d.id)?.alert);
  return html`${(alerts.length > 0 || moving.length > 0 || a?.triggered) && html`<div class="stack-s security__notes">${a?.triggered && html`<${Note} kind="alarm" title="The alarm has gone off" />`}${alerts.map((d) => html`<${Note} key=${d.id} kind="alarm" title=${d.kind === 'smoke' ? `${d.name} sounding` : d.name.replace(/^Leak sensor, /, 'Water by the ')} />`)}${moving.length > 0 && html`<${Note} kind="warn" title="Movement, and nobody in">${moving.map((d) => roomName(d.room)).join(', ')}<//>`}</div>`}
    <p class=${`security__is ${bad ? 't-warn' : ''}`}><${Icon} name=${wide.length ? 'door' : bad ? 'unlock' : 'lock'} class=${bad || quiet.length ? '' : 't-security'} />${title}</p>
    <p class="t-2">${all.length} ${all.length === 1 ? 'door' : 'doors'}. ${people.length ? `${sayIn(people.filter((p) => p.home))}.` : ''}${wide.length && loose.length ? ` ${loose.map((d) => d.name).join(' and ')} unlocked.` : ''}${quiet.length ? ` Still to hear from ${quiet.map((d) => d.name.toLowerCase()).join(', ')}.` : ''}</p>
    ${a && !heard(alarm) && html`<p class="t-2 gap-t">No reading from the alarm.</p>`}${a && heard(alarm) && html`<div class="security__alarm"><p><strong>${a.armed === 'off' ? 'Alarm off' : a.armed === 'home' ? 'Alarm set, at home' : 'Alarm set, away'}</strong></p>${a.armed === 'off' ? html`<div class="security__arm"><${HoldButton} onDone=${() => ask(alarm.id, { armed: 'home' }, 'Alarm set, at home')}>Set for the night<//><${HoldButton} onDone=${() => ask(alarm.id, { armed: 'away' }, 'Alarm set, away')}>Set, going out<//></div>` : html`<${HoldButton} icon="security" kind="main" onDone=${() => ask(alarm.id, { armed: 'off' }, 'Alarm off')}>Turn off<//>`}</div>`}`;
}

function Doors({ h }) {
  void minute.value; void latest.value; const t = h.sim.time();
  return html`<${Section} title="Doors"><${Schedule}>${doors(h.house).map((d) => { const is = doorIs(d, stateOf); const last = d.contact && spells(h.house.events, d.contact.id, t - 7 * DAY, t, !!is.open).at(-1); const words = [is.locked === null ? null : is.locked ? 'Locked' : 'Unlocked', is.open === null ? null : is.open ? 'open' : 'shut'].filter(Boolean).join(', '); const low = is.battery <= 20;
    return html`<${Row} key=${d.id} icon=${is.open ? 'door' : is.locked === false ? 'unlock' : 'lock'} tint=${is.open || is.locked === false ? 'warn' : 'security'} title=${d.name} sub=${html`${!words ? 'No reading' : cap(words)}${!d.contact || is.open === null ? '' : '. '}${!d.contact || is.open === null ? '' : last ? `Last opened ${say.past(last.from)}${last.who ? ` by ${last.who}` : ''}` : 'Not opened this week'}${low ? html`<br /><span class="t-warn">Battery ${Math.round(is.battery)}%</span>` : ''}`} onOpen=${() => open((d.lock ?? d.contact).id)} end=${d.lock && html`<${HoldButton} onDone=${() => ask(d.lock.id, { locked: is.locked !== true }, `${d.name} ${is.locked !== true ? 'locked' : 'unlocked'}`)}>${is.locked !== true ? 'Lock' : 'Unlock'}<//>`} />`; })}
    ${planned('gate', 'garage').map((d) => html`<${Row} key=${d.id} off icon="panel" title=${d.name} onOpen=${() => open(d.id)} end=${html`<${State} is="planned" />`} />`)}<//><//>`;
}

function Cameras({ h }) {
  void minute.value; const t = h.sim.time(); const list = fitted('camera', 'doorbell'); if (!list.length) return null; const w = h.sim.weather(); const night = sunPosition(t, h.house.place).altitude < -2;
  const lamp = { front: 'Porch light', bell: 'Porch light', garden: 'Garden light', side: 'Side light' }; const lit = (of) => { const l = fitted('outdoor_light').find((d) => d.name === lamp[of]); return night && !!l && !!stateOf(l.id)?.on; };
  return html`<${Section} title="Cameras" side=${list.every((d) => d.source === 'simulated') && html`<${State} is="simulated">Drawn, not filmed<//>`}><div class="security__cams">${list.map((d) => { const s = stateOf(d.id); const of = d.kind === 'doorbell' ? 'bell' : d.name.replace(/^Camera, /, ''); const name = d.kind === 'doorbell' ? 'Doorbell' : cap(of); const up = heard(d);
    return html`<button type="button" class="security__cam" key=${d.id} onClick=${() => open(d.id)}><span class="security__frame">${d.source !== 'simulated' ? html`<span class="security__blank">Picture not linked</span>` : !up ? html`<span class="security__blank">Not answering</span>` : html`<${View} of=${of} night=${night} rain=${(w?.rain ?? 0) > 0} lit=${lit(of)} someone=${s.motion} label=${`Drawing of the ${name.toLowerCase()} view`} /><time>${say.clock(t)}</time>`}</span><span class="security__name"><span>${name}</span><span class=${s.motion ? 't-warn' : 't-2'}>${s.motion ? 'Someone there' : up ? 'Still' : ''}</span></span></button>`; })}</div><//>`;
}

function LastDay({ h }) {
  void minute.value; void latest.value; const t = h.sim.time(); const list = timeline(h.house, t - DAY, t, say.clock);
  return html`<${Section} title="Last 24 hours"><${Schedule}>${list.length ? list.map((e) => html`<${Row} key=${e.id} icon=${e.icon} tint=${e.tint} title=${e.title} sub=${e.sub} end=${html`<time class="row__when">${dateKey(e.at) === dateKey(t) ? say.clock(e.at) : `yesterday ${say.clock(e.at)}`}</time>`} />`) : html`<${Row} icon="check" title=${doors(h.house).every((d) => (!d.contact || heard(d.contact))) ? 'No door opened, nobody rang' : 'Nothing recorded'} />`}<//><//>`;
}

function Bell({ h }) {
  void latest.value; void minute.value; if (!fitted('doorbell').length) return null; const t = h.sim.time(); const list = rings(h.house, t - 7 * DAY, t); const missed = list.filter((r) => !r.home.length); if (!list.length) return heard(fitted('doorbell')[0]) ? html`<${Section} title="Missed rings"><p class="t-2">Nobody rang in the last week.</p><//>` : null;
  return html`<${Section} title="Missed rings" side=${`${missed.length} of ${list.length} in seven days`}><${Schedule}>${missed.length ? [...missed].reverse().map((r) => html`<${Row} key=${r.at} icon="bell" title=${cap(say.past(r.at))} sub="Nobody in" />`) : html`<${Row} icon="check" tint="security" title="Someone was in every time" />`}<//><//>`;
}

function Alarms({ h }) {
  void minute.value; const today = dateKey(h.sim.time()); const chore = rows('chores').find((c) => /smoke/i.test(c.title)); const tested = chore && (lastDone(chore, rows('chore_logs'))?.done_on ?? chore.last_done_on); const due = chore && dueOn(chore, rows('chore_logs'), today); const late = due && due < today; const list = fitted('smoke', 'leak'); const tap = fitted('stopcock')[0]; const water = tap && stateOf(tap.id);
  return html`<${Section} title="Smoke, heat and water"><${Schedule}>
    ${chore && html`<${Row} icon=${late ? 'clock' : 'check'} tint=${late ? 'warn' : 'security'} title=${tested ? `Smoke alarms tested ${say.inDays(daysBetween(today, tested))}` : 'Smoke alarms never tested here'} sub=${late ? `Due ${say.inDays(daysBetween(today, due))}` : `Next ${say.inDays(daysBetween(today, due))}`} href="#/chores" />`}
    ${list.map((d) => { const s = stateOf(d.id); return html`<${Row} key=${d.id} icon=${KIND_ICON[d.kind]} tint=${s.alert ? 'alarm' : null} title=${d.name} sub=${!heard(d) ? html`<span class="t-warn">${s.heard ? `Not answering since ${say.past(s.heard)}` : 'Never heard from. It may not be working'}</span>` : html`${s.alert ? 'Going off now' : 'Clear'}. <span class=${s.battery <= 20 ? 't-warn' : ''}>Battery ${Math.round(s.battery)}%</span>`} onOpen=${() => open(d.id)} />`; })}
    ${tap && html`<${Row} icon="water" tint=${water.open ? null : 'water'} title=${tap.name} sub=${heard(tap) ? (water.open ? 'Water on' : 'Water shut off') : 'No reading'} onOpen=${() => open(tap.id)} end=${heard(tap) && html`<${HoldButton} onDone=${() => ask(tap.id, { open: !water.open }, water.open ? 'Water shut off' : 'Water on')}>${water.open ? 'Shut off' : 'Turn on'}<//>`} />`}
    ${!ofKind('co').length && fitted('boiler').length > 0 && html`<${Row} off icon="alert" title="Carbon monoxide alarm" sub="Wanted in the room with the boiler" end=${html`<${State} is="planned" />`} />`}<//><//>`;
}

export default function Security() {
  if (!ready()) return html`<${NotYet} title="Security" />`; const h = home.value;
  return html`<${Page} title="Security"><div class="cols cols--2"><div><${Now} h=${h} /><${Doors} h=${h} /><${LastDay} h=${h} /></div><div><${Cameras} h=${h} /><${Bell} h=${h} /><${Alarms} h=${h} /></div></div><//>`;
}
