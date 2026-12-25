// clear.js - the days that are free for something big, and what would go
// in them.
import { html, useState } from '../../vendor/ui.js';
import { Button, Icon, Schedule, Section, Segmented, Sheet } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { route, setQuery } from '../../shell/router.js';
import { rows } from '../../data/store.js';
import { busyWith, fits, place, runsOf } from './sums.js';
import { putIn, Quick } from './parts.js';

const SIZE = [{ id: '1', label: '1 day' }, { id: '2', label: '2 days' }, { id: '3', label: '3 or more' }];
/** Sat 16 and Sun 17 Jan; Fri 26 to Mon 29 Mar. */
export const sayRun = (r) => (r.key === r.to ? say.day(r.key) : `${r.key.slice(0, 7) === r.to.slice(0, 7) ? say.day(r.key).split(' ').slice(0, 2).join(' ') : say.day(r.key)} ${r.days.length === 2 ? 'and' : 'to'} ${say.day(r.to)}`);
const sayTime = (j) => `${j.setting === 'outdoor' ? 'Outside, ' : ''}${say.minutes(j.duration_max_minutes ?? j.duration_min_minutes)}`;
/** How long it is, and the sky if it is known. */
function howBig(run) {
  const n = run.days.length; const sky = run.days.filter((d) => d.weather); const wet = sky.filter((d) => d.weather.dryHours < 5); const on = (l) => (l.length === n ? '' : ` on ${say.weekday(l[0].key)}`);
  return [n > 1 ? `${n} days` : `${Math.round(run.days[0].free)} h`, wet.length ? `wet${on(wet)}` : sky.length ? `dry${on(sky)}` : null].filter(Boolean).join(', ');
}
const busy = (run) => run.days.map((d) => ({ d, on: busyWith(rows('events'), d.key) })).filter((x) => x.on.length).map(({ d, on }) => html`<small key=${d.key}>${run.days.length > 1 ? `${say.day(d.key).slice(0, 3)}: ` : ''}${on.join(', ')}</small>`);
export const putJob = (run, j) => putIn({ title: j.title, kind: 'work', location: j.room_name ?? null, ...place(rows('events'), run, j) });
const Job = ({ run, j, day }) => html`<div class="calendar-job" role="listitem"><a href=${`#/projects/${j.id}`}>${j.title}<small>${sayTime(j)}${day ? ` on ${say.weekday(day)}` : ''}</small></a><${Button} small icon="plus" label=${`Put ${j.title} in the diary`} onClick=${() => putJob(run, j)} /></div>`;

export function Clear({ days, plan }) {
  const size = route.value.query.for ?? '1'; const [n, more] = useState(5); const all = runsOf(days).filter((r) => r.days.length >= +size); const planned = (r) => plan.filter((p) => p.key >= r.key && p.key <= r.to);
  return html`<${Section} title="Clear days" side=${html`<${Segmented} label="How long is needed" options=${SIZE} value=${size} onChange=${(v) => { more(5); setQuery({ for: v === '1' ? null : v }); }} />`}>
    ${!all.length ? html`<p class="empty">None in the next year.</p>` : html`<div class="calendar-runs">${all.slice(0, n).map((r) => html`<div class="calendar-run" key=${r.key}><button type="button" class="calendar-run__head" onClick=${() => setQuery({ clear: r.key })}><span class="grow"><b>${sayRun(r)}</b><small>${howBig(r)}</small>${busy(r)}</span><${Icon} name="right" class="t-2" /></button>${planned(r).length > 0 && html`<${Schedule} label=${`What would fill ${sayRun(r)}`}>${planned(r).flatMap((p) => { const one = p.taking === 1 && r.days.length > 1; const at = one ? { key: p.key, to: p.key, days: r.days.filter((d) => d.key === p.key) } : r; return p.jobs.map((j) => html`<${Job} key=${j.id} run=${at} j=${j} day=${one ? p.key : null} />`); })}<//>`}</div>`)}</div>`}
    ${all.length > n && html`<${Button} kind="quiet" icon="down" onClick=${() => more(n + 10)}>Later ones<//>`}<//>`;
}

/** One run: everything that would go in it, or something else. */
export function RunSheet({ run, jobs, onClose }) {
  const list = fits(run, jobs);
  return html`<${Sheet} title=${sayRun(run)} onClose=${onClose}><div class="stack"><p class="calendar-when calendar-when--run">${howBig(run)}${busy(run)}</p>
    ${list.length > 0 && html`<${Schedule} label="What would fit">${list.map((j) => html`<${Job} key=${j.id} run=${run} j=${j} />`)}<//>`}
    <${Quick} day=${run.key} label="Something else" placeholder=${list.length ? 'Something else' : 'Paint the hall 10am for 5 hours'} done=${onClose} /></div><//>`;
}
