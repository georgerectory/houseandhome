// event.js - one thing in the diary: who, how long, another time.
import { html, useState } from '../../vendor/ui.js';
import { Button, Icon, Row, Schedule, Segmented, Sheet } from '../../ui/kit.js';
import { rows, today } from '../../data/store.js';
import { diary } from '../../data/diary.js';
import { EditSheet, mayEdit } from '../../home/edit.js';
import { members } from '../../data/session.js';
import { goals } from '../../data/mine.js';
import { goalsFor, peopleIn } from '../../domain/joined.js';
import { link, setQuery } from '../../shell/router.js';
import { now } from '../../data/now.js';
import { HOUR, MIN } from '../../kernel/time.js';
import { calendar, fileName, hand } from './ics.js';
import { endOf, moved, readLine, span, timesOf } from './sums.js';
import { change, sayAgain, sayWhen } from './parts.js';

const LONG = [{ id: '30', label: '30 min' }, { id: '60', label: '1 h' }, { id: '120', label: '2 h' }, { id: '240', label: '4 h' }, { id: 'day', label: 'All day' }];
const ROUND = [{ id: '', label: 'Just once' }, { id: 'day', label: 'Every day' }, { id: 'week', label: 'Every week' }, { id: 'fortnight', label: 'Every two weeks' }, { id: 'month', label: 'Every month' }, { id: 'year', label: 'Every year' }];
/** One date. When it comes round again, every change is to this time only
 *  or to this one and all after it, and it says which. */
export function EventSheet({ e, onClose }) {
  const [q, set] = useState(''); const [edit, setEdit] = useState(false); const [later, setLater] = useState(false); const named = peopleIn(e, rows('people'));
  const put = (changes, text, all = later) => { const id = change(e, changes, text, all); if (id !== e.id) setQuery({ event: id }); }; const at = span(e); const r = q.trim() ? readLine(`x ${q}`, { today: today(), day: at.from, at: 0 }) : null; const to = r && (r.key !== at.from || r.minutes !== null || r.days > 1) ? moved(e, r) : null;
  const long = e.all_day ? 'day' : String(Math.round((endOf(e) - e.starts_at) / MIN)); const who = new Set(e.people ?? []); const towards = goalsFor(e, goals());
  const last = (v) => put(v === 'day' ? timesOf({ key: at.from, minutes: null, days: 1 }) : { starts_at: e.all_day ? e.starts_at + 9 * HOUR : e.starts_at, ends_at: (e.all_day ? e.starts_at + 9 * HOUR : e.starts_at) + +v * MIN, all_day: false }, `${e.title}: ${LONG.find((l) => l.id === v).label.toLowerCase()}`);
  if (edit) return html`<${EditSheet} list="events" row=${e} keep=${(c) => { if (Object.keys(c).length) put(c, `${c.title ?? e.title}: changed`); }} onClose=${() => setEdit(false)} />`;
  return html`<${Sheet} title=${e.title} onClose=${onClose}><div class="stack"><p class="calendar-when">${sayWhen({ ...e, repeats: null })}${e.repeats && html`<small>${sayAgain(e)[0].toUpperCase()}${sayAgain(e).slice(1)}</small>`}${e.location && html`<small>${e.location}</small>`}${e.notes && html`<small>${e.notes}</small>`}</p>
    ${e.series && html`<div class="calendar-ask"><span>Change</span><div><${Segmented} label="What to change" options=${[{ id: 'one', label: 'This time' }, { id: 'all', label: 'This and later' }]} value=${later ? 'all' : 'one'} onChange=${(v) => setLater(v === 'all')} /></div></div>`}
    <form class="calendar-move" onSubmit=${(x) => { x.preventDefault(); if (to) { put(to, `${e.title}: ${sayWhen(to)}`); set(''); } }}><label class="seek"><${Icon} name="clock" class="t-2" /><span class="sr">Another time</span><input value=${q} onInput=${(x) => set(x.target.value)} placeholder="Move to Tuesday 3pm" autocomplete="off" enterkeyhint="done" /></label>${to && html`<div class="calendar-add__is"><span class="grow">${sayWhen(to)}</span><${Button} kind="main" type="submit" type="submit">Move<//></div>`}</form>
    ${at.from === at.to && html`<div class="calendar-ask"><span>How long</span><div><${Segmented} label="How long" options=${LONG} value=${long} onChange=${last} /></div></div>`}
    ${mayEdit() && html`<label class="calendar-ask"><span>Comes round</span><div><select value=${e.repeats ?? ''} onChange=${(x) => { const v = x.target.value || null; if (v) put({ repeats: v, repeats_until: null }, `${e.title}: ${ROUND.find((r) => r.id === v).label.toLowerCase()}`, true); else if (e.series) put({ repeats: null, repeats_until: null, skips: [] }, `${e.title}: just this once from now on`, true); }}>${ROUND.map((r) => html`<option key=${r.id} value=${r.id} selected=${(e.repeats ?? '') === r.id}>${r.label}</option>`)}</select></div></label>`}
    ${members.value.length > 1 && html`<div class="calendar-ask"><span>Who</span><div class="flow">${members.value.map((p) => html`<${Button} key=${p.id} pressed=${who.has(p.id) ? 'true' : 'false'} onClick=${() => { const next = new Set(who); if (next.has(p.id)) next.delete(p.id); else next.add(p.id); put({ people: [...next] }, `${e.title}: ${members.value.filter((m) => next.has(m.id)).map((m) => m.name).join(' and ') || 'nobody'}`); }}>${p.name}<//>`)}</div></div>`}
    ${named.length + towards.length > 0 && html`<${Schedule}>${named.map((p) => html`<${Row} key=${p.id} icon="people" title=${p.name} sub=${p.relation ?? p.trade ?? null} href=${link('people', p.id)} />`)}${towards.map((g) => html`<${Row} key=${g.id} icon="goals" title=${g.title} sub="A goal this is towards" href=${link('goals', g.id)} />`)}<//>`}
    <div class="flow">${mayEdit() && html`<${Button} icon="edit" onClick=${() => setEdit(true)}>Change<//>`}<${Button} icon="out" onClick=${() => hand(calendar({ events: [e.series ? rows('events').find((x) => x.id === e.series) : e], stamp: now() }), fileName(e.title, e.starts_at))}>Calendar file<//><${Button} kind="quiet" onClick=${() => { change(e, { status: 'cancelled' }, `${e.title}: ${e.series ? (later ? 'no more of these' : 'not this time') : 'taken out'}`, later); onClose(); }}>${e.series ? (later ? 'Stop from here' : 'Not this time') : 'Take it out'}<//></div></div><//>`;
}
/** By its id. The id of something that comes round finds its next time. */
export const find = (id) => { const all = diary().filter((e) => e.status !== 'cancelled'); return all.find((e) => e.id === id) ?? all.find((e) => e.series === id && endOf(e) >= now()) ?? null; };
