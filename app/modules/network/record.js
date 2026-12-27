// record.js - the line itself: how fast it is and how soon it answers now,
// the last 24 hours, the times it was away, and what went through it.
import { html } from '../../vendor/ui.js';
import { Section, Schedule, Row, Figures, Figure, Segmented, State } from '../../ui/kit.js';
import { TimeChart, Bars, AsTable, dayName, num } from '../../ui/charts.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { stateOf, minute, beat } from '../../home/runtime.js';
import { says } from '../../home/ready.js';
import { DAY, MIN, addDays, dateKey } from '../../kernel/time.js';
import { known } from '../../kernel/capabilities.js';
import { measured, since, counted } from './sums.js';
import { speed } from './words.js';

/** Whether it was ever away, in a sentence. */
function Steady({ h, cuts }) {
  const t = h.sim.time(); const last = cuts.at(-1); const began = since(h.house.history, t);
  return html`<p class="network-is"><strong>${last?.now ? 'Away now.' : last ? `Last away ${say.past(last.from)}.` : began === null ? 'No record of the line yet.' : 'Not away once.'}</strong> ${last?.now ? `Since ${say.when(last.from)}. Everything in the house still works.` : last ? `For ${say.minutes((last.to - last.from) / MIN)}.` : began === null ? '' : t - began > 6.9 * DAY ? 'In the last seven days.' : `Since ${say.past(began)}, when the record begins.`}</p>`;
}
function Now({ h, router }) {
  void beat.value; const s = router && stateOf(router.id); if (!s?.up) return null; const speeds = counted(h.house.history, h.sim.time()) && says(router, 'down', 'upload'); const tell = says(router, 'latency'); const of = (v) => (known(v) ? `of ${Math.round(v)}` : null); if (!speeds && !tell) return null;
  return html`<${Section} title="Now"><${Figures} across=${(speeds ? 2 : 0) + (tell ? 1 : 0)}>${speeds && html`<${Figure} label="Coming in" value=${speed(s.down)} unit="Mb/s" note=${of(s.capDown)} /><${Figure} label="Going out" value=${speed(s.upload)} unit="Mb/s" note=${of(s.capUp)} />`}${tell && html`<${Figure} label="Reply" value=${Math.round(s.latency)} unit="ms" note=${s.latency < 50 ? 'Fine for calls' : 'Calls may lag'} />`}<//><//>`;
}

const CHARTS = { reply: { label: 'Reply', unit: ' ms', digits: 0, series: [['latency', 'Reply time', 'network']] }, use: { label: 'Use', unit: ' Mb/s', digits: 1, series: [['down', 'Coming in', 'network'], ['up', 'Going out', 'water']] }, line: { label: 'Line', unit: ' Mb/s', digits: 0, series: [['capDown', 'What the line can carry', 'network']] } };
function LastDay({ h, show }) {
  void minute.value; const t = h.sim.time(); const id = show in CHARTS ? show : 'reply'; const c = CHARTS[id];
  return html`<${Section} title="Last 24 hours" side=${html`<${Segmented} label="Measure" value=${id} onChange=${(x) => setQuery({ show: x === 'reply' ? null : x })} options=${Object.entries(CHARTS).map(([k, x]) => ({ id: k, label: x.label }))} />`}><${TimeChart} label=${c.series[0][1]} unit=${c.unit} digits=${c.digits} from=${t - DAY} to=${t} area=${c.series.length === 1} series=${c.series.map(([key, name, tint]) => ({ name, tint, points: h.house.history.range(key, t - DAY, t) }))} /><//>`;
}

function Used({ h }) {
  void minute.value; const key = dateKey(h.sim.time()); const gb = h.house.history.daily('gb'); const list = Array.from({ length: 8 }, (_, i) => addDays(key, i - 7)).map((k, i) => ({ key: k, label: i === 7 ? 'Today' : dayName(k), value: gb.get(k) ?? null, faint: i === 7 })); const full = list.slice(0, 7).filter((x) => gb.has(x.key)); if (!full.length) return null; const mean = full.reduce((a, x) => a + x.value, 0) / full.length;
  return html`<${Section} title="Data used" side=${`Average ${Math.round(mean)} GB a day`}><${Bars} label="Data each day" bars=${list} unit=" GB" digits=${0} tint="network" line=${{ value: mean }} height=${150} /><p class="t-s t-2">In and out together. About ${(Math.round((mean * 365) / 1200) * 100).toLocaleString('en-GB')} GB a month, which matters only on a line with a limit.</p><${AsTable} head=${['Day', 'GB']} rows=${list.map((x) => [say.day(x.key), num(x.value, 0)])} /><//>`;
}

const Cuts = ({ h, cuts }) => { void minute.value; const t = h.sim.time(); return html`<${Section} title="Times away" side="Last 7 days"><${Schedule}>${!measured(h.house.history, t) ? html`<${Row} icon="info" title="Not known" sub="There is no record of the line yet" />` : cuts.length ? [...cuts].reverse().map((c) => html`<${Row} key=${c.from} icon="alert" tint="warn" title=${`${say.past(c.from).replace(/^./, (x) => x.toUpperCase())}${c.now ? ', still away' : ` to ${say.clock(c.to)}`}`} end=${say.minutes((c.to - c.from) / MIN)} />`) : html`<${Row} icon="check" tint="network" title="None" sub=${`${t - since(h.house.history, t) > 6.9 * DAY ? '' : `Since ${say.past(since(h.house.history, t))}. `}Checked each minute for a day, each quarter of an hour before that`} />`}<//><//>`; };

export function Record({ h, router, cuts, show }) {
  return html`<${Steady} h=${h} cuts=${cuts} /><div class="cols cols--2"><div><${Now} h=${h} router=${router} /><${LastDay} h=${h} show=${show} /></div><div><${Cuts} h=${h} cuts=${cuts} /><${Used} h=${h} />
    <${Section} title="Not fitted"><${Schedule}><${Row} off icon="link" title="Backup line" sub="Starlink or mobile. Without it, no reaching the house from away when the internet drops" end=${html`<${State} is="planned" />`} /><//><//></div></div>`;
}
