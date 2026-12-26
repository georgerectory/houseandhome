// event.js - one thing in the diary: who, how long, another time.
import { html, useState } from '../../vendor/ui.js';
import { Button, Icon, Row, Schedule, Segmented, Sheet } from '../../ui/kit.js';
import { rows, today } from '../../data/store.js';
import { members } from '../../data/session.js';
import { goals } from '../../data/mine.js';
import { goalsFor } from '../../domain/joined.js';
import { link } from '../../shell/router.js';
import { now } from '../../data/now.js';
import { HOUR, MIN } from '../../kernel/time.js';
import { calendar, fileName, hand } from './ics.js';
import { endOf, moved, readLine, span, timesOf } from './sums.js';
import { change, sayWhen } from './parts.js';

const LONG = [{ id: '30', label: '30 min' }, { id: '60', label: '1 h' }, { id: '120', label: '2 h' }, { id: '240', label: '4 h' }, { id: 'day', label: 'All day' }];
export function EventSheet({ e, onClose }) {
  const [q, set] = useState(''); const at = span(e); const r = q.trim() ? readLine(`x ${q}`, { today: today(), day: at.from, at: 0 }) : null; const to = r && (r.key !== at.from || r.minutes !== null || r.days > 1) ? moved(e, r) : null;
  const long = e.all_day ? 'day' : String(Math.round((endOf(e) - e.starts_at) / MIN)); const who = new Set(e.people ?? []); const towards = goalsFor(e, goals());
  const last = (v) => change(e, v === 'day' ? timesOf({ key: at.from, minutes: null, days: 1 }) : { starts_at: e.all_day ? e.starts_at + 9 * HOUR : e.starts_at, ends_at: (e.all_day ? e.starts_at + 9 * HOUR : e.starts_at) + +v * MIN, all_day: false }, `${e.title}: ${LONG.find((l) => l.id === v).label.toLowerCase()}`);
  return html`<${Sheet} title=${e.title} onClose=${onClose}><div class="stack"><p class="calendar-when">${sayWhen(e)}${e.location && html`<small>${e.location}</small>`}${e.notes && html`<small>${e.notes}</small>`}</p>
    <form class="calendar-move" onSubmit=${(x) => { x.preventDefault(); if (to) { change(e, to, `${e.title}: ${sayWhen(to)}`); set(''); } }}><label class="seek"><${Icon} name="clock" class="t-2" /><span class="sr">Another time</span><input value=${q} onInput=${(x) => set(x.target.value)} placeholder="Move to Tuesday 3pm" autocomplete="off" enterkeyhint="done" /></label>${to && html`<div class="calendar-add__is"><span class="grow">${sayWhen(to)}</span><${Button} kind="main" type="submit" onClick=${() => { change(e, to, `${e.title}: ${sayWhen(to)}`); set(''); }}>Move<//></div>`}</form>
    ${at.from === at.to && html`<div class="calendar-ask"><span>How long</span><div><${Segmented} label="How long" options=${LONG} value=${long} onChange=${last} /></div></div>`}
    ${members.value.length > 1 && html`<div class="calendar-ask"><span>Who</span><div class="flow">${members.value.map((p) => html`<${Button} key=${p.id} pressed=${who.has(p.id) ? 'true' : 'false'} onClick=${() => { const next = new Set(who); if (next.has(p.id)) next.delete(p.id); else next.add(p.id); change(e, { people: [...next] }, `${e.title}: ${members.value.filter((m) => next.has(m.id)).map((m) => m.name).join(' and ') || 'nobody'}`); }}>${p.name}<//>`)}</div></div>`}
    ${towards.length > 0 && html`<${Schedule}>${towards.map((g) => html`<${Row} key=${g.id} icon="goals" title=${g.title} sub="A goal this is towards" href=${link('goals', g.id)} />`)}<//>`}
    <div class="flow"><${Button} icon="out" onClick=${() => hand(calendar({ events: [e], stamp: now() }), fileName(e.title, e.starts_at))}>Calendar file<//><${Button} kind="quiet" onClick=${() => { change(e, { status: 'cancelled' }, `${e.title}: taken out`); onClose(); }}>Take it out<//></div></div><//>`;
}
export const find = (id) => rows('events').find((e) => e.id === id && e.status !== 'cancelled') ?? null;
