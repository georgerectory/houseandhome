// Lights and blinds: every room on one line, dimmed where it stands.
import { html } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, Segmented, Switch, Range, Sheet, Icon, styles } from '../../ui/kit.js';
import { Strips } from '../../ui/charts.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { home, stateOf, ofKind, minute, activeNow, roomName } from '../../home/runtime.js';
import { open, send, sendAll, scene } from '../../home/control.js';
import { ready, heard, NotYet } from '../../home/ready.js';
import { describe } from '../../kernel/capabilities.js';
import { DAY, HOUR, dateKey } from '../../kernel/time.js';
import { LIGHTS, leftOn, litLines, usedOn, pence } from './sums.js';

await styles(import.meta.url);
const fitted = (...k) => ofKind(...k).filter((d) => d.status === 'in_use');
const lights = () => fitted(...LIGHTS); const place = (d) => d.room ?? 'outside'; const plural = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;
const ICON = { evening: 'lights', film: 'tv', bright: 'sun', night: 'moon', out: 'door' };
const Bulb = ({ level }) => html`<span class="lights__bulb" data-on=${level > 0 ? 'true' : 'false'} style=${{ '--v': level / 100 }}><${Icon} name="lights" /></span>`;
const switchAll = (list, on, name) => sendAll(list.map((d) => ({ id: d.id, settings: { on } })), `${name} ${on ? 'on' : 'off'}`);

function Now({ h }) {
  void minute.value; const fit = lights(); const all = fit.filter(heard); const quiet = fit.length - all.length; const on = all.filter(activeNow); const watts = on.reduce((a, d) => a + d.watts * (0.12 + 0.88 * (stateOf(d.id).level / 100)), 0); const unit = h.tariff.electricity.unit; const used = usedOn(h.house.history, all, dateKey(h.sim.time()));
  return html`${!all.length ? html`<p class="t-2 lights__now">${fit.length ? 'No reading from the lights.' : 'No light is linked to the house yet.'}</p>` : html`<div class="lights__now"><span class="lights__big">${on.length}</span><p>${on.length ? `on, about ${pence((watts / 1000) * unit)} an hour` : quiet ? 'on' : 'on. The house is dark.'}<br /><span class="t-2">${used < 0.001 ? 'Hardly used today' : `${pence(used * unit)} so far today`}${quiet ? `. No reading from ${quiet}` : ''}</span></p><${Button} disabled=${!on.length} icon="moon" onClick=${() => switchAll(on, false, 'All lights')}>All off<//></div>`}
    <div class="scenes" role="group" aria-label="Scenes">${h.house.scenes.map((x) => html`<button type="button" class="scene" key=${x.id} onClick=${() => scene(x.id)}><${Icon} name=${ICON[x.id] ?? 'scenes'} /><span>${x.name}</span></button>`)}</div>`;
}

/** Lights that burn for nobody. Nothing to say when there are none. */
function Forgotten({ h }) {
  void minute.value; const t = h.sim.time(); const list = leftOn(h.house, t, stateOf); if (!list.length) return null; const unit = h.tariff.electricity.unit;
  return html`<${Section} title="Left on" side=${list.length > 1 && html`<${Button} small onClick=${() => switchAll(list.map((x) => x.device), false, 'Lights left on')}>Turn all off<//>`}><${Schedule}>${list.map((x) => { const s = stateOf(x.device.id); const kw = (x.device.watts * (0.12 + 0.88 * (s.level / 100))) / 1000; return html`<${Row} key=${x.device.id} lead=${html`<${Bulb} level=${s.level} />`} title=${x.device.name} sub=${`For nobody since ${say.when(x.from)}. ${pence(((t - x.from) / HOUR) * kw * unit)} so far.`} onOpen=${() => open(x.device.id)} end=${html`<${Button} small onClick=${() => switchAll([x.device], false, x.device.name)}>Turn off<//>`} />`; })}<//><//>`;
}

function Room({ id, name, list }) {
  const on = list.filter(activeNow); const quiet = !list.some(heard); const level = on.length ? on.reduce((a, d) => a + stateOf(d.id).level, 0) / on.length : 0;
  return html`<div class="lights__room"><${Row} lead=${html`<${Bulb} level=${level} />`} title=${name} sub=${quiet ? 'No reading' : !on.length ? 'Off' : list.length === 1 ? `${Math.round(level)}%` : `${on.length} of ${list.length} on, ${Math.round(level)}%`} onOpen=${() => (list.length === 1 ? open(list[0].id) : setQuery({ room: id }))} end=${html`<${Switch} on=${on.length > 0} label=${`${name} lights`} onChange=${(v) => switchAll(v ? list : on, v, list.length === 1 ? list[0].name : `${name} lights`)} />`} />
    ${on.length > 0 && html`<div class="lights__dim"><${Range} value=${Math.round(level)} min=${1} label=${`${name} brightness`} unit="%" tint="light" onSettle=${(v) => on.forEach((d) => send(d.id, { level: v }))} /></div>`}</div>`;
}
function Floors({ h, outside }) {
  const all = lights(); const rooms = [...h.building.rooms, { id: 'outside', name: 'Outside', level: 'outside' }]; const groups = [...h.building.levels.map((l) => ({ id: l.id, name: l.name })), { id: 'outside', name: 'Outside' }];
  return groups.filter((g) => (g.id === 'outside') === !!outside).map((g) => { const mine = rooms.filter((r) => r.level === g.id).map((r) => ({ r, list: all.filter((d) => place(d) === r.id) })).filter((x) => x.list.length); return mine.length > 0 && html`<${Section} key=${g.id} title=${g.name}><${Schedule}>${g.id === 'outside' ? mine[0].list.map((d) => html`<${Room} key=${d.id} id=${d.id} name=${d.name} list=${[d]} />`) : mine.map(({ r, list }) => html`<${Room} key=${r.id} id=${r.id} name=${r.name} list=${list} />`)}<//><//>`; });
}

const Pane = ({ p }) => html`<span class="lights__blind" style=${{ '--p': p / 100 }}></span>`;
function Blinds({ h }) {
  const all = fitted('blind'); if (!all.length) return null; const move = (list, position, name) => sendAll(list.map((d) => ({ id: d.id, settings: { position } })), `${name} ${position ? 'up' : 'down'}`); const rooms = h.building.rooms.map((r) => ({ r, list: all.filter((d) => d.room === r.id) })).filter((x) => x.list.length); const told = (l) => l.some(heard); const mean = (l) => l.reduce((a, d) => a + stateOf(d.id).position, 0) / l.length; const flat = all.filter((d) => heard(d) && stateOf(d.id).battery <= 20);
  return html`<${Section} title="Blinds" side=${html`<${Button} small onClick=${() => move(all, 100, 'All blinds')}>All up<//><${Button} small onClick=${() => move(all, 0, 'All blinds')}>All down<//>`}><${Schedule}>${rooms.map(({ r, list }) => { const p = mean(list); const low = list.filter((d) => flat.includes(d)); return html`<${Row} key=${r.id} lead=${html`<${Pane} p=${p} />`} title=${r.name} sub=${!told(list) ? 'No reading' : `${p >= 100 ? 'Up' : p <= 0 ? 'Down' : `${Math.round(p)}% open`}${list.length > 1 ? `, ${list.length} blinds` : ''}${low.length ? `. Battery ${Math.min(...low.map((d) => Math.round(stateOf(d.id).battery)))}%` : ''}`} onOpen=${() => (list.length === 1 ? open(list[0].id) : setQuery({ room: r.id }))} end=${told(list) && html`<${Button} small onClick=${() => move(list, p < 50 ? 100 : 0, `${r.name} ${list.length > 1 ? 'blinds' : 'blind'}`)}>${p < 50 ? 'Raise' : 'Lower'}<//>`} />`; })}<//><//>`;
}

function LastDay({ h }) {
  void minute.value; const t = h.sim.time(); const lines = litLines(h.house, [...h.building.rooms, { id: null, name: 'Outside' }], t).filter((l) => l.spells.length);
  return html`<${Section} title="The last day">${lines.length ? html`<${Strips} label="When each room was lit" from=${t - DAY} to=${t} rows=${lines.map((l) => ({ name: l.name, tint: 'light', spells: l.spells, said: say.minutes(l.minutes) }))} />` : html`<p class="t-2">${lights().some(heard) ? 'No light was on.' : 'No record yet.'}</p>`}<//>`;
}

const WARMTH = [{ id: 2200, label: 'Candle' }, { id: 2700, label: 'Warm' }, { id: 4000, label: 'Clear' }, { id: 5500, label: 'Day' }];
/** One room, each light and blind on its own. */
function RoomSheet({ id }) {
  const mine = [...lights(), ...fitted('blind')].filter((d) => d.room === id); const lit = mine.filter((d) => d.kind !== 'blind' && activeNow(d)); const k = lit[0] && stateOf(lit[0].id).kelvin; const near = k && WARMTH.reduce((a, w) => (Math.abs(w.id - k) < Math.abs(a.id - k) ? w : a)).id;
  return html`<${Sheet} title=${roomName(id)} onClose=${() => setQuery({ room: null })}><div class="lights__sheet" role="list">${mine.map((d) => { const s = stateOf(d.id); const blind = d.kind === 'blind'; return html`<div class="lights__one" key=${d.id}><${Row} lead=${blind ? html`<${Pane} p=${s.position} />` : html`<${Bulb} level=${s.on ? s.level : 0} />`} title=${d.name} sub=${describe(d, s)} onOpen=${() => open(d.id)} end=${blind ? null : html`<${Switch} on=${s.on} label=${d.name} onChange=${(on) => send(d.id, { on })} />`} />
    <div class="lights__dim"><${Range} value=${Math.round(blind ? s.position : s.level)} min=${blind ? 0 : 1} step=${blind ? 5 : 1} label=${blind ? `${d.name}, how far open` : `${d.name} brightness`} unit="%" tint="light" onSettle=${(v) => send(d.id, blind ? { position: v } : { level: v, on: true })} /></div></div>`; })}
    ${lit.length > 0 && html`<div class="field"><span>Colour</span><${Segmented} label="Colour" value=${near} onChange=${(kelvin) => lit.forEach((d) => send(d.id, { kelvin }))} options=${WARMTH} /></div>`}</div><//>`;
}

export default function Lights({ route }) {
  if (!ready()) return html`<${NotYet} title="Lights and blinds" />`; const h = home.value; const room = h.building.rooms.find((r) => r.id === route.query.room);
  return html`<${Page} title="Lights and blinds" acts=${html`<${Button} icon="house" label="See it on the drawing" href="#/house?layer=light" />`}>
    <div class="cols cols--2"><div><${Now} h=${h} /><${Forgotten} h=${h} /><${Floors} h=${h} /></div><div><${Floors} h=${h} outside /><${Blinds} h=${h} /><${LastDay} h=${h} /></div></div>${room && html`<${RoomSheet} id=${room.id} key=${room.id} />`}<//>`;
}
