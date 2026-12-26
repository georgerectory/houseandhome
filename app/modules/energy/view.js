// Energy and water: a smart meter of our own. Now, today, the week, and
// what could be spent less, each worked out from the readings.
import { html, useRef, useState } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Figures, Figure, Segmented, State, styles } from '../../ui/kit.js';
import { TimeChart, Bars, Shares, AsTable, dayName, num } from '../../ui/charts.js';
import { KIND_ICON } from '../../ui/icons.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { home, stateOf, ofKind, beat, minute, roomName } from '../../home/runtime.js';
import { open } from '../../home/control.js';
import { ready, says, Flick, NotYet } from '../../home/ready.js';
import { KINDS, tintOf, holdable, known, NOT_KNOWN } from '../../kernel/capabilities.js';
import { DAY, HOUR, addDays, atClock, clock, dateKey } from '../../kernel/time.js';
import { days, alwaysOn, byDevice, perDegree, only } from '../../domain/energy.js';
import { FUELS, priced, whole, priceAt, quarters, hours, running, usual, usualBy, drawing, cheapest, savings, nightWater } from './sums.js';
import { Dial } from './dial.js';

await styles(import.meta.url);
const TABS = [{ id: 'now', label: 'Now' }, { id: 'today', label: 'Today' }, { id: 'week', label: 'Week' }, { id: 'save', label: 'Save' }];
const pence = (v) => (v < 0.995 ? `${(v * 100).toFixed(v < 0.0995 ? 1 : 0)}p` : say.pounds(v, true));
const amount = (f, v) => (!known(v) ? NOT_KNOWN : f === 'water' ? `${Math.round(v)} L` : say.kwh(v));
const gap = (now, was) => { const d = now - was; return Math.abs(d) < 0.05 ? 'As usual' : `${pence(Math.abs(d))} ${d > 0 ? 'over' : 'under'} usual`; };

function Now({ h }) {
  void beat.value; void minute.value; const t = h.sim.time(); const [span, setSpan] = useState('hour'); const order = useRef({}); const meter = (k, key) => { const d = ofKind(k).find((x) => x.status === 'in_use'); return d ? { ...stateOf(d.id), told: says(d, key) } : null; }; const m = meter('elec_meter', 'watts'); const gas = meter('gas_meter', 'kw'); const water = meter('water_meter', 'lpm'); const firing = gas?.told && gas.kw > 0.05; const cost = (kw) => (h.tariff.gas ? `${pence(kw * h.tariff.gas.unit)} an hour` : 'Boiler on');
  const others = (gas || water) && html`<${Figures}>${gas && html`<${Figure} icon="climate" tint="heat" label="Gas" value=${gas.told ? gas.kw.toFixed(1) : '-'} unit=${gas.told ? 'kW' : ''} note=${!gas.told ? NOT_KNOWN : firing ? cost(gas.kw) : 'Boiler resting'} />`}${water && html`<${Figure} icon="water" tint="water" label="Water" value=${water.told ? water.lpm.toFixed(1) : '-'} unit=${water.told ? 'L/min' : ''} note=${!water.told ? NOT_KNOWN : water.lpm > 0.05 ? 'Running' : 'Nothing running'} />`}<//>`;
  if (!m?.told) return html`<p>Not known<br /><span class="t-2">The electricity meter is not saying what is in use.</span></p>${others}`;
  const line = h.house.history.range('watts', t - DAY, t); const near = line.filter((p) => p[0] >= t - HOUR && p[1] !== null).map((p) => p[1]); const key = dateKey(t); const peak = line.filter((p) => p[1] !== null && dateKey(p[0]) === key).reduce((a, p) => (!a || p[1] > a[1] ? p : a), null);
  const unit = priceAt(h.tariff, 'electricity', t); const use = drawing(h.house, m.watts, stateOf); const base = line.filter((p) => p[1] !== null).length > 1200 ? alwaysOn(h.house, t).kw * 1000 : null;
  // Put in order once a minute, so rows do not swap under a finger.
  const ids = use.list.map((x) => x.id); if (order.current.at !== minute.value || ids.length !== order.current.ids.length || ids.some((id) => !order.current.ids.includes(id))) order.current = { at: minute.value, ids }; use.list.sort((a, b) => order.current.ids.indexOf(a.id) - order.current.ids.indexOf(b.id));
  return html`<div class="cols cols--2"><div>
    <div class="energy__meter"><${Dial} watts=${m.watts} base=${base} low=${Math.min(...near, m.watts)} high=${Math.max(...near, m.watts)} cost=${`${pence((m.watts / 1000) * unit)} an hour`} />
      <ul class="legend">${base !== null && html`<li class="s-usual"><i></i>Always on ${say.watts(base)}</li>`}<li class="s-power"><i></i>Last hour</li>${peak && html`<li>Highest today ${say.watts(peak[1])} at ${clock(peak[0])}</li>`}</ul></div>
    ${others}
    <${Section} title="Electricity" side=${html`<${Segmented} label="How far back" value=${span} onChange=${setSpan} options=${[{ id: 'hour', label: 'Hour' }, { id: 'day', label: 'Day' }]} />`}><${TimeChart} label="Electricity" unit=" W" from=${span === 'hour' ? t - HOUR : t - DAY} to=${t} series=${[{ name: 'Electricity', tint: 'power', points: span === 'hour' ? line.filter((p) => p[0] >= t - HOUR) : line }]} /><//></div>
    <div><${Section} title="Using it now" side=${`${pence((m.watts / 1000) * unit)} an hour`}><${Schedule}>
      ${use.list.map((x) => { const d = x.device; const fig = html`<span class="row__fig">${say.watts(x.watts)}</span>`; return d ? html`<${Row} key=${x.id} icon=${KIND_ICON[d.kind]} tint=${tintOf(d.kind)} title=${d.name} sub=${roomName(d.room ?? 'outside')} onOpen=${() => open(d.id)} end=${html`${fig}${holdable(d.kind) && KINDS[d.kind].caps.includes('onoff') && html`<${Flick} d=${d} />`}`} />` : html`<${Row} key=${x.id} icon="network" tint="network" title=${x.name} sub=${`${x.count} devices`} href="#/network" end=${fig} />`; })}
      ${use.idle.count > 0 && html`<${Row} icon="moon" title="On standby" sub=${`${use.idle.count} things under 5 W`} href="#/energy?show=save" end=${html`<span class="row__fig">${say.watts(use.idle.watts)}</span>`} />`}
      <${Row} icon="info" title="Everything else" sub="On the meter, with no name" end=${html`<span class="row__fig">${say.watts(use.rest)}</span>`} /><//><//></div></div>`;
}

const FuelTabs = ({ value, extra = [], has }) => html`<${Segmented} label="Which" value=${value} onChange=${(id) => setQuery({ of: id })} options=${[...extra, ...has.map((id) => ({ id, label: FUELS[id].name }))]} />`;

function Today({ h, of, T, has }) {
  void minute.value; const t = h.sim.time(); const key = dateKey(t); const from = atClock(key, 0); const H = h.house.history; if (!H.daily('kwh').has(key)) return html`<p class="t-2">Nothing read from the meter today.</p>`; const d = days(H, T, key, 1)[0]; const read = has.filter((id) => known(d.cost[id])); const R = Object.fromEntries(read.map((id) => [id, T[id]])); const u = usual(H, R, key); const began = H.range('watts', from, t).find((x) => x[1] !== null)?.[0] ?? from; const line = running(H, R, key, t); line.push([t, d.total]); const by = u ? usualBy(u, from, t) : null; const f = has.includes(of) ? of : 'electricity';
  const used = hours(quarters(H, f, key, t)); const nowHour = Math.floor((t - from) / HOUR); const bars = used.map((v, i) => ({ key: i, label: String(i).padStart(2, '0'), value: i > nowHour ? u?.hours[f][i] ?? null : v, faint: i > nowHour })); const top = used.reduce((a, v, i) => ((v ?? 0) > (used[a] ?? 0) ? i : a), 0);
  const had = { electricity: d.kwh, gas: d.gas, water: d.litres };
  return html`<div class="cols cols--2"><div>
    <p class="energy__big">${say.pounds(d.total, true)}</p><p class="t-2">${began - from > HOUR ? `since ${clock(began)}, when readings began` : 'so far today'}${only(read)}${by !== null ? `. ${gap(d.total, by)} at this hour.` : ''}</p>
    ${u && html`<${TimeChart} label="Cost today" unit="" digits=${2} from=${from} to=${from + DAY} area=${false} series=${[{ name: 'Today', tint: 'power', points: line }, { name: `Usual, from ${u.n} days`, tint: 'usual', points: u.line.map((v, i) => [from + i * 9e5, v]) }]} /><p class="t-s t-2">In pounds. If the rest of the day is usual it ends near ${say.pounds(d.total + u.total - by, true)}.</p>`}
    <div class="gap-t"><${Figures} across=${3}>${has.map((id) => html`<${Figure} key=${id} label=${FUELS[id].name} value=${read.includes(id) ? say.pounds(d.cost[id], true) : '-'} note=${amount(id, had[id])} />`)}<//></div></div>
    <div><${Section} title="Hour by hour">${has.length > 1 && html`<${FuelTabs} value=${f} has=${has} />`}<${Bars} label=${`${FUELS[f].name} each hour`} bars=${bars} unit=${` ${FUELS[f].unit}`} tint=${FUELS[f].tint} digits=${f === 'water' ? 0 : 1} at=${top} />
      <p class="t-s t-2">${used[top] > 0 ? `Most between ${String(top).padStart(2, '0')}:00 and ${String(top + 1).padStart(2, '0')}:00.` : used.some(known) ? 'None used yet.' : 'Not known for today.'}${u ? ' Hours to come are drawn faint, at their usual.' : ''}</p>
      <${AsTable} head=${['Hour', FUELS[f].unit, 'Usual']} rows=${used.map((v, i) => [`${String(i).padStart(2, '0')}:00`, num(v, 1), num(u?.hours[f][i], 1)])} /><//>
    <${Section} title="What used electricity" side="Today"><${Shares} parts=${byDevice(h.house, key, 1, 6)} unit="kWh" digits=${2} /><//></div></div>`;
}

function Week({ h, of, T, has }) {
  void minute.value; const t = h.sim.time(); const key = dateKey(t); const H = h.house.history; const all = days(H, T, key, 8); const full = all.slice(0, 7).filter((d) => whole(H, d.key, has)); if (!full.length) return html`<p class="t-2">The first full day is still to come. A week is shown from then on.</p>`; const n = full.length; const list = [...full, all[7]]; const f = has.includes(of) ? of : 'cost'; const val = (d) => (f === 'cost' ? d.total : d[FUELS[f].daily]); const mean = full.reduce((a, d) => a + val(d), 0) / n; const sum = mean * n; const dear = full.reduce((a, d) => (val(d) > val(a) ? d : a)); const cold = full.reduce((a, d) => (d.degreeDays > a.degreeDays ? d : a)); const leaky = has.includes('gas') ? perDegree(full) : null; const night = nightWater(H, key);
  const said = (v) => (f === 'cost' ? say.pounds(v, true) : amount(f, v));
  return html`<div class="cols cols--2"><div>
    <p class="energy__big">${said(sum)}</p><p class="t-2">in ${n === 7 ? 'seven days' : `${n} full ${n === 1 ? 'day' : 'days'}`}${f === 'cost' ? only(has) : ''}. ${said(mean)} a day</p><div class="gap-t"><${FuelTabs} value=${f} has=${has} extra=${[{ id: 'cost', label: 'Cost' }]} /></div>
    <${Bars} label=${f === 'cost' ? 'Cost each day' : `${FUELS[f].name} each day`} bars=${list.map((d, i) => ({ key: d.key, label: i === n ? 'Today' : dayName(d.key), value: val(d), faint: i === n }))} unit=${f === 'cost' ? '' : ` ${FUELS[f].unit}`} digits=${f === 'cost' ? 2 : f === 'water' ? 0 : 1} tint=${f === 'cost' ? 'power' : FUELS[f].tint} line=${{ value: mean }} height=${200} at=${full.indexOf(dear)} />
    <p class="t-s t-2">${f === 'cost' ? 'In pounds, standing charges in. ' : ''}The dashed line is the mean day.</p>
    <${AsTable} head=${['Day', ...has.map((id) => FUELS[id].name), 'Cost']} rows=${list.map((d) => [say.day(d.key), ...has.map((id) => amount(id, d[FUELS[id].daily])), say.pounds(d.total, true)])} /></div>
    <div><${Section} title="What stands out"><${Schedule}>
      <${Row} icon="calendar" title=${`${say.day(dear.key)} was the most, ${said(val(dear))}`} sub=${!(cold.degreeDays > 0) ? null : cold.key === dear.key && f !== 'water' ? 'It was the coldest day too.' : `Coldest day: ${say.weekday(cold.key)}.`} />
      ${leaky && html`<${Row} icon="climate" title=${`${leaky.toFixed(1)} kWh of gas for each degree of cold`} sub="Per day, against 15.5°. Insulation should bring it down." />`}
      ${night !== null && html`<${Row} icon="water" title=${night > 0.05 ? `Water ran all night, ${night.toFixed(1)} L/min` : 'No slow leak'} sub=${night > 0.05 ? 'It never stopped between 01:00 and 05:00.' : 'The meter stood still between 01:00 and 05:00.'} end=${night > 0.05 && html`<${State} is="attention" />`} />`}<//><//>
    <${Section} title="What used electricity" side=${n === 7 ? 'The same seven days' : 'The same days'}><${Shares} parts=${byDevice(h.house, full.at(-1).key, n)} unit="kWh" /><//></div></div>`;
}

const Worth = (x) => html`<${Row} key=${x.id} title=${x.title} sub=${x.working} href=${x.href} end=${html`<span class="row__fig">${pence(x.week)}<small class="t-2"> a week</small></span>`} />`;
function Save({ h, T, has }) {
  void minute.value; const t = h.sim.time(); const list = savings({ house: h.house, tariff: T, t, folk: h.sim.folk?.all, rooms: h.building.rooms }); const read = Array.from({ length: 7 }, (_, i) => addDays(dateKey(t), -i - 1)).filter((k) => whole(h.house.history, k)).length; const best = cheapest(T, t); const p = (v) => `${+(v * 100).toFixed(1)}p`; const later = ofKind('washer', 'dishwasher', 'vacuum'); const shift = later.reduce((a, d) => a + [...h.house.history.daily(`device:${d.id}`)].slice(-8, -1).reduce((b, [, v]) => b + v, 0), 0); const none = ofKind('solar', 'home_battery', 'charger').filter((d) => d.status !== 'in_use');
  return html`<div class="cols cols--2"><div><${Section} title="What would save most" side=${list.length ? (read === 7 ? 'Last 7 days' : `From ${read} full ${read === 1 ? 'day' : 'days'}`) : null}>${!list.length && html`<p class="t-2">Nothing to go on until a full day has been read.</p>`}<${Schedule}>${list.filter((x) => !x.fixed).map(Worth)}<//><//>
    ${list.some((x) => x.fixed) && html`<${Section} title="What never sleeps"><${Schedule}>${list.filter((x) => x.fixed).map(Worth)}<//><//>`}</div>
    <div><${Section} title="When to run things"><${Schedule}>${best ? html`<${Row} icon="clock" title=${`${say.when(best.from)} to ${clock(best.to)}`} sub=${`Cheapest two hours: ${p(best.price)} against ${p(priceAt(T, 'electricity', t))} now.`} />` : html`<${Row} icon="clock" title="Any time" sub=${`Electricity is ${p(T.electricity.unit)} all day, so the hour makes no difference.`} />`}
      ${!best && shift > 0.5 && html`<${Row} icon="appliances" title=${`${say.kwh(shift)} a week could wait for the night`} sub=${`Washing, dishes and the vacuum. Each penny a night price is cheaper would be worth ${say.pounds(shift * 0.52)} a year.`} />`}<//><//>
    <${Section} title="Prices used" side=${h.feed !== 'hub' && html`<${State} is="simulated">Invented<//>`}><${Schedule}><${Row} icon="energy" title="Electricity" end=${html`<span>${p(T.electricity.unit)} a kWh, ${p(T.electricity.standing)} a day</span>`} />${T.gas && html`<${Row} icon="climate" title="Gas" end=${html`<span>${p(T.gas.unit)} a kWh, ${p(T.gas.standing)} a day</span>`} />`}${T.water && html`<${Row} icon="water" title="Water" end=${html`<span>${say.pounds(T.water.perLitre * 1000, true)} a 1,000 L, ${p(T.water.standing)} a day</span>`} />`}<//><//>
    ${none.length > 0 && html`<${Section} title="Not fitted"><${Schedule}>${none.map((d) => html`<${Row} key=${d.id} off icon=${KIND_ICON[d.kind]} title=${d.name} onOpen=${() => open(d.id)} end=${html`<${State} is="planned" />`} />`)}<//><//>`}</div></div>`;
}

export default function Energy({ route }) {
  if (!ready()) return html`<${NotYet} title="Energy and water" />`; const h = home.value; const show = TABS.some((x) => x.id === route.query.show) ? route.query.show : 'now'; const View = { now: Now, today: Today, week: Week, save: Save }[show]; const all = priced(h.house, h.tariff); const T = Object.fromEntries(Object.entries(all).filter(([id]) => h.house.history.daily(FUELS[id].daily).size)); const has = Object.keys(T);
  return html`<${Page} title="Energy and water" acts=${html`<${Segmented} label="When" value=${show} onChange=${(id) => setQuery({ show: id === 'now' ? null : id, of: null })} options=${TABS} />`}>${T.electricity ? html`<${View} h=${h} of=${route.query.of} T=${T} has=${has} />` : all.electricity ? html`<p>Not known<br /><span class="t-2">The electricity meter has said nothing yet.</span></p>` : html`<p class="t-2">No electricity meter is linked to the house yet.</p>`}<//>`;
}
