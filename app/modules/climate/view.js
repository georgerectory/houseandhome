// Warmth and air: how every room is, what is warming or airing it, and
// what the heating will do next.
import { html } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, Segmented, State, Note, Icon, styles } from '../../ui/kit.js';
import { TimeChart, AsTable, num } from '../../ui/charts.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { home, stateOf, beat, minute, roomName, unlinked } from '../../home/runtime.js';
import { open, send, sendAll } from '../../home/control.js';
import { ready, heard, says, Flick, NotYet } from '../../home/ready.js';
import { DeviceRow } from '../house/device-row.js';
import { fitted, silence, NotLinked, Longer } from '../house/first.js';
import { inOrder, numbers } from '../house/common.js';
import { purpose } from '../../kernel/places.js';
import { known, NOT_KNOWN } from '../../kernel/capabilities.js';
import { DAY, HOUR, dateKey } from '../../kernel/time.js';
import { heatPlan, boilerRan, averageLine, airWord, dampHours, losing, hasRead } from './sums.js';

await styles(import.meta.url);
const deg = (v) => `${v.toFixed(1)}\u00b0`; const short = (v) => `${+v.toFixed(1)}\u00b0`; const average = (list) => list.reduce((a, v) => a + v, 0) / list.length;
const WARM = ['radiator', 'towel_rail', 'boiler', 'motion']; const KIT = ['purifier', 'fan', 'aircon', 'heater', 'extractor'];

const Nudge = ({ value, label, onStep }) => html`<div class="climate__nudge" role="group" aria-label=${label}><${Button} kind="quiet" icon="minus" label=${`${label}: cooler`} onClick=${() => onStep(-0.5)} /><output>${value}</output><${Button} kind="quiet" icon="plus" label=${`${label}: warmer`} onClick=${() => onStep(0.5)} /></div>`;
const inRange = (v) => Math.min(28, Math.max(5, v)); const step = (id, by) => { const { target } = stateOf(id); send(id, { target: inRange(target + by) }); };
const outsideNow = (h) => { const t = h.sim.time(); return h.sim.weather()?.temp ?? h.house.history.range('outside', t - DAY / 8, t).findLast((p) => p[1] !== null)?.[1] ?? null; };

/** How warm it is with only room sensors to say so. */
function Sensed({ h }) {
  void beat.value; const temps = h.building.rooms.map((r) => h.house.roomClimate(r.id)?.temp).filter(known); if (!temps.length) return null; const out = outsideNow(h);
  return html`<div class="climate__now"><span class="climate__big">${deg(average(temps))}</span><p>${out === null ? 'indoors' : `indoors, ${Math.round(out)}\u00b0 outside`}<br /><span class="t-2">${temps.length === 1 ? 'From the one room that is measured.' : `The average of ${temps.length} rooms.`}</span></p></div>`;
}
function Whole({ h }) {
  void beat.value; const fit = fitted('radiator'); if (!fit.length) return html`<${Sensed} h=${h} />`; const rads = fit.filter((d) => says(d, 'temp')); const quiet = fit.filter((d) => !rads.includes(d)); const warming = fit.filter((d) => heard(d) && stateOf(d.id).heating).length; const boiler = fitted('boiler').find((d) => says(d, 'kw')); const sure = fit.every((d) => says(d, 'heating')); const set = fit.filter((d) => says(d, 'target')); const targets = [...new Set(set.map((d) => stateOf(d.id).target))]; const out = outsideNow(h);
  const line = h.sim.faults.has('boiler') ? 'The boiler is not answering.' : warming ? (fit.length === 1 ? 'The radiator is on.' : `Heating ${warming} of ${fit.length} rooms.`) : !sure ? 'Whether it is heating is not known.' : boiler && stateOf(boiler.id).kw > 0.05 ? 'Rooms warm enough. Heating water.' : fit.length === 1 ? 'Warm enough, so the radiator is off.' : 'Every room is warm enough.';
  const dumb = quiet.length === 1 ? `${quiet[0].name}: ${silence(quiet[0]).toLowerCase()}.` : quiet.length ? `No reading from ${quiet.length} of ${fit.length} radiators.` : '';
  return html`${rads.length ? html`<div class="climate__now"><span class="climate__big">${deg(average(rads.map((d) => stateOf(d.id).temp)))}</span><p>${out === null ? 'indoors' : `indoors, ${Math.round(out)}\u00b0 outside`}<br /><span class="t-2">${[line, dumb].filter(Boolean).join(' ')}</span></p></div>` : html`<p>${silence(fit.find((d) => stateOf(d.id)?.heard))}<br /><span class="t-2">No radiator is saying how warm it is.${warming ? ` ${line}` : ''}</span></p>`}
    ${set.length > 1 && html`<${Schedule}><${Row} icon="house" title="Every room" sub="Radiators set to" end=${html`<${Nudge} label="Every room" value=${targets.length === 1 ? short(targets[0]) : 'Mixed'} onStep=${(by) => { const to = targets.length === 1 ? targets[0] + by : null; sendAll(set.map((d) => ({ id: d.id, settings: { target: inRange(stateOf(d.id).target + by) } })), to ? `Every room to ${short(to)}` : `Every room ${by > 0 ? 'up' : 'down'} half a degree`); }} />`} /><//>`}`;
}

/** One room. Its line says what is happening, and nothing when nothing is:
 *  a room holding its warmth has only its damp to tell. */
function Room({ h, r }) {
  const c = h.house.roomClimate(r.id); const rad = fitted('radiator').find((d) => d.room === r.id); const rail = fitted('towel_rail').find((d) => d.room === r.id); if (!c) return null; const to = rad ?? rail ?? fitted('motion').find((d) => d.room === r.id); const rs = heard(rad) ? stateOf(rad.id) : null; const on = says(rail, 'on') ? stateOf(rail.id).on : null; const wet = c.humidity > 65; const mute = !known(c.temp) && !known(c.humidity);
  const doing = mute ? silence(to) : rad && !rs ? `Radiator ${silence(rad).toLowerCase()}` : rs?.heating ? 'Heating' : !rad && rail ? `Towel rail ${known(on) ? (on ? 'on' : 'off') : silence(rail).toLowerCase()}` : null;
  return html`<${Row} lead=${known(c.temp) ? html`<span class=${`climate__t ${rs?.heating || on ? 't-heat' : ''}`}>${deg(c.temp)}</span>` : html`<${Icon} name="climate" />`} title=${r.name} sub=${html`${doing}${doing && known(c.humidity) ? '. ' : ''}${known(c.humidity) && html`<span class=${wet ? 't-water' : ''}>${Math.round(c.humidity)}% humidity${wet ? ', damp' : ''}</span>`}`} onOpen=${() => open(to.id)} end=${rad ? says(rad, 'target') && html`<${Nudge} label=${r.name} value=${short(rs.target)} onStep=${(by) => step(rad.id, by)} />` : rail && html`<${Flick} d=${rail} />`} />`;
}
const Floors = ({ h }) => h.building.levels.map((l) => { const rooms = inOrder(h.building.rooms.filter((r) => r.level === l.id && h.house.roomClimate(r.id))); return rooms.length > 0 && html`<${Section} key=${l.id} title=${l.name}><${Schedule}>${rooms.map((r) => html`<${Room} key=${r.id} h=${h} r=${r} />`)}<//><//>`; });

/** What the heating will do by itself. Each leads to its rule, where it
 *  can be run now: going to bed early is the change of plan made most. */
function Next({ h }) {
  void minute.value; const p = heatPlan(h.house, h.sim.time()); if (!p.due.length && !p.waits.length) return null; const to = (x) => `#/automations?rule=${encodeURIComponent(x.rule.id)}`;
  return html`<${Section} title="Next" side=${html`<a href="#/automations">Automations</a>`}><${Schedule}>${p.due.map((x) => html`<${Row} key=${x.rule.id} icon="clock" title=${x.text} sub=${x.rule.name === x.text ? null : x.rule.name} href=${to(x)} end=${html`<span class="row__when">${say.when(x.at)}</span>`} />`)}${p.waits.map((x) => html`<${Row} key=${x.rule.id} icon="walk" title=${x.text} sub=${x.when} href=${to(x)} />`)}<//><//>`;
}

const MEASURES = { warmth: { label: 'Warmth', key: 'temp', unit: '\u00b0', tint: 'heat', digits: 1 }, humidity: { label: 'Humidity', key: 'humidity', unit: '%', tint: 'water', digits: 0, line: { value: 65, label: 'Damp over 65%' } }, air: { label: 'Air', key: 'co2', unit: ' ppm', tint: 'network', digits: 0, line: { value: 800, label: 'Fresh under 800' } } };
const LONGER = { temp: 'warmth', humidity: 'damp' };
function Day({ h, q }) {
  void minute.value; const t = h.sim.time(); const H = h.house.history; const rooms = (m) => inOrder(h.building.rooms).filter((r) => (m.key === 'co2' || h.house.roomClimate(r.id)) && hasRead(H, `${m.key}:${r.id}`, t - DAY, t)); const offered = Object.entries(MEASURES).filter(([, x]) => rooms(x).length); if (!offered.length) return null;
  const [id, m] = offered.find(([k]) => k === q.show) ?? offered[0]; const here = rooms(m); const room = here.length === 1 ? here[0] : here.find((r) => r.id === q.room); const name = room?.name ?? 'Average of every room';
  const series = [{ name, tint: m.tint, points: averageLine(H, (room ? [room] : here).map((r) => `${m.key}:${r.id}`), t - DAY, t) }];
  // One room alone is drawn at its own size: on a line that ran down to
  // the frost outside, its own ups and downs would vanish.
  const air = m.key === 'temp' && !room ? H.range('outside', t - DAY, t) : []; if (air.some((p) => p[1] !== null)) series.push({ name: 'Outside', tint: 'usual', points: air });
  return html`<${Section} title="Last 24 hours" side=${LONGER[m.key] && html`<${Longer} see=${LONGER[m.key]} />`}><div class="climate__pick">${offered.length > 1 && html`<${Segmented} label="Measure" value=${id} onChange=${(k) => setQuery({ show: k === offered[0][0] ? null : k })} options=${offered.map(([k, x]) => ({ id: k, label: x.label }))} />`}
    ${here.length > 1 && html`<select aria-label="Room" value=${room?.id ?? ''} onChange=${(e) => setQuery({ room: e.target.value || null })}><option value="">Average of every room</option>${here.map((r) => html`<option key=${r.id} value=${r.id}>${r.name}</option>`)}</select>`}</div>
    <${TimeChart} label=${`${m.label}, ${name}`} series=${series} unit=${m.unit} digits=${m.digits} floor=${null} from=${t - DAY} to=${t} line=${m.line} height=${200} />
    <${AsTable} head=${['Hour', ...series.map((s) => s.name)]} rows=${numbers(series, t - DAY, t, HOUR).map(([at, ...v]) => [`${dateKey(at) === dateKey(t) ? '' : 'Yesterday '}${say.clock(at)}`, ...v.map((x) => (x === null ? 'No reading' : `${num(x, m.digits)}${m.unit}`))])} /><//>`;
}

const WORST = 3;
function Air({ h }) {
  void minute.value; const t = h.sim.time(); const clean = fitted('purifier').filter((d) => says(d, 'co2') || says(d, 'pm25')); const kit = fitted(...KIT); const damp = inOrder(h.building.rooms).filter((r) => h.house.roomClimate(r.id)).map((r) => ({ r, hours: dampHours(h.house.history, r.id, t) })).filter((x) => x.hours >= 1).sort((a, b) => b.hours - a.hours); const more = damp.length - WORST;
  return html`${(clean.length > 0 || damp.length > 0) && html`<${Section} title="Air"><${Schedule}>${damp.slice(0, WORST).map(({ r, hours }) => html`<${Row} key=${`damp-${r.id}`} icon="water" tint="water" title=${`${r.name}: damp`} sub=${`Over 65% humidity for ${say.minutes(hours * 60)} of the last 24 hours`} />`)}${more > 0 && html`<${Row} icon="water" tint="water" title=${`And ${more} more ${more === 1 ? 'room' : 'rooms'}`} />`}
    ${clean.map((d) => { const s = stateOf(d.id); return html`<${Row} key=${`air-${d.id}`} icon="air" tint="network" title=${roomName(d.room)} sub=${[known(s.co2) && `${Math.round(s.co2).toLocaleString('en-GB')} ppm carbon dioxide`, known(s.pm25) && `dust ${s.pm25} \u00b5g/m\u00b3`].filter(Boolean).join(', ')} end=${known(s.co2) && html`<span class=${s.co2 > 1500 ? 't-warn' : ''}>${airWord(s.co2)}</span>`} />`; })}<//><//>`}
    ${kit.length > 0 && html`<${Section} title="Fans and air"><${Schedule}>${kit.map((d) => html`<${DeviceRow} key=${d.id} d=${d} where />`)}<//><//>`}`;
}

function Boiler({ h }) {
  void minute.value; const b = fitted('boiler')[0]; if (!b) return null; const gone = h.sim.faults.has('boiler') || !heard(b); const s = stateOf(b.id); const t = h.sim.time(); const kwh = h.house.history.daily('gas').get(dateKey(t)) ?? null; const ran = boilerRan(h.house.history, t);
  const today = [ran !== null && `Ran ${say.minutes(ran)} today.`, kwh !== null && `${say.kwh(kwh)} of gas${h.tariff.gas ? `, ${say.pounds(kwh * h.tariff.gas.unit, true)}` : ''}.`];
  return html`<${Section} title="Boiler"><${Schedule}><${Row} icon="climate" tint=${s.on && !gone ? 'heat' : null} title=${gone ? (s.heard ? 'Not answering' : NOT_KNOWN) : !known(s.kw) ? (s.on ? 'Firing' : NOT_KNOWN) : s.kw > 0.05 ? `Firing at ${s.kw.toFixed(1)} kW` : 'Standing by'} sub=${[gone && s.heard && 'It may still be heating. Look at its own display.', ...today].filter(Boolean).join(' ') || null} onOpen=${() => open(b.id)} end=${gone && s.heard && html`<${State} is="attention" />`} /><//><//>`;
}

export default function Climate({ route }) {
  if (!ready()) return html`<${NotYet} title="Warmth and air" />`; const h = home.value; void minute.value;
  if (!fitted(...WARM, ...KIT).length) return html`<${Page} title="Warmth and air"><${NotLinked} icon="climate" title="No heating is linked yet" kinds=${[...WARM, ...KIT]} what="the radiators, the boiler and the room sensors" layer="heat">Once it is, every room is one line here: how warm it is, how damp, and a nudge up or down. It also says what the heating will do next.<//><//>`;
  const hall = h.building.rooms.find((r) => purpose(r) === 'hall')?.id; const gone = unlinked.value ? [] : losing(h.house, hall, stateOf);
  return html`<${Page} title="Warmth and air" acts=${html`<${Button} icon="house" label="See it on the drawing" href="#/house?layer=heat" />`}>
    ${gone.length > 0 && html`<div class="stack-s climate__notes">${gone.map((x) => html`<${Note} key=${x.device.id} kind="warn" title=${`${x.device.name} open`}>${x.heating ? `${roomName(x.room)} radiator is on. Heat is going out.` : `Into the ${roomName(x.room).toLowerCase()}.`}<//>`)}</div>`}
    <div class="cols cols--2"><div><${Whole} h=${h} /><${Floors} h=${h} />${!fitted('radiator').length && html`<${NotLinked} title="No radiator is linked yet" what="the radiators">Once they are, each room can be nudged up or down here, and this says what the heating will do next.<//>`}</div>
    <div><${Next} h=${h} /><${Day} h=${h} q=${route.query} /><${Air} h=${h} /><${Boiler} h=${h} /></div></div><//>`;
}
