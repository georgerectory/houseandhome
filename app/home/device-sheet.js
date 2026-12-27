// device-sheet.js - one device: what it is doing, what it can be told,
// what it has been up to, and who told it.
import { html } from '../vendor/ui.js';
import { Sheet, Section, Schedule, Row, Switch, Range, Segmented, HoldButton, Button, State, Figures, Figure, Meter, Note } from '../ui/kit.js';
import { Bars, TimeChart, dayName } from '../ui/charts.js';
import { home, stateOf, roomName, minute, caught, unlinked } from './runtime.js';
import { opened, send } from './control.js';
import { KINDS, describe, primaryAction, holdable, checkSettings, known } from '../kernel/capabilities.js';
import { say, RECORD } from '../shell/words.js';
import { addDays, dateKey, DAY } from '../kernel/time.js';
import { rows } from '../data/store.js';
import { rulesOf, signalWord, replyWord } from '../domain/joined.js';

const close = () => { opened.value = null; };
const cls = (d) => (KINDS[d.kind].caps.includes('stream') ? 'watch' : KINDS[d.kind].cls);
const can = (d, k) => !checkSettings(d.kind, { [k]: k === 'on' || k === 'locked' || k === 'open' || k === 'playing' ? true : 1 }).error;

function Controls({ d, s }) {
  const cls = KINDS[d.kind].cls; const act = primaryAction(d, s);
  if (cls === 'safety') return html`<p class="t-2">Read here, never switched.</p>`;
  const main = !act ? null : holdable(d.kind) ? null : cls === 'security' ? html`<${HoldButton} icon=${d.kind === 'lock' ? (s.locked ? 'unlock' : 'lock') : null} kind=${d.kind === 'stopcock' && act.settings.open === false ? 'alarm' : null} onDone=${() => send(d.id, act.settings, { confirmed: true })}>Hold to ${act.label[0].toLowerCase()}${act.label.slice(1)}<//>` : html`<${Button} kind=${act.label === 'Start' ? 'main' : null} onClick=${() => send(d.id, act.settings)}>${act.label}<//>`;
  // What it has not said gets a button for each thing it could be told,
  // and a slider that waits: neither pretends to know where it stands.
  const both = (key, yes, no) => html`<div class="apart">${[[true, yes], [false, no]].map(([v, word]) => html`<${Button} small onClick=${() => send(d.id, { [key]: v })}>${word}<//>`)}</div>`; const round = (v) => (known(v) ? Math.round(v) : null); const said = (v, words = String) => (known(v) ? words(v) : 'not known');
  return html`<div class="stack">
    ${can(d, 'on') && holdable(d.kind) && !known(s.on) && both('on', 'Turn on', 'Turn off')}
    ${main && html`<div>${main}</div>`}
    ${d.kind === 'alarm' && html`<p class="t-2">Arming is a hold. Turning it off asks for a person.</p>`}
    ${can(d, 'level') && html`<label class="field"><span>${d.kind === 'fan' || d.kind === 'purifier' ? 'Speed' : 'Brightness'} ${said(round(s.level), (x) => `${x}%`)}</span><${Range} value=${round(s.level)} min=${1} label=${`${d.name} level`} unit="%" tint="light" onSettle=${(level) => send(d.id, { level, on: true })} /></label>`}
    ${can(d, 'kelvin') && s.on && html`<label class="field"><span>Colour ${said(s.kelvin, (k) => (k < 2600 ? 'candle' : k < 3300 ? 'warm' : k < 4500 ? 'neutral' : 'daylight'))}</span><${Range} value=${s.kelvin} min=${1800} max=${6500} step=${100} label=${`${d.name} colour`} unit=" K" onSettle=${(kelvin) => send(d.id, { kelvin })} /></label>`}
    ${can(d, 'target') && html`<label class="field"><span>Set to ${said(s.target, (x) => `${x}\u00b0`)}</span><${Range} value=${s.target} min=${7} max=${26} step=${0.5} label=${`${d.name} target`} unit=" degrees" tint="heat" onSettle=${(target) => send(d.id, { target })} /></label>`}
    ${can(d, 'position') && cls !== 'security' && html`<label class="field"><span>${known(s.position) ? `${round(s.position)}% open` : 'How far open is not known'}</span><${Range} value=${s.position} step=${5} label=${`${d.name} position`} unit="% open" onSettle=${(position) => send(d.id, { position })} /></label>`}
    ${can(d, 'playing') && html`<div class="apart"><span>${s.playing ? html`${s.title || 'Playing'}<br /><small class="t-2">${s.artist}</small>` : known(s.playing) ? 'Quiet' : 'Sound not known'}</span><${Button} icon=${s.playing ? 'pause' : 'play'} label=${s.playing ? 'Pause' : 'Play'} onClick=${() => send(d.id, { playing: !s.playing })} /></div><label class="field"><span>Volume ${said(round(s.volume))}</span><${Range} value=${s.volume} label=${`${d.name} volume`} tint="sound" onSettle=${(volume) => send(d.id, { volume })} /></label>`}
    ${d.kind === 'aircon' && html`<${Segmented} label="Mode" value=${s.mode} onChange=${(m) => send(d.id, { mode: m })} options=${[{ id: 'cool', label: 'Cool' }, { id: 'heat', label: 'Heat' }, { id: 'auto', label: 'Auto' }]} />`}
  </div>`;
}

/** What a change is called: a lock is not "off", it is locked. */
const DID = { lock: ['Unlocked', 'Locked'], contact: ['Opened', 'Shut'], fridge: ['Door opened', 'Door shut'], gate: ['Opened', 'Shut'], garage: ['Opened', 'Shut'], blind: ['Lowered', 'Raised'], motion: ['Somebody there', 'Nobody there'], camera: ['Movement', 'Still'], doorbell: ['Movement', 'Still'], leak: ['Water found', 'Dry'], smoke: ['Smoke', 'Clear'], stopcock: ['Water off', 'Water on'], radiator: ['Heating', 'Stopped heating'], alarm: ['Armed', 'Off'], speaker: ['Playing', 'Quiet'], router: ['Online', 'No internet'], access_point: ['Online', 'Not answering'], hub: ['Online', 'Not answering'], nas: ['Online', 'Not answering'], dishwasher: ['Started', 'Finished'], washer: ['Started', 'Finished'], vacuum: ['Started', 'Finished'] };
/** What it is doing now, in words, and its switch on the same line. What
 *  a slider below says is not said here as well. */
function Now({ d, s }) {
  const flips = can(d, 'on') && holdable(d.kind) && known(s.on) && s.online !== false; const heat = d.kind === 'radiator' && known(s.temp); const text = heat ? `${s.temp.toFixed(1)}\u00b0 now${known(s.heating) ? `, ${s.heating ? 'heating' : 'not heating'}` : ''}` : flips && known(s.level) ? (s.on ? 'On' : 'Off') : describe(d, s).replace(/, battery \d+%$/, '');
  return html`<div class="apart sheet__now"><p>${text}</p>${flips && html`<${Switch} on=${s.on} label=${d.name} onChange=${(on) => send(d.id, { on })} />`}</div>`;
}

export function DeviceSheet({ id }) {
  const h = home.value; const d = h?.house.device(id); if (!d) return null; void minute.value;
  const s = stateOf(id); const fitted = d.status === 'in_use'; const caps = KINDS[d.kind].caps; const t = h.sim.time(); const key = dateKey(t); const days = h.house.history.daily(`device:${id}`);
  const week = Array.from({ length: 7 }, (_, i) => addDays(key, i - 6)).map((k) => ({ label: dayName(k), value: days.get(k) ?? 0 })); const kwh = week.reduce((a, x) => a + x.value, 0);
  const did = [...h.house.events].reverse().filter((e) => e.device === id).slice(0, 6); const papers = rows('records').filter((r) => (r.device === d.kind || r.device === id) && r.status === 'active'); const uses = fitted ? rulesOf(d, h.house) : [];
  return html`<${Sheet} title=${d.name} onClose=${close}>
    <div class="apart">${d.room ? html`<a href=${`#/house?room=${encodeURIComponent(d.room)}`} onClick=${close}>${roomName(d.room)}</a>` : html`<span class="t-2">${roomName(d.room)}</span>`}<${State} is=${!fitted || unlinked.value ? 'planned' : d.source === 'simulated' ? 'simulated' : s?.online === false ? 'attention' : 'live'}>${fitted && unlinked.value ? 'Not linked' : fitted && s?.online === false ? 'Not answering' : null}<//></div>
    ${fitted && unlinked.value ? html`<${Note} title="Not linked yet" icon="link">It is on the drawing. What it is doing will show here once the house has its own computer.<//>` : fitted ? html`<${Now} d=${d} s=${s} /><${Controls} d=${d} s=${s} />` : html`<${Note} title="Not fitted" icon="info">${d.why ?? 'A place is kept for it on the drawing.'}<//>`}
    ${fitted && caps.includes('climate') && caught.value >= 1 && d.kind !== 'fridge' && h.house.history.keys?.().includes(`temp:${d.room}`) && html`<${Section} title="Last 24 hours"><${TimeChart} label="Temperature" floor=${null} digits=${1} height=${130} from=${t - DAY} to=${t} unit="\u00b0" series=${[{ name: roomName(d.room), tint: 'heat', points: h.house.history.range(`temp:${d.room}`, t - DAY, t) }]} /><//>`}
    ${fitted && caps.includes('stream') && html`<${Note} icon="camera" title=${known(s.motion) && s.motion ? 'Somebody is there' : 'Nobody in view'} act=${html`<${Button} href="#/security">All cameras<//>`}>${d.source === 'simulated' ? 'An invented camera, so its view is drawn on Security.' : 'Its picture stays on the house computer.'}<//>`}
    ${fitted && caps.includes('power') && cls(d) !== 'watch' && kwh > 0.01 && html`<${Section} title="Last 7 days" side=${`${say.kwh(kwh)}, ${say.pounds(kwh * h.tariff.electricity.unit)}`}><${Bars} label="Electricity used" bars=${week} unit=" kWh" tint="power" /><//>`}
    ${fitted && caps.includes('battery') && html`<div class="field gap-t"><span>Battery ${known(s.battery) ? `${Math.round(s.battery)}%` : 'not known'}</span>${known(s.battery) && html`<${Meter} value=${s.battery / 100} label=${`Battery ${Math.round(s.battery)}%`} />`}</div>`}
    ${uses.length > 0 && html`<${Section} title="By itself"><${Schedule}>${uses.map(({ rule, hears, moves }) => html`<${Row} key=${rule.id} icon="automations" title=${rule.name} sub=${[!rule.enabled && 'Off', moves ? 'Changes it' : hears ? 'Listens to it' : null].filter(Boolean).join('. ')} href=${`#/automations?rule=${encodeURIComponent(rule.id)}`} />`)}<//><//>`}
    ${papers.length > 0 && html`<${Section} title="Papers"><${Schedule}>${papers.map((r) => html`<${Row} key=${r.id} icon="records" title=${r.title} sub=${`${RECORD[r.kind] ?? 'Record'}${r.ends_on ? `, until ${say.date(r.ends_on, true)}` : ''}`} href=${`#/records/${r.id}`} />`)}<//><//>`}
    ${did.length > 0 && html`<${Section} title="Lately"><${Schedule}>${did.map((e) => html`<${Row} key=${e.id} title=${e.text ?? (DID[d.kind] ?? ['On', 'Off'])[e.active ? 0 : 1]} end=${html`<small>${say.ago(e.at)}</small>`} sub=${e.who ?? (e.rule ? `Rule: ${h.house.rules.find((r) => r.id === e.rule)?.name ?? e.rule}` : null)} />`)}<//><//>`}
    ${d.wifi && fitted && (known(s.rssi) || known(s.latency)) && html`<${Figures}>${known(s.rssi) && html`<${Figure} label="Signal" value=${signalWord(s.rssi)} note=${`${s.rssi} dBm`} />`}${known(s.latency) && html`<${Figure} label="Answers" value=${replyWord(s.latency)} note=${`in ${Math.round(s.latency)} ms`} />`}<//>`}<//>`;
}
