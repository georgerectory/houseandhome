// parts.js - the small things every tab of Projects shares: a job as a
// row, a list that opens up, the filters, and getting work out of here.
import { html, useLayoutEffect, useState } from '../../vendor/ui.js';
import { Schedule, Row, Button, Seek, say as toast } from '../../ui/kit.js';
import { link, setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import * as prefs from '../../data/prefs.js';
import { toCSV, toJSON } from '../../engine/roadmap-export.js';
import { titleCase } from '../../engine/format.js';
import { Price } from './which-house.js';
import { BANDS, PHASES, phaseName, nice, isChecklist, roomOf, WHOLE_HOUSE } from './plan.js';

/** 40 min to 1 h 30, or nothing when nobody has timed it. */
export const howLong = (i) => { const a = i.duration_min_minutes; const b = i.duration_max_minutes; if (a == null && b == null) return null; const of = (m) => say.minutes(m).replace(/ /g, '\u00a0'); return a != null && b != null && a !== b ? `${of(a)} to ${of(b)}` : of(a ?? b); };
export const whose = (i) => i.assignee || { contractor: 'Somebody hired', partner: 'Partner', mixed: 'Shared', self: null, unknown: null }[i.performed_by] || null;
/** Where the work is. A job with no room is on the whole house and says
 *  so; a project says only a room it was given. */
export const placeOf = (i) => (i.level === 'project' || isChecklist(i) ? i.room_name ?? null : roomOf(i));
export const where = (i, ...more) => [placeOf(i), ...more].filter(Boolean).join(' \u00b7 ');
export const bandOf = (i) => (i.status === 'done' ? BANDS[0] : i.status === 'dropped' ? 'Dropped' : { now: BANDS[1], next: BANDS[2], later: BANDS[3] }[i.horizon] ?? 'Parked');

/** Where a line opens: a thing to buy on its buying page, and work on its
 *  own. */
export const hrefOf = (i) => link(i.kind === 'purchase' ? 'buying' : 'projects', i.id);
export const Job = ({ i, sub, end, lead }) => html`<${Row} lead=${lead} title=${i.title} sub=${sub ?? where(i, howLong(i), whose(i))} href=${hrefOf(i)} done=${i.status === 'done'} end=${end} />`;
/** The first few, and the rest when asked. */
export function Few({ list, show = 6, row, label }) {
  const [all, setAll] = useState(false); const some = all ? list : list.slice(0, show);
  return html`<${Schedule} label=${label}>${some.map(row)}<//>${list.length > show && html`<div class="projects-more"><${Button} small icon=${all ? 'up' : 'down'} onClick=${() => setAll(!all)}>${all ? 'Show fewer' : `Show all ${list.length}`}<//></div>`}`;
}

/** What the work is narrowed to. It lives in the address, so a link says
 *  what it shows, and is kept on this device, so leaving and coming back
 *  finds it as it was. An address that carries its own filter wins. */
const LOOK = { q: '', room: '', trade: '', kind: '', small: '', done: '' }; const KEY = 'hh-projects-look'; const NONE = Object.fromEntries(Object.keys(LOOK).map((k) => [k, null]));
export const looking = (q) => Object.keys(LOOK).some((k) => q[k]);
const look = (q, change) => { prefs.setJSON(KEY, { ...LOOK, ...Object.fromEntries(Object.keys(LOOK).map((k) => [k, q[k] ?? ''])), ...change }); setQuery(change); };
export const lookAtAll = (q) => look(q, NONE);
/** Put back what was chosen last time, except a room, trade or kind this
 *  house no longer has. */
export function useLook(q, items) {
  useLayoutEffect(() => {
    if (looking(q)) return; const kept = prefs.getJSON(KEY, LOOK); const { rooms, trades, kinds } = choices(items); if (!rooms.includes(kept.room)) kept.room = ''; if (!trades.includes(kept.trade)) kept.trade = ''; if (!kinds.includes(kept.kind)) kept.kind = '';
    if (looking(kept)) setQuery(kept);
  }, []);
}
function choices(items) {
  const some = (list) => [...new Set(list.filter(Boolean))].sort(); const rooms = some(items.map(placeOf)).filter((r) => r !== WHOLE_HOUSE);
  return { rooms: items.some((i) => placeOf(i) === WHOLE_HOUSE) ? [WHOLE_HOUSE, ...rooms] : rooms, trades: some(items.flatMap((i) => [i.trade, ...(i.associated_trades ?? [])])), kinds: some(items.map((i) => i.kind)) };
}
/** The search, and everything else it can be narrowed by. `folded` keeps
 *  all but the search one press away until one of them is in use. */
export function Filters({ items, q, count, folded }) {
  const { rooms, trades, kinds } = choices(items); const [asked, ask] = useState(false); const used = Object.keys(LOOK).some((k) => k !== 'q' && q[k]); const open = !folded || asked || used;
  const pick = (key, name, list, say2 = (x) => x) => html`<label class="projects-pick"><span class="sr">${name}</span><select value=${q[key] ?? ''} onChange=${(e) => look(q, { [key]: e.target.value })}><option value="">${`Any ${name.toLowerCase()}`}</option>${list.map((x) => html`<option key=${x} value=${x} selected=${q[key] === x}>${say2(x)}</option>`)}</select></label>`;
  const hide = (key, name) => html`<${Button} small pressed=${q[key] === 'off' ? 'true' : 'false'} onClick=${() => look(q, { [key]: q[key] === 'off' ? '' : 'off' })}>${name}<//>`;
  return html`<div class="projects-filters"><div class="projects-seek"><${Seek} label="Search the work" value=${q.q ?? ''} onInput=${(v) => look(q, { q: v })} />${folded && !used && html`<${Button} aria-expanded=${open ? 'true' : 'false'} onClick=${() => ask(!asked)}>Filter<//>`}</div>
    ${open && html`<div class="projects-picks">${pick('room', 'Room', rooms)}${pick('trade', 'Trade', trades, titleCase)}${pick('kind', 'Kind', kinds, nice)}</div>`}
    ${(open || looking(q)) && html`<div class="projects-hide">${open && html`${hide('done', 'Hide done')}${hide('small', 'Hide quick jobs')}`}${looking(q) && html`<p class="t-s t-2" role="status">${count}</p>${folded && html`<${Button} small kind="quiet" onClick=${() => { lookAtAll(q); ask(false); }}>Show everything<//>`}`}</div>`}</div>`;
}

async function copy(text, what) { try { await navigator.clipboard.writeText(text); toast(`${what} copied`); } catch { toast('This browser would not copy it'); } }
function save(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
/** Words somebody could paste into a message: by phase, in order. */
export function asText(items, title) {
  const by = new Map(); for (const i of items) { const k = i.phase ?? 'none'; if (!by.has(k)) by.set(k, []); by.get(k).push(i); }
  const out = [title]; for (const k of [...PHASES.map(([p]) => p), 'none']) if (by.has(k)) out.push('', phaseName(k).toUpperCase(), ...by.get(k).map((i) => `- ${i.title}${placeOf(i) ? ` (${placeOf(i)})` : ''}: ${bandOf(i).toLowerCase()}`)); return out.join('\n');
}
export const TakeAway = ({ items, title }) => html`<div class="flow projects-take"><${Button} small onClick=${() => copy(asText(items, title), 'The list is')}>Copy<//><${Button} small onClick=${() => save('work.csv', toCSV(items), 'text/csv')}>Spreadsheet<//><${Button} small onClick=${() => save('work.json', toJSON(items), 'application/json')}>Data<//><${Button} small onClick=${() => print()}>Print<//></div>`;
export { copy, nice, Price };
