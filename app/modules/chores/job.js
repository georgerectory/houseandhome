// job.js - doing one, putting it off, and what is known about it.
import { html, useState } from '../../vendor/ui.js';
import { Sheet, Schedule, Row, Button, Segmented, Meter, Tick, Who, Figures, Figure, say as toast } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { say, MONTHS } from '../../shell/words.js';
import { rows, add, patch, close, today } from '../../data/store.js';
import { me, members, person } from '../../data/session.js';
import { doneToday } from '../../home/acts.js';
import { EditSheet, mayEdit } from '../../home/edit.js';
import { lastDone, need, sayEvery } from '../../domain/chores.js';
import { trueRhythm } from './round.js';

export const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** Tick a job for whoever did it. The log is the record. */
export function done(chore, by = me.value?.id ?? null, quiet = false) { const d = add('chore_logs', { chore_id: chore.id, done_on: today(), done_by: by }); if (!quiet) toast(`${chore.title}: done`, { undo: d.undo }); return d; }
export function undone(chore) { const l = doneToday(chore); if (l) { const d = close('chore_logs', l.id); toast(`${chore.title}: not done yet`, { undo: d.undo }); } }
export function anotherDay(chore) { const d = add('chore_logs', { chore_id: chore.id, done_on: today(), done_by: me.value?.id ?? null, skipped: true }); toast(`${chore.title}: another day`, { undo: d.undo }); }

/** The last time, and by whom. A job never seen done says so. */
export function lastTime(c) { const l = lastDone(c, rows('chore_logs')); const on = l?.done_on; const p = l?.done_by && person(l.done_by); return on ? { on, text: `${say.near(on)}${p ? `, ${p.name}` : ''}` } : null; }
/** The month it wakes, for a job that is out of season. */
export const asleep = (c) => { const m = +today().slice(5, 7); if (!c.months?.length || c.months.includes(m)) return null; const next = [...c.months].sort((a, b) => a - b).find((x) => x > m) ?? Math.min(...c.months); return MONTHS[next - 1]; };

/** One line of the full list: how near its time it is, never how late. */
export function JobRow({ c }) {
  const mine = doneToday(c); const n = need(c, rows('chore_logs'), today()); const last = lastTime(c); const zzz = asleep(c);
  return html`<${Row} done=${!!mine} off=${!!zzz} lead=${html`<${Tick} on=${!!mine} label=${c.title} onChange=${() => (mine ? undone(c) : done(c))} />`} title=${c.title} onOpen=${() => setQuery({ job: c.id })}
    sub=${zzz ? `From ${zzz}` : last ? `Last ${last.text.replace(/^(Today|Yesterday)/, (x) => x.toLowerCase())}` : 'No record yet'} end=${!zzz && !mine && html`<span class="chores-need"><${Meter} value=${n / 2} mark=${0.5} tint="clean" label=${n >= 1 ? 'Due' : `${Math.round(n * 100)}% of the way to due`} /></span>`} />`;
}

export function JobSheet({ c, onClose }) {
  const [edit, setEdit] = useState(false);
  const logs = rows('chore_logs').filter((l) => l.chore_id === c.id && !l.undone); const past = logs.filter((l) => !l.skipped).sort((a, b) => (a.done_on < b.done_on ? 1 : -1)); const mine = doneToday(c); const last = lastTime(c); const real = trueRhythm(c, logs); const act = (fn) => () => { fn(); onClose(); };
  const give = (id) => { const d = patch('chores', c.id, { assigned_to: id === 'none' ? null : id }); toast(`${c.title}: ${id === 'none' ? (members.value.length === 2 ? 'either of you' : 'anyone') : person(id).name}`, { undo: d.undo }); };
  if (edit) return html`<${EditSheet} list="chores" row=${c} onClose=${(gone) => { setEdit(false); if (gone) onClose(); }} />`;
  return html`<${Sheet} title=${c.title} onClose=${onClose}><div class="stack">
    <${Figures} across=${2}><${Figure} label="Last done" value=${last ? say.short(last.on) : 'Not known'} /><${Figure} label="Takes" value=${c.minutes} unit="min" note=${cap(sayEvery(c.every_days))} /><//>
    <div class="flow">${mine ? html`<${Button} onClick=${act(() => undone(c))}>Not done after all<//>` : html`<${Button} kind="main" icon="check" onClick=${act(() => done(c))}>Done<//><${Button} onClick=${act(() => anotherDay(c))}>Another day<//>`}${mayEdit() && html`<${Button} icon="edit" onClick=${() => setEdit(true)}>Change<//>`}</div>
    ${members.value.length > 1 && html`<div class="field"><span>Usually</span><div><${Segmented} label="Who usually does it" value=${c.assigned_to ?? 'none'} onChange=${give} options=${[...members.value.map((m) => ({ id: m.id, label: m.name })), { id: 'none', label: members.value.length === 2 ? 'Either' : 'Anyone' }]} /></div></div>`}
    ${real && html`<div class="chores-real"><span>Really done ${sayEvery(real)}</span><${Button} small onClick=${() => { const d = patch('chores', c.id, { every_days: real }); toast(`${c.title}: ${sayEvery(real)}`, { undo: d.undo }); }}>Plan it that way<//></div>`}
    ${past.length > 0 && html`<${Schedule} label="Before">${past.slice(0, 5).map((l) => { const p = person(l.done_by); return html`<${Row} key=${l.id} title=${say.near(l.done_on)} end=${p && html`<${Who} person=${p} />`} />`; })}<//>`}</div><//>`;
}
