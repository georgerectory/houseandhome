// parts.js - the date line, the presents and the cards, used wherever
// somebody is being thought about.
import { html, useState } from '../../vendor/ui.js';
import { Sheet, Section, Schedule, Row, Button, Segmented, Icon, State, say as toast } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { add, patch, close, rows } from '../../data/store.js';
import { person, members } from '../../data/session.js';
import { budgetFor, gifts, viewer } from '../../data/mine.js';
import { STATES, stateWord, nextState, didWord, got, shops, readIdea, CARD, nextCard } from './help.js';

export const plain = (key) => say.day(key).replace(/ \d{4}$/, '');
/** A price as it was written: \u00a39, or \u00a39.50. */
export const cash = (v) => say.pounds(v, !Number.isInteger(v)).replace(/\.00$/, '');
/** A run of days, dimensioned the way a drawing is: stop, gap, stop. */
export const DateLine = ({ stops }) => html`<ol class="occasions-line" style=${{ '--n': stops.length }}>${stops.map((s, i) => html`<li key=${s.label} class=${s.main ? 'occasions-line__main' : ''}><span class="occasions-line__at">${s.label}</span><span class="t-s">${s.on ? (stops.length > 4 ? plain(s.on).replace(/^\w+ /, '') : plain(s.on)) : ''}</span>${i < stops.length - 1 && html`<span class="occasions-line__gap t-s">${stops[i + 1].days - s.days} ${stops[i + 1].days - s.days === 1 ? 'day' : 'days'}</span>`}</li>`)}</ol>`;
export const stopsFor = (o) => [{ label: 'Today', days: 0 }, ...(o.present ? [{ label: 'Buy by', on: o.buyBy, days: o.days - 8 }] : []), ...(o.card ? [{ label: 'Post by', on: o.postBy, days: o.days - 3 }] : []), { label: o.kind === 'birthday' ? 'Birthday' : 'The day', on: o.on, days: o.days, main: true }].filter((s, i) => i === 0 || s.days > 0);

const cardRow = (personId, occasion, year) => rows('cards').find((c) => c.person_id === personId && c.occasion === occasion && c.year === year && c.status !== 'closed') ?? null;
export const cardFor = (o) => (o.person ? cardRow(o.person.id, 'birthday', +o.on.slice(0, 4)) : null);
export const giftsOf = (personId, occasion, year) => gifts().filter((g) => g.person_id === personId && g.occasion === occasion && g.year === year);
/** The database keeps one card for each person, day and year, so one that
 *  was taken back is picked up again. */
export function setCard({ person: p, occasion, year }, changes, words) { const c = cardRow(p.id, occasion, year) ?? rows('cards').find((x) => x.person_id === p.id && x.occasion === occasion && x.year === year); const d = c ? patch('cards', c.id, c.status === 'closed' ? { state: 'to_write', from_them: false, status: 'active', ...changes } : changes) : add('cards', { person_id: p.id, occasion, year, ...changes }); toast(words, { undo: d.undo }); }

function move(g, state) { const d = patch('gifts', g.id, { state, ...(state === 'bought' && !g.bought_by ? { bought_by: viewer() } : {}) }); toast(`${g.idea}: ${stateWord(state).toLowerCase()}`, { undo: d.undo }); }

function GiftSheet({ g, onClose }) {
  const hid = person(g.hidden_from);
  return html`<${Sheet} title=${g.idea} onClose=${onClose}><div class="stack">
    <p class="t-2">For ${person(g.person_id)?.name ?? 'nobody yet'}${g.price ? `, about ${cash(g.price)}` : ''}${g.state === 'ordered' ? '. On its way' : ''}${hid ? `. Hidden from ${hid.name}` : ''}</p>
    <div><${Segmented} label="How far on" value=${g.state} onChange=${(s) => move(g, s)} options=${STATES} /></div>
    ${members.value.length > 1 && html`<div><p class="t-2 t-s">Who is getting it</p><${Segmented} label="Who is getting it" value=${g.bought_by ?? 'none'} onChange=${(w) => patch('gifts', g.id, { bought_by: w === 'none' ? null : w })} options=${[...members.value.filter((m) => m.id !== g.hidden_from && m.id !== g.person_id).map((m) => ({ id: m.id, label: m.name })), { id: 'none', label: 'Either' }]} /></div>`}
    ${!got(g) && html`<${Section} title=${g.url ? 'Buy it' : 'Look for it'}><div class="flow">${g.url ? html`<${Button} kind="main" icon="out" href=${g.url} target="_blank" rel="noreferrer noopener">The saved link<//>` : null}${shops(g.idea).map((s) => html`<${Button} key=${s.name} small icon="out" href=${s.url} target="_blank" rel="noreferrer noopener">${s.name}<//>`)}</div><//>`}
    <div><${Button} kind="quiet" icon="bin" onClick=${() => { const d = close('gifts', g.id); toast(`${g.idea} taken off`, { undo: d.undo }); onClose(); }}>Take it off<//></div>
  </div><//>`;
}

/** What somebody might get, how far on it is, and room for a thought. */
export function Presents({ person: p, occasion, year }) {
  const [open, setOpen] = useState(null); const [text, setText] = useState(''); const list = giftsOf(p.id, occasion, year); const shown = list.find((g) => g.id === open); const before = gifts().filter((g) => g.person_id === p.id && !list.includes(g) && (g.state === 'given' || (g.year < year && got(g)))); const thought = gifts().filter((g) => g.person_id === p.id && !list.includes(g) && !before.includes(g)); const spent = list.reduce((a, g) => a + (g.price ?? 0), 0); const budget = budgetFor(p.id);
  const put = (e) => { e.preventDefault(); const r = readIdea(text); if (!r) return; const mate = p.kind === 'member'; const d = add('gifts', { person_id: p.id, occasion, year, ...r, hidden_from: mate ? p.id : null }); toast(`${r.idea} kept for ${p.name}${mate ? ', and hidden from them' : ''}`, { undo: d.undo }); setText(''); };
  return html`<div class="occasions-presents">
    ${budget && html`<p class="t-s t-2">${spent ? `${cash(spent)} of about ${cash(budget)}` : `About ${cash(budget)} to spend`}</p>`}
    ${list.length > 0 && html`<${Schedule} label=${`Presents for ${p.name}`}>${list.map((g) => { const n = nextState(g.state); const by = person(g.bought_by); return html`<${Row} key=${g.id} icon="gift" done=${g.state === 'given'} title=${g.idea} sub=${[stateWord(g.state), g.price ? cash(g.price) : null, by && !got(g) ? `${by.id === viewer() ? 'you are' : `${by.name} is`} getting it` : null].filter(Boolean).join(', ')} onOpen=${() => setOpen(g.id)} end=${n && html`<${Button} small icon="check" onClick=${() => move(g, n)}>${didWord(n)}<//>`} />`; })}<//>`}
    <form class="occasions-idea" onSubmit=${put}><label class="grow"><span class="sr">An idea for ${p.name}</span><input value=${text} onInput=${(e) => setText(e.target.value)} placeholder=${list.length ? 'Another idea' : `An idea for ${p.name}, or a link`} autocomplete="off" enterkeyhint="done" /></label><button class="btn btn--icon" aria-label="Keep this idea" disabled=${!text.trim()}><${Icon} name="plus" /></button></form>
    ${before.length > 0 && html`<p class="t-s t-2">Before: ${before.map((g) => g.idea.toLowerCase()).join(', ')}</p>`}
    ${thought.length > 0 && html`<div class="flow" role="group" aria-label=${`Ideas kept for ${p.name}`}><span class="t-s t-2">Thought of before</span>${thought.map((g) => html`<button type="button" class="chip" key=${g.id} onClick=${() => { const d = patch('gifts', g.id, { occasion, year }); toast(`${g.idea}: brought to this one`, { undo: d.undo }); }}>${g.idea}</button>`)}</div>`}
    ${shown && html`<${GiftSheet} g=${shown} onClose=${() => setOpen(null)} />`}
  </div>`;
}
export function CardLine({ person: p, occasion, year, postBy }) {
  const c = cardRow(p.id, occasion, year); const s = c?.state ?? 'to_write'; const n = nextCard(s); const about = { person: p, occasion, year };
  return html`<${Row} icon="mail" title="Card" sub=${`${CARD[s]}${n && postBy ? `. Post by ${plain(postBy)}` : ''}`} end=${n ? html`<${Button} small icon="check" onClick=${() => setCard(about, { state: n }, `${p.name}'s card: ${CARD[n].toLowerCase()}`)}>${didWord(n)}<//>` : html`<${State} is="live">${CARD[s]}<//>`} />`;
}
