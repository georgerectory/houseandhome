// thing.js - one thing about a new home: a line that opens where it
// stands, says why it matters, and takes the answer.
import { html, useEffect, useRef, useState } from '../../vendor/ui.js';
import { Button, Icon, say as toast } from '../../ui/kit.js';
import { Form } from '../../ui/form.js';
import { EditSheet } from '../../home/edit.js';
import { say } from '../../shell/words.js';
import { setQuery } from '../../shell/router.js';
import { add, today } from '../../data/store.js';
import { answer, mark, tell } from '../../home/moving.js';
import { FITS, KEYS_DAY, fitKey, isKnown, keyFor, looksLikeCode } from '../../domain/moving.js';
import { daysBetween } from '../../kernel/time.js';

export const openAt = (key) => setQuery({ open: key });
/** Closed, the finger or the cursor is left on the line it opened from. */
const shut = (key) => { setQuery({ open: null }); requestAnimationFrame(() => document.getElementById(`moving-${key}`)?.focus()); };
const settle = (key, t, word, d) => { shut(key); toast(`${t}: ${word}`, { undo: d.undo }); };
const copy = (text) => navigator.clipboard?.writeText(text).then(() => toast('Copied. Paste it to Claude'), () => toast('Copy it by hand: this browser would not'));

/** The line itself. `mark` says whether it is behind us. */
export function Line({ id, title, sub, end, known, plain, open, onOpen, children }) {
  // Opened from somewhere else, it may be a long way down.
  const el = useRef(null); useEffect(() => { if (!open) return undefined; const n = setTimeout(() => el.current?.scrollIntoView({ block: 'nearest' }), 60); return () => clearTimeout(n); }, [open]);
  return html`<div class="moving-line" ref=${el} role="listitem" data-open=${open ? 'true' : null} data-known=${known && !plain ? 'true' : null}>
    <button type="button" class="moving-line__top" id=${`moving-${id}`} aria-expanded=${open ? 'true' : 'false'} onClick=${onOpen}>${plain ? null : html`<span class="moving-line__mark" aria-hidden="true">${known && html`<${Icon} name="check" />`}</span>`}<span class="moving-line__name"><b>${title}</b>${known && !plain && html`<span class="sr">, done</span>`}${sub && html`<small>${sub}</small>`}</span>${end && html`<span class="moving-line__end">${end}</span>`}<${Icon} name="right" class="moving-line__go" /></button>
    ${open && html`<div class="moving-line__in">${children}</div>`}</div>`;
}

const QUOTE = /\[[^\]]+\]/;
/** A sentence to say to Claude, with what to put in it left in brackets. */
function Say({ text }) { return html`<div class="moving-say"><span class="t-s t-2">Say to Claude</span><p>${text}</p><${Button} kind="main" icon="copy" onClick=${() => copy(text)}>Copy it<//>${QUOTE.test(text) && html`<small class="t-2">Fill in what is in brackets.</small>`}</div>`; }

/** One question, kept in the list it belongs to. */
function Ask({ t, w }) {
  const { q, like, hint, never } = w.ask; const [value] = useState(() => t.row?.where_kept ?? null);
  const keep = ({ v }) => { const d = add(w.list, w.keeps(v)); settle(t.key, t.name ?? t.title, 'written down', d); };
  return html`<${Form} fields=${[{ key: 'v', label: q, like, hint, must: true, check: never ? looksLikeCode : null }]} row=${value ? { v: value } : null} fresh word="Write it down" onKeep=${keep} />`;
}

/** What can be done about it: the one button that matters most first. */
function Act({ t, w, onForm, second }) {
  if (!w) return null; if (w.ask) return html`<${Ask} t=${t} w=${w} />`; if (w.say) return html`<${Say} text=${w.say} />`;
  if (w.copy) return html`<div class="moving-say"><p>${w.copy}</p><${Button} kind="main" icon="copy" onClick=${() => copy(w.copy)}>${w.word}<//></div>`;
  return w.to ? html`<${Button} kind=${second ? null : 'main'} href=${w.to}>${w.word}<//>` : html`<${Button} kind=${second ? null : 'main'} icon="plus" onClick=${() => onForm(w)}>${w.word}<//>`;
}

const Parts = ({ t, onForm }) => html`<div class="moving-parts">${t.parts.map((p) => html`<div key=${p.name} class="moving-part"><span><b>${p.name}</b><small>${p.row ? tell(p.row) : p.maybe ? 'If there is a meter' : 'Not known'}</small></span><${Button} small kind=${!p.row && !p.maybe ? 'main' : null} icon="plus" label=${`${p.name}: ${p.row ? 'read it again' : 'put in the reading'}`} onClick=${() => onForm(p.where)}>${p.row ? 'Again' : 'Reading'}<//></div>`)}</div>`;

/** Two people, two ticks: neither can do it for the other. */
const Each = ({ t }) => html`<div class="moving-parts">${t.people.map(({ member: m, by }) => { const key = keyFor(t, m); const put = (state, word) => { const d = mark(key, state); toast(`${m.name}: ${word}`, { undo: d.undo }); }; return html`<div key=${m.id} class="moving-part"><span><b>${m.name}</b><small>${!by ? 'Not yet' : by.state === 'not_ours' ? 'Not needed' : `Done ${say.nearby(by.on_date)}`}</small></span><span class="flow">${by ? html`<${Button} small onClick=${() => put('open', 'not yet')}>Not done<//>` : html`<${Button} small label=${`${m.name}: done`} kind="main" onClick=${() => put('done', 'done')}>Done<//><${Button} small kind="quiet" label=${`${m.name}: not needed`} onClick=${() => put('not_ours', 'not needed')}>Not needed<//>`}</span></div>`; })}</div>`;

/** `on` is the day it next comes round, where that is what matters. */
export function Thing({ t, open, on = null }) {
  const [sheet, setSheet] = useState(null); const known = isKnown(t); const said = answer(t); const only = typeof t.fits === 'string' ? t.fits : null;
  const done = () => settle(t.key, t.name ?? t.title, 'done', mark(t.key)); const no = () => settle(t.key, only ? FITS[only].no : t.name ?? t.title, only ? 'taken off the list' : 'not ours', mark(only ? fitKey(only) : t.key, 'not_ours'));
  const late = t.last && !known && t.last < today(); const away = on ? daysBetween(today(), on) : 0; const fact = !!t.where?.ask; const plain = !t.where && !t.parts;
  return html`<${Line} id=${t.key} plain=${!!on} title=${on && t.row?.every_days ? t.title : known && t.name ? t.name : t.title} sub=${on ? (away < 0 ? `Was due ${say.date(on)}` : say.inDays(away).replace(/^./, (c) => c.toUpperCase())) : said} end=${on ? (away < 0 ? 'Now' : say.date(on)) : !known && t.last ? html`<span class=${late ? 't-warn' : null}>${late ? 'Was due' : 'By'} ${say.date(t.last)}</span>` : null} known=${known} open=${open} onOpen=${() => (open ? setQuery({ open: null }) : openAt(t.key))}>
    <p class="moving-why">${t.why}</p>${t.unlocks && html`<p class="moving-then"><${Icon} name="right" /><span>${t.unlocks}</span></p>`}
    ${t.parts ? html`<${Parts} t=${t} onForm=${setSheet} />` : t.each && t.people ? html`<${Each} t=${t} />` : t.is !== 'known' && html`<${Act} t=${t} w=${t.where} onForm=${setSheet} />`}
    <div class="flow moving-acts">${t.is === 'open' && !(t.each && t.people) && html`<${Button} kind=${plain ? 'main' : null} icon="check" onClick=${done}>${fact ? 'We know it' : 'Done'}<//>`}${t.is === 'open' && !(t.each && t.people) && html`<${Button} kind="quiet" onClick=${no}>${only ? FITS[only].no : 'Not ours'}<//>`}
      ${t.is === 'done' && t.by && html`<span class="t-2">Done ${say.nearby(t.by.on_date)}</span><${Button} kind="quiet" icon="undo" onClick=${() => settle(t.key, t.title, 'back on the list', mark(t.key, 'open'))}>Not done after all<//>`}${t.is === 'known' && !t.parts && html`<${Known} t=${t} onForm=${setSheet} />`}</div>
    ${sheet && html`<${EditSheet} list=${sheet.list} row=${sheet.row} with=${sheet.give} onClose=${() => setSheet(null)} />`}<//>`;
}

const HOMES = { bills: '#/bills', events: '#/calendar' };
const listOf = (r) => ('where_kept' in r && 'service' in r ? 'logins' : 'every_days' in r ? 'chores' : 'starts_at' in r ? 'events' : 'cadence' in r ? 'bills' : 'title' in r ? 'records' : 'name' in r && 'kind' in r ? 'people' : null);
/** Where the fact lives, to look at it or put it right. */
function Known({ t, onForm }) {
  if (t.where?.to) return html`<${Button} href=${t.where.to}>${t.where.word}<//>`; const list = t.row && !t.row.linked ? listOf(t.row) : null; if (!list) return null;
  if (list === 'chores') return html`<${Button} href="#/chores">Open Jobs<//><${Button} kind="quiet" icon="edit" onClick=${() => onForm({ list, row: t.row })}>Put it right<//>`;
  if (['records', 'logins'].includes(list)) return html`<${Button} icon="edit" onClick=${() => onForm({ list, row: t.row })}>Put it right<//><${Button} kind="quiet" href=${`#/records/${encodeURIComponent(t.row.id)}`}>In Records<//>`;
  return html`<${Button} href=${HOMES[list] ?? `#/people/${encodeURIComponent(t.row.id)}`}>See it<//>`;
}

/** The day everything is counted from. */
export function KeysDay({ m, open }) {
  const keep = ({ on }) => settle(KEYS_DAY, 'The keys', say.date(on), mark(KEYS_DAY, 'done', on)); const past = m.keys && m.keys <= today();
  return html`<${Line} id=${KEYS_DAY} title=${past ? 'The day you got the keys' : 'The day you get the keys'} known=${!!m.keys} end=${m.keys ? say.date(m.keys) : m.noDay ? 'No day yet' : 'Not known'} sub=${m.keys ? null : 'Last days are worked out from it'} open=${open} onOpen=${() => (open ? setQuery({ open: null }) : openAt(KEYS_DAY))}>
    <${Form} fields=${[{ key: 'on', label: 'The day the house is yours, or the first day of a tenancy', type: 'date', must: true }]} row=${m.keys ? { on: m.keys } : null} fresh word="Save" onKeep=${keep} />
    ${!m.keys && !m.noDay && html`<div class="moving-acts"><${Button} kind="quiet" onClick=${() => settle(KEYS_DAY, 'The keys', 'no day yet', mark(KEYS_DAY, 'not_ours'))}>There is no day yet<//></div>`}<//>`;
}
