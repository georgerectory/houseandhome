// Network: whether the internet is up, how the Wi-Fi reaches each room,
// and everything that is joined to it.
import { html } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Figures, Figure, Segmented, State, Icon, styles } from '../../ui/kit.js';
import { TimeChart, Bars, AsTable, dayName, num } from '../../ui/charts.js';
import { KIND_ICON } from '../../ui/icons.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { home, stateOf, ofKind, minute, beat, roomName } from '../../home/runtime.js';
import { open } from '../../home/control.js';
import { ready, heard, says, NotYet } from '../../home/ready.js';
import { Drawing } from '../house/drawing.js';
import { DAY, MIN, addDays, dateKey } from '../../kernel/time.js';
import { known, NOT_KNOWN } from '../../kernel/capabilities.js';
import { boxes, joined, byRoom, outages, measured, since, counted, signalWord, signalBars } from './sums.js';

await styles(import.meta.url);
const speed = (v) => (v < 10 ? v.toFixed(1) : String(Math.round(v)));
const short = (d) => (d.kind === 'router' ? 'Router' : d.name.replace(/^Access point, /, '').replace(/^./, (c) => c.toUpperCase()));
const Signal = ({ db }) => html`<span class="network__bars" aria-hidden="true">${[1, 2, 3, 4].map((n) => html`<i key=${n} data-on=${n <= signalBars(db) ? 'true' : null} style=${{ '--n': n }}></i>`)}</span>`;

function Now({ h, cuts }) {
  void beat.value; const r = ofKind('router').find((d) => d.status === 'in_use'); if (!r) return html`<p class="t-2">No router is linked to the house yet.</p>`; const s = stateOf(r.id); if (!heard(r) || !known(s.up)) return html`<p class="network__is"><${Icon} name="network" />Not known</p><p class="t-2">${heard(r) ? 'The router answers, and has not said whether the internet is up.' : s.heard ? `The router has not answered since ${say.past(s.heard)}.` : 'The router has never been heard from.'}</p>`; const last = cuts.at(-1); const t = h.sim.time(); const began = since(h.house.history, t); const speeds = counted(h.house.history, t) && says(r, 'down', 'upload'); const of = (v) => (known(v) ? `of ${Math.round(v)}` : null); const tell = known(s.latency);
  return html`<p class=${`network__is ${s.up ? '' : 't-warn'}`}><${Icon} name=${s.up ? 'network' : 'alert'} class=${s.up ? 't-network' : ''} />${s.up ? 'Internet up' : 'Internet down'}</p>
    <p class="t-2">${!s.up ? `${last?.now ? `Since ${say.when(last.from)}. ` : ''}Everything in the house still works.` : last ? `Last away ${say.past(last.from)}, for ${say.minutes((last.to - last.from) / MIN)}.` : began === null ? 'No record of it yet.' : t - began > 6.9 * DAY ? 'Not away once in the last seven days.' : `Not away once since ${say.past(began)}, when the record begins.`}</p>
    ${s.up && (speeds || tell) && html`<div class="gap-t"><${Figures} across=${(speeds ? 2 : 0) + (tell ? 1 : 0)}>${speeds && html`<${Figure} label="Coming in" value=${speed(s.down)} unit="Mb/s" note=${of(s.capDown)} /><${Figure} label="Going out" value=${speed(s.upload)} unit="Mb/s" note=${of(s.capUp)} />`}${tell && html`<${Figure} label="Reply" value=${Math.round(s.latency)} unit="ms" note=${s.latency < 50 ? 'Fine for calls' : 'Calls may lag'} />`}<//></div>`}`;
}

const CHARTS = { reply: { label: 'Reply', unit: ' ms', digits: 0, series: [['latency', 'Reply time', 'network']] }, use: { label: 'Use', unit: ' Mb/s', digits: 1, series: [['down', 'Coming in', 'network'], ['up', 'Going out', 'water']] }, line: { label: 'Line', unit: ' Mb/s', digits: 0, series: [['capDown', 'What the line can carry', 'network']] } };
function LastDay({ h, show }) {
  void minute.value; const t = h.sim.time(); const id = show in CHARTS ? show : 'reply'; const c = CHARTS[id];
  return html`<${Section} title="Last day" side=${html`<${Segmented} label="Measure" value=${id} onChange=${(x) => setQuery({ show: x === 'reply' ? null : x })} options=${Object.entries(CHARTS).map(([k, x]) => ({ id: k, label: x.label }))} />`}><${TimeChart} label=${c.series[0][1]} unit=${c.unit} digits=${c.digits} from=${t - DAY} to=${t} area=${c.series.length === 1} series=${c.series.map(([key, name, tint]) => ({ name, tint, points: h.house.history.range(key, t - DAY, t) }))} /><//>`;
}

function Reach({ h }) {
  if (!h.building || !h.graph) return null; const list = byRoom(h.house, h.building); if (!list.length) return null; const weak = list.filter((x) => x.worst < -67); const poor = list[0];
  return html`<${Section} title="Wi-Fi in each room" side=${html`<a href="#/house?layer=network">Larger</a>`}><div class="network__draw"><${Drawing} layer="network" onRoom=${(hit) => { if (hit?.room) location.hash = `#/house?layer=network&room=${hit.room}`; }} /></div>
    <${Schedule} label="Weakest rooms">${weak.length ? weak.map((x) => html`<${Row} key=${x.room.id} lead=${html`<${Signal} db=${x.worst} />`} title=${x.room.name} sub=${`${signalWord(x.worst)} in the furthest corner. Video may stutter there`} href=${`#/house?layer=network&room=${x.room.id}`} />`) : html`<${Row} icon="check" tint="network" title="Good enough for video everywhere" sub=${`Weakest: the far corner of ${poor.room.name}, still ${signalWord(poor.worst).toLowerCase()}`} />`}<//>
    <p class="t-s t-2 gap-t">Worked out from the drawing, not measured.</p><//>`;
}

function Joined({ h, on }) {
  void minute.value; const mid = (id) => { const n = h.graph?.nodes.get(id); return n ? { x: n.x, y: n.y, level: n.level } : null; }; const all = joined(h.house, h.house.people(), mid, stateOf); const aps = boxes(h.house); const tabs = [...aps.map((d) => ({ id: d.id, label: short(d), n: all.filter((x) => x.via === d.id).length })), { id: 'cable', label: 'Cable', n: all.filter((x) => x.cable).length }].filter((x) => x.n); const lost = all.filter((x) => !x.cable && !x.via); if (!all.length) return null; const dark = all.filter((x) => x.device && !heard(x.device)).length;
  const at = tabs.some((x) => x.id === on) ? on : tabs[0]?.id; const list = (at === 'cable' ? all.filter((x) => x.cable) : all.filter((x) => x.via === at).sort((a, b) => a.db - b.db)).concat(at === tabs[0]?.id ? lost : []); const box = h.house.device(at); const bs = box && stateOf(at);
  return html`<${Section} title="What is joined" side=${dark ? `${all.length - dark} of ${all.length} answering` : `${all.length} things, ${all.filter((x) => x.cable).length} by cable`}><div class="network__pick"><${Segmented} label="Joined through" value=${at} onChange=${(id) => setQuery({ on: id })} options=${tabs.map((x) => ({ id: x.id, label: `${x.label} ${x.n}` }))} /></div>
    <${Schedule}>${box && html`<${Row} icon="network" tint=${heard(box) ? 'network' : null} title=${box.name} sub=${`${roomName(box.room)}${box.kind === 'access_point' && box.cable ? ', on a cable' : ''}`} onOpen=${() => open(box.id)} end=${bs.heard ? html`<span class=${heard(box) ? '' : 't-warn'}>${heard(box) ? 'Working' : 'Not answering'}</span>` : html`<span class="t-2">${NOT_KNOWN}</span>`} />`}
    ${list.map((x) => { const s = x.device && stateOf(x.device.id); const busy = heard(x.device) && ((s.rx ?? 0) >= 0.1 || (s.tx ?? 0) >= 0.1); return html`<${Row} key=${x.id} icon=${x.device ? KIND_ICON[x.device.kind] : 'phone'} title=${x.name} sub=${`${x.device ? roomName(x.device.room ?? 'outside') : x.room ? roomName(x.room) : 'At home'}${busy ? `. ${(s.rx ?? 0) >= (s.tx ?? 0) ? `${speed(s.rx)} Mb/s in` : `${speed(s.tx)} Mb/s out`}` : ''}`} onOpen=${x.device ? () => open(x.device.id) : null} end=${s && !s.heard ? html`<span class="t-2">${NOT_KNOWN}</span>` : s?.online === false ? html`<span class="t-2">Not answering</span>` : x.cable ? html`<span class="t-2">Cable</span>` : x.db === null ? html`<span class="t-2">${NOT_KNOWN}</span>` : html`<span class="network__sig">${x.db < -67 ? html`<span>${signalWord(x.db)}</span>` : html`<span class="sr">${signalWord(x.db)}</span>`}<${Signal} db=${x.db} /></span>`} />`; })}<//>${list.some((x) => !x.cable && !x.read && x.db !== null && (!x.device || heard(x.device))) && html`<p class="t-s t-2 gap-t">A thing that does not give its own signal is judged from the drawing.</p>`}<//>`;
}

function Used({ h }) {
  void minute.value; const key = dateKey(h.sim.time()); const gb = h.house.history.daily('gb'); const list = Array.from({ length: 8 }, (_, i) => addDays(key, i - 7)).map((k, i) => ({ key: k, label: i === 7 ? 'Today' : dayName(k), value: gb.get(k) ?? null, faint: i === 7 })); const full = list.slice(0, 7).filter((x) => gb.has(x.key)); if (!full.length) return null; const mean = full.reduce((a, x) => a + x.value, 0) / full.length;
  return html`<${Section} title="Data used" side=${`${Math.round(mean)} GB a day`}><${Bars} label="Data each day" bars=${list} unit=" GB" digits=${0} tint="network" line=${{ value: mean }} height=${150} /><p class="t-s t-2">In and out together. About ${(Math.round((mean * 365) / 1200) * 100).toLocaleString('en-GB')} GB a month, which matters only on a line with a limit.</p><${AsTable} head=${['Day', 'GB']} rows=${list.map((x) => [say.day(x.key), num(x.value, 0)])} /><//>`;
}

const Cuts = ({ h, cuts }) => { void minute.value; const t = h.sim.time(); return html`<${Section} title="Times away" side="Seven days"><${Schedule}>${!measured(h.house.history, t) ? html`<${Row} icon="info" title="Not known" sub="There is no record of the line yet" />` : cuts.length ? [...cuts].reverse().map((c) => html`<${Row} key=${c.from} icon="alert" tint="warn" title=${`${say.past(c.from).replace(/^./, (x) => x.toUpperCase())}${c.now ? ', still away' : ` to ${say.clock(c.to)}`}`} end=${say.minutes((c.to - c.from) / MIN)} />`) : html`<${Row} icon="check" tint="network" title="None" sub=${`${t - since(h.house.history, t) > 6.9 * DAY ? '' : `Since ${say.past(since(h.house.history, t))}. `}Checked each minute for a day, each quarter of an hour before that`} />`}<//><//>`; };

const Later = () => html`<${Section} title="Not fitted"><${Schedule}><${Row} off icon="link" title="Backup line" sub="Starlink or mobile. Without it, no reaching the house from away when the internet drops" end=${html`<${State} is="planned" />`} /><${Row} off icon="eye" title="Strangers on the Wi-Fi" sub="Shown once the router's own list is linked" end=${html`<${State} is="planned" />`} /><${Row} off icon="drawings" title="Where the cables run" sub="To be drawn before walls are closed" end=${html`<${State} is="planned">Not recorded<//>`} /><//><//>`;

export default function Network({ route }) {
  if (!ready()) return html`<${NotYet} title="Network" />`; const h = home.value; void minute.value; const cuts = outages(h.house.history, h.sim.time());
  return html`<${Page} title="Network"><div class="cols cols--2"><div><${Now} h=${h} cuts=${cuts} /><${Reach} h=${h} /><${LastDay} h=${h} show=${route.query.show} /></div>
    <div><${Joined} h=${h} on=${route.query.on} /><${Cuts} h=${h} cuts=${cuts} /><${Used} h=${h} /><${Later} /></div></div><//>`;
}
