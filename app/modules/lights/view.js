// Lights and blinds: every room on one line, dimmed where it stands.
import { html } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, Segmented, Switch, Range, Sheet, Icon, styles } from '../../ui/kit.js';
import { Strips } from '../../ui/charts.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { home, stateOf, minute, activeNow, roomName } from '../../home/runtime.js';
import { open, send, sendAll, scene } from '../../home/control.js';
import { ready, heard, says, Flick, NotYet } from '../../home/ready.js';
import { fitted, silence, NotLinked } from '../house/first.js';
import { canDo, inOrder } from '../house/common.js';
import { describe, known } from '../../kernel/capabilities.js';
import { DAY, HOUR, dateKey } from '../../kernel/time.js';
import { LIGHTS, leftOn, litLines, usedOn, drawOf, pence, sayPlaces } from './sums.js';

await styles(import.meta.url);
const lights = () => fitted(...LIGHTS); const place = (d) => d.room ?? 'outside';
const ICON = { evening: 'lights', film: 'tv', bright: 'sun', night: 'moon', out: 'door' };
const Bulb = ({ level }) => html`<span class="lights__bulb" data-on=${level > 0 ? 'true' : 'false'} style=${{ '--v': level / 100 }}><${Icon} name="lights" /></span>`;
const switchAll = (list, on, name) => sendAll(list.map((d) => ({ id: d.id, settings: { on } })), `${name} ${on ? 'on' : 'off'}`);

function Now({ h }) {
  void minute.value; const fit = lights(); const all = fit.filter((d) => says(d, 'on')); const quiet = fit.length - all.length; const on = all.filter(activeNow); const draws = on.map((d) => drawOf(d, stateOf(d.id))); const unit = h.tariff.electricity?.unit ?? null; const key = dateKey(h.sim.time()); const used = unit !== null && all.some((d) => h.house.history.daily(`device:${d.id}`).has(key)) ? usedOn(h.house.history, all, key) : null;
  const now = on.length > 0 && unit !== null && draws.every(known) ? `about ${pence((draws.reduce((a, w) => a + w, 0) / 1000) * unit)} an hour` : null; const today = used === null ? null : used < 0.001 ? 'hardly used today' : `${pence(used * unit)} so far today`; const money = [now, today].filter(Boolean).join(', ');
  const dumb = fit.filter((d) => !all.includes(d)); const note = [money && `${money[0].toUpperCase()}${money.slice(1)}`, quiet === 1 ? `${dumb[0].name}: ${silence(dumb[0]).toLowerCase()}` : quiet && `No reading from ${quiet} of ${fit.length}`].filter(Boolean).join('. '); const scenes = h.house.scenes.filter((x) => canDo(x.then, h.house)); if (!fit.length) return null;
  return html`${!all.length ? html`<p class="t-2">${silence(fit.find((d) => stateOf(d.id)?.heard))}. No light is saying whether it is on.</p>` : html`<div class="lights__now"><span class="lights__big">${on.length}</span><p>${!on.length ? (quiet ? 'on that is known' : 'on. The house is dark.') : `on: ${sayPlaces(on.map((d) => roomName(place(d))))}`}<br /><span class="t-2">${note}</span></p><${Button} disabled=${!on.length} icon="moon" onClick=${() => switchAll(on, false, 'All lights')}>All off<//></div>`}
    ${scenes.length > 0 && html`<div class="scenes" role="group" aria-label="Scenes">${scenes.map((x) => html`<button type="button" class="scene" key=${x.id} onClick=${() => scene(x.id)}><${Icon} name=${ICON[x.id] ?? 'scenes'} /><span>${x.name}</span></button>`)}</div>`}`;
}

/** Lights that burn for nobody. Nothing to say when there are none. */
function Forgotten({ h }) {
  void minute.value; const t = h.sim.time(); const list = leftOn(h.house, t, stateOf); if (!list.length) return null; const unit = h.tariff.electricity?.unit ?? null;
  return html`<${Section} title="Left on" side=${list.length > 1 && html`<${Button} small onClick=${() => switchAll(list.map((x) => x.device), false, 'Lights left on')}>Turn all off<//>`}><${Schedule}>${list.map((x) => { const s = stateOf(x.device.id); const w = drawOf(x.device, s); return html`<${Row} key=${x.device.id} lead=${html`<${Bulb} level=${s.level ?? 100} />`} title=${x.device.name} sub=${`Nobody there since ${say.when(x.from)}.${w === null || unit === null ? '' : ` ${pence((((t - x.from) / HOUR) * w * unit) / 1000)} so far.`}`} onOpen=${() => open(x.device.id)} end=${html`<${Button} small onClick=${() => switchAll([x.device], false, x.device.name)}>Turn off<//>`} />`; })}<//><//>`;
}

function Room({ id, name, list }) {
  const on = list.filter((d) => heard(d) && activeNow(d)); const told = list.filter((d) => says(d, 'on')).length; const sure = told === list.length; const dims = on.filter((d) => says(d, 'level')); const level = dims.length ? dims.reduce((a, d) => a + stateOf(d.id).level, 0) / dims.length : null; const at = level === null ? '' : `${Math.round(level)}%`; const all = (v) => switchAll(v ? list : on, v, list.length === 1 ? list[0].name : `${name} lights`);
  return html`<div class="lights__room"><${Row} lead=${html`<${Bulb} level=${on.length ? level ?? 100 : 0} />`} title=${name} sub=${!on.length ? (sure ? 'Off' : told ? `${told} of ${list.length} off, the rest ${silence(list.find((d) => !says(d, 'on'))).toLowerCase()}` : silence(list.find((d) => stateOf(d.id)?.heard))) : list.length === 1 ? at || 'On' : [`${on.length} of ${list.length} on`, at].filter(Boolean).join(', ')} onOpen=${() => (list.length === 1 ? open(list[0].id) : setQuery({ room: id }))} end=${on.length || sure ? html`<${Switch} on=${on.length > 0} label=${`${name} lights`} onChange=${all} />` : html`<${Button} small label=${`${name} lights: turn on`} onClick=${() => all(true)}>Turn on<//>`} />
    ${on.length > 0 && html`<div class="lights__dim"><${Range} value=${level === null ? null : Math.round(level)} min=${1} label=${`${name} brightness`} unit="%" tint="light" onSettle=${(v) => on.forEach((d) => send(d.id, { level: v }))} /></div>`}</div>`;
}
function Floors({ h, outside }) {
  const all = lights(); const rooms = [...inOrder(h.building.rooms), { id: 'outside', name: 'Outside', level: 'outside' }]; const groups = [...h.building.levels.map((l) => ({ id: l.id, name: l.name })), { id: 'outside', name: 'Outside' }];
  return groups.filter((g) => (g.id === 'outside') === !!outside).map((g) => { const mine = rooms.filter((r) => r.level === g.id).map((r) => ({ r, list: all.filter((d) => place(d) === r.id) })).filter((x) => x.list.length); return mine.length > 0 && html`<${Section} key=${g.id} title=${g.name}><${Schedule}>${g.id === 'outside' ? mine[0].list.map((d) => html`<${Room} key=${d.id} id=${d.id} name=${d.name} list=${[d]} />`) : mine.map(({ r, list }) => html`<${Room} key=${r.id} id=${r.id} name=${r.name} list=${list} />`)}<//><//>`; });
}

const Pane = ({ p }) => (known(p) ? html`<span class="lights__blind" style=${{ '--p': p / 100 }}></span>` : html`<${Icon} name="blind" />`);
function Blinds({ h }) {
  const all = fitted('blind'); if (!all.length) return null; const move = (list, position, name) => sendAll(list.map((d) => ({ id: d.id, settings: { position } })), `${name} ${position ? 'up' : 'down'}`); const rooms = inOrder(h.building.rooms).map((r) => ({ r, list: all.filter((d) => d.room === r.id) })).filter((x) => x.list.length); const flat = all.filter((d) => says(d, 'battery') && stateOf(d.id).battery <= 20);
  return html`<${Section} title="Blinds" side=${all.length > 1 && html`<span class="lights__both"><${Button} small onClick=${() => move(all, 100, 'All blinds')}>Raise all<//><${Button} small onClick=${() => move(all, 0, 'All blinds')}>Lower all<//></span>`}><${Schedule}>${rooms.map(({ r, list }) => { const said = list.filter((d) => says(d, 'position')); const p = said.length ? said.reduce((a, d) => a + stateOf(d.id).position, 0) / said.length : null; const low = list.filter((d) => flat.includes(d)); const weak = low.length > 0 && html`${p === null ? '' : '. '}<span class="t-warn">Battery ${Math.min(...low.map((d) => Math.round(stateOf(d.id).battery)))}%</span>`; return html`<${Row} key=${r.id} lead=${html`<${Pane} p=${p} />`} title=${r.name} sub=${html`${p === null ? silence(list.find((d) => stateOf(d.id)?.heard)) : `${p >= 100 ? 'Up' : p <= 0 ? 'Down' : `${Math.round(p)}% open`}${list.length > 1 ? `, ${list.length} blinds` : ''}`}${weak}`} onOpen=${() => (list.length === 1 ? open(list[0].id) : setQuery({ room: r.id }))} end=${p !== null && html`<${Button} small onClick=${() => move(list, p < 50 ? 100 : 0, `${r.name} ${list.length > 1 ? 'blinds' : 'blind'}`)}>${p < 50 ? 'Raise' : 'Lower'}<//>`} />`; })}<//><//>`;
}

function LastDay({ h }) {
  void minute.value; if (!lights().length) return null; const t = h.sim.time(); const lines = litLines(h.house, [...inOrder(h.building.rooms), { id: null, name: 'Outside' }], t).filter((l) => l.spells.length);
  return html`<${Section} title="Last 24 hours">${lines.length ? html`<${Strips} label="When each room was lit" from=${t - DAY} to=${t} rows=${lines.map((l) => ({ name: l.name, tint: 'light', spells: l.spells, said: say.minutes(l.minutes) }))} />` : html`<p class="t-2">${lights().every((d) => says(d, 'on')) ? 'No light was on.' : 'Not known. No light has been seen to change.'}</p>`}<//>`;
}

const WARMTH = [{ id: 2200, label: 'Candle' }, { id: 2700, label: 'Warm' }, { id: 4000, label: 'Neutral' }, { id: 5500, label: 'Daylight' }];
/** One room, each light and blind on its own. */
function RoomSheet({ id }) {
  const mine = [...lights(), ...fitted('blind')].filter((d) => d.room === id); const lit = mine.filter((d) => d.kind !== 'blind' && activeNow(d)); const k = lit.map((d) => stateOf(d.id).kelvin).find(known) ?? null; const near = k && WARMTH.reduce((a, w) => (Math.abs(w.id - k) < Math.abs(a.id - k) ? w : a)).id;
  return html`<${Sheet} title=${roomName(id)} onClose=${() => setQuery({ room: null })}><div class="lights__sheet" role="list">${mine.map((d) => { const s = stateOf(d.id); const blind = d.kind === 'blind'; return html`<div class="lights__one" key=${d.id}><${Row} lead=${blind ? html`<${Pane} p=${s.position} />` : html`<${Bulb} level=${s.on ? s.level ?? 100 : 0} />`} title=${d.name} sub=${describe(d, s)} onOpen=${() => open(d.id)} end=${blind ? null : html`<${Flick} d=${d} />`} />
    <div class="lights__dim"><${Range} value=${says(d, blind ? 'position' : 'level') ? Math.round(blind ? s.position : s.level) : null} min=${blind ? 0 : 1} step=${blind ? 5 : 1} label=${blind ? `${d.name}, how far open` : `${d.name} brightness`} unit="%" tint="light" onSettle=${(v) => send(d.id, blind ? { position: v } : { level: v, on: true })} /></div></div>`; })}
    ${lit.length > 0 && html`<div class="field"><span>Colour</span><${Segmented} label="Colour" value=${near} onChange=${(kelvin) => lit.forEach((d) => send(d.id, { kelvin }))} options=${WARMTH} /></div>`}</div><//>`;
}

export default function Lights({ route }) {
  if (!ready()) return html`<${NotYet} title="Lights and blinds" />`; const h = home.value; const room = h.building.rooms.find((r) => r.id === route.query.room);
  if (!fitted(...LIGHTS, 'blind').length) return html`<${Page} title="Lights and blinds"><${NotLinked} icon="lights" title="No light is linked yet" kinds=${[...LIGHTS, 'blind']} what="the lights and blinds" layer="light">Once they are, every room is one line here: on or off, how bright, and one press to turn off the whole house. Lights left on for nobody are named.<//><//>`;
  return html`<${Page} title="Lights and blinds" acts=${html`<${Button} icon="house" label="See it on the drawing" href="#/house?layer=light" />`}>
    <div class="cols cols--2"><div>${lights().length ? html`<${Now} h=${h} /><${Forgotten} h=${h} /><${Floors} h=${h} />` : html`<${NotLinked} title="No light is linked yet" what="the lights">Once they are, every room is one line here: on or off, and how bright.<//>`}</div><div><${Floors} h=${h} outside /><${Blinds} h=${h} /><${LastDay} h=${h} /></div></div>${room && html`<${RoomSheet} id=${room.id} key=${room.id} />`}<//>`;
}
