// Warmth and air: how every room is, what is warming or airing it, and
// what the heating will do next.
import { html } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, Segmented, State, Note, Icon, styles } from '../../ui/kit.js';
import { TimeChart } from '../../ui/charts.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { home, stateOf, ofKind, beat, minute, roomName } from '../../home/runtime.js';
import { open, send, sendAll } from '../../home/control.js';
import { ready, heard, says, Flick, NotYet } from '../../home/ready.js';
import { DeviceRow } from '../house/device-row.js';
import { purpose } from '../../kernel/places.js';
import { known, NOT_KNOWN } from '../../kernel/capabilities.js';
import { DAY, dateKey } from '../../kernel/time.js';
import { heatPlan, boilerRan, meanLine, airWord, dampHours, losing } from './sums.js';

await styles(import.meta.url);
const deg = (v) => `${v.toFixed(1)}\u00b0`; const short = (v) => `${+v.toFixed(1)}\u00b0`;
const fitted = (...k) => ofKind(...k).filter((d) => d.status === 'in_use');

const Nudge = ({ value, label, onStep }) => html`<div class="climate__nudge" role="group" aria-label=${label}><${Button} kind="quiet" icon="minus" label=${`${label}: cooler`} onClick=${() => onStep(-0.5)} /><output>${value}</output><${Button} kind="quiet" icon="plus" label=${`${label}: warmer`} onClick=${() => onStep(0.5)} /></div>`;
const inRange = (v) => Math.min(28, Math.max(5, v)); const step = (id, by) => { const { target } = stateOf(id); send(id, { target: inRange(target + by) }); };

function Whole({ h }) {
  void beat.value; const fit = fitted('radiator'); if (!fit.length) return html`<p class="t-2">No radiator is linked to the house yet.</p>`; const rads = fit.filter((d) => says(d, 'temp')); const mean = rads.reduce((a, d) => a + stateOf(d.id).temp, 0) / rads.length; const quiet = fit.length - rads.length; const warming = fit.filter((d) => heard(d) && stateOf(d.id).heating).length; const boiler = fitted('boiler').find((d) => says(d, 'kw')); const sure = fit.every((d) => says(d, 'heating')); const set = fit.filter((d) => says(d, 'target')); const targets = [...new Set(set.map((d) => stateOf(d.id).target))]; const out = h.sim.weather()?.temp ?? h.house.history.range('outside', h.sim.time() - DAY / 8, h.sim.time()).findLast((p) => p[1] !== null)?.[1] ?? null;
  const line = h.sim.faults.has('boiler') ? 'The boiler is not answering.' : warming ? `Heating ${warming} of ${fit.length} rooms.` : !sure ? 'Whether it is heating is not known.' : boiler && stateOf(boiler.id).kw > 0.05 ? 'Rooms warm enough. Heating water.' : 'Every room is warm enough.';
  return html`${rads.length ? html`<div class="climate__now"><span class="climate__big">${deg(mean)}</span><p>${out === null ? 'indoors' : `indoors, ${Math.round(out)}\u00b0 outside`}<br /><span class="t-2">${line}${quiet ? ` No reading from ${quiet} of ${fit.length} radiators.` : ''}</span></p></div>` : html`<p>Not known<br /><span class="t-2">No radiator has said how warm it is.${warming ? ` ${line}` : ''}</span></p>`}
    ${set.length > 0 && html`<${Schedule}><${Row} icon="house" title="Every room" sub="Radiators set to" end=${html`<${Nudge} label="Every room" value=${targets.length === 1 ? short(targets[0]) : 'Mixed'} onStep=${(by) => { const to = targets.length === 1 ? targets[0] + by : null; sendAll(set.map((d) => ({ id: d.id, settings: { target: inRange(stateOf(d.id).target + by) } })), to ? `Every room to ${short(to)}` : `Every room ${by > 0 ? 'up' : 'down'} half a degree`); }} />`} /><//>`}`;
}

function Room({ h, r }) {
  const c = h.house.roomClimate(r.id); const rad = fitted('radiator').find((d) => d.room === r.id); const rail = fitted('towel_rail').find((d) => d.room === r.id); if (!c) return null; const to = rad ?? rail ?? fitted('motion').find((d) => d.room === r.id); const rs = heard(rad) ? stateOf(rad.id) : null; const on = says(rail, 'on') ? stateOf(rail.id).on : null; const wet = c.humidity > 65;
  const doing = rs?.heating ? 'Heating' : rs?.heating === false && known(rs.target) && known(c.temp) ? (c.temp > rs.target + 0.4 ? 'Over' : 'Holding') : rad ? (known(c.temp) || known(c.humidity) ? 'Radiator not known' : null) : rail ? `Towel rail ${known(on) ? (on ? 'on' : 'off') : 'not known'}` : null; const air = known(c.humidity) && html`<span class=${wet ? 't-water' : ''}>${Math.round(c.humidity)}% ${wet ? 'damp' : 'humid'}</span>`;
  return html`<${Row} lead=${known(c.temp) ? html`<span class=${`climate__t ${rs?.heating || on ? 't-heat' : ''}`}>${deg(c.temp)}</span>` : html`<${Icon} name="climate" />`} title=${r.name} sub=${doing || air ? html`${doing ? `${doing}${air ? '. ' : ''}` : ''}${air}` : NOT_KNOWN} onOpen=${() => open(to.id)} end=${rad ? says(rad, 'target') && html`<${Nudge} label=${r.name} value=${short(rs.target)} onStep=${(by) => step(rad.id, by)} />` : rail && html`<${Flick} d=${rail} />`} />`;
}

function Next({ h }) {
  void minute.value; const p = heatPlan(h.house, h.sim.time());
  return html`<${Section} title="Next" side=${html`<a href="#/automations">Automations</a>`}><${Schedule}>${p.due.map((x) => html`<${Row} key=${x.rule.id} icon="clock" title=${x.text} sub=${x.rule.name === x.text ? null : x.rule.name} end=${html`<span class="row__when">${say.when(x.at)}</span>`} />`)}${p.waits.map((x) => html`<${Row} key=${x.rule.id} icon="walk" title=${x.text} sub=${x.when} />`)}<//><//>`;
}

const MEASURES = { warmth: { label: 'Warmth', key: 'temp', unit: '\u00b0', tint: 'heat', digits: 1 }, humidity: { label: 'Humidity', key: 'humidity', unit: '%', tint: 'water', digits: 0, line: { value: 65, label: 'Damp over 65%' } }, air: { label: 'Air', key: 'co2', unit: ' ppm', tint: 'network', digits: 0, line: { value: 800, label: 'Fresh under 800' } } };
function Day({ h, q }) {
  void minute.value; const t = h.sim.time(); const m = MEASURES[q.show] ?? MEASURES.warmth; const H = h.house.history; const rooms = m.key === 'co2' ? h.building.rooms.filter((r) => fitted('purifier').some((d) => d.room === r.id)) : h.building.rooms; const room = rooms.find((r) => r.id === q.room); const keys = (room ? [room] : rooms).map((r) => `${m.key}:${r.id}`); const points = meanLine(H, keys, t - DAY, t); const name = room?.name ?? (m.key === 'co2' && rooms.length === 1 ? rooms[0].name : 'Every room, mean');
  if (!rooms.length) return null; const series = [{ name, tint: m.tint, points }]; const air = m.key === 'temp' ? H.range('outside', t - DAY, t) : []; if (air.some((p) => p[1] !== null)) series.push({ name: 'Outside', tint: 'usual', points: air });
  return html`<${Section} title="The last day"><div class="climate__pick"><${Segmented} label="Measure" value=${Object.keys(MEASURES).find((k) => MEASURES[k] === m)} onChange=${(id) => setQuery({ show: id === 'warmth' ? null : id })} options=${Object.entries(MEASURES).map(([id, x]) => ({ id, label: x.label }))} />
    <select aria-label="Room" value=${room?.id ?? ''} onChange=${(e) => setQuery({ room: e.target.value || null })}><option value="">Every room, mean</option>${rooms.map((r) => html`<option key=${r.id} value=${r.id}>${r.name}</option>`)}</select></div>
    <${TimeChart} label=${`${m.label}, ${name}`} series=${series} unit=${m.unit} digits=${m.digits} floor=${null} from=${t - DAY} to=${t} line=${m.line} height=${200} /><//>`;
}

function Air({ h }) {
  void minute.value; const t = h.sim.time(); const clean = fitted('purifier').filter((d) => says(d, 'co2') || says(d, 'pm25')); const kit = ofKind('purifier', 'fan', 'aircon', 'heater', 'extractor'); const damp = h.building.rooms.map((r) => ({ r, hours: dampHours(h.house.history, r.id, t) })).filter((x) => x.hours >= 1);
  const fans = html`<${Section} title="Fans, purifiers, cooling"><${Schedule}>${[...kit].sort((a, b) => (a.status === 'in_use' ? 0 : 1) - (b.status === 'in_use' ? 0 : 1)).map((d) => html`<${DeviceRow} key=${d.id} d=${d} where />`)}<//><//>`; if (!clean.length && !damp.length) return kit.length ? fans : null;
  return html`<${Section} title="Air"><${Schedule}>${clean.map((d) => { const s = stateOf(d.id); return html`<${Row} key=${`air-${d.id}`} icon="air" tint="network" title=${roomName(d.room)} sub=${[known(s.co2) && `${s.co2} ppm carbon dioxide`, known(s.pm25) && `dust ${s.pm25} \u00b5g/m\u00b3`].filter(Boolean).join(', ')} end=${known(s.co2) && html`<span class=${s.co2 > 1500 ? 't-warn' : ''}>${airWord(s.co2)}</span>`} />`; })}
    ${damp.map(({ r, hours }) => html`<${Row} key=${`damp-${r.id}`} icon="water" tint="water" title=${`${r.name}: damp`} sub=${`Over 65% for ${say.minutes(hours * 60)} of the last day`} />`)}<//>
    ${fans}<//>`;
}

function Boiler({ h }) {
  void minute.value; const b = fitted('boiler')[0]; if (!b) return null; if (!heard(b)) return html`<${Section} title="Boiler"><${Schedule}><${Row} icon="climate" title=${NOT_KNOWN} onOpen=${() => open(b.id)} /><//><//>`; const s = stateOf(b.id); const t = h.sim.time(); const kwh = h.house.history.daily('gas').get(dateKey(t)) ?? null; const ran = boilerRan(h.house.history, t);
  return html`<${Section} title="Boiler"><${Schedule}><${Row} icon="climate" tint=${s.on ? 'heat' : null} title=${h.sim.faults.has('boiler') ? 'Not answering' : !known(s.kw) ? (s.on ? 'Firing' : NOT_KNOWN) : s.kw > 0.05 ? `Firing at ${s.kw.toFixed(1)} kW` : 'Resting'} sub=${[ran !== null && `Ran ${say.minutes(ran)} today.`, kwh !== null && `${say.kwh(kwh)} of gas${h.tariff.gas ? `, ${say.pounds(kwh * h.tariff.gas.unit, true)}` : ''}.`].filter(Boolean).join(' ') || null} onOpen=${() => open(b.id)} end=${h.sim.faults.has('boiler') && html`<${State} is="attention" />`} /><//><//>`;
}

export default function Climate({ route }) {
  if (!ready()) return html`<${NotYet} title="Warmth and air" />`; const h = home.value; const hall = h.building.rooms.find((r) => purpose(r) === 'hall')?.id; void minute.value; const gone = losing(h.house, hall, stateOf);
  return html`<${Page} title="Warmth and air" acts=${html`<${Button} icon="house" label="See it on the drawing" href="#/house?layer=heat" />`}>
    ${gone.length > 0 && html`<div class="stack-s climate__notes">${gone.map((x) => html`<${Note} key=${x.device.id} kind="warn" title=${`${x.device.name} open`}>${x.heating ? `${roomName(x.room)} radiator is on. Heat is going out.` : `Into the ${roomName(x.room).toLowerCase()}.`}<//>`)}</div>`}
    <div class="cols cols--2"><div><${Whole} h=${h} />
      ${h.building.levels.map((l) => html`<${Section} key=${l.id} title=${l.name}><${Schedule}>${h.building.rooms.filter((r) => r.level === l.id).map((r) => html`<${Room} key=${r.id} h=${h} r=${r} />`)}<//><//>`)}</div>
    <div><${Next} h=${h} /><${Day} h=${h} q=${route.query} /><${Air} h=${h} /><${Boiler} h=${h} /></div></div><//>`;
}
