// parts.js - the small things every tab of Projects shares: a job as a
// row, a list that opens up, the filters, and getting work out of here.
import { html, useState } from '../../vendor/ui.js';
import { Schedule, Row, Button, Seek, say as toast } from '../../ui/kit.js';
import { link, setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { toCSV, toJSON } from '../../engine/roadmap-export.js';
import { titleCase } from '../../engine/format.js';
import { Price } from './which-house.js';
import { BANDS, PHASES, phaseName, nice } from './plan.js';

/** 40 min to 1 h 30, or nothing when nobody has timed it. */
export const howLong = (i) => { const a = i.duration_min_minutes; const b = i.duration_max_minutes; if (a == null && b == null) return null; return a != null && b != null && a !== b ? `${say.minutes(a)} to ${say.minutes(b)}` : say.minutes(a ?? b); };
export const whose = (i) => i.assignee || { contractor: 'Somebody hired', partner: 'Partner', mixed: 'Shared', self: null, unknown: null }[i.performed_by] || null;
export const where = (i, ...more) => [i.room_name, ...more].filter(Boolean).join(' \u00b7 ');
export const bandOf = (i) => (i.status === 'done' ? BANDS[0] : i.status === 'dropped' ? 'Dropped' : { now: BANDS[1], next: BANDS[2], later: BANDS[3] }[i.horizon] ?? 'Parked');

export const Job = ({ i, sub, end, lead }) => html`<${Row} lead=${lead} title=${i.title} sub=${sub ?? where(i, howLong(i), whose(i))} href=${link('projects', i.id)} done=${i.status === 'done'} end=${end} />`;
/** The first few, and the rest when asked. */
export function Few({ list, show = 6, row, label }) {
  const [all, setAll] = useState(false); const some = all ? list : list.slice(0, show);
  return html`<${Schedule} label=${label}>${some.map(row)}<//>${list.length > show && html`<div class="projects-more"><${Button} kind="quiet" small onClick=${() => setAll(!all)}>${all ? 'Show fewer' : `Show all ${list.length}`}<//></div>`}`;
}

export function Filters({ items, q, children }) {
  const rooms = [...new Set(items.map((i) => i.room_name).filter(Boolean))].sort(); const trades = [...new Set(items.flatMap((i) => [i.trade, ...(i.associated_trades ?? [])]).filter(Boolean))].sort();
  const pick = (key, name, list, say2 = (x) => x) => html`<label class="projects-pick"><span class="sr">${name}</span><select value=${q[key] ?? ''} onChange=${(e) => setQuery({ [key]: e.target.value })}><option value="">${`Any ${name.toLowerCase()}`}</option>${list.map((x) => html`<option key=${x} value=${x} selected=${q[key] === x}>${say2(x)}</option>`)}</select></label>`;
  return html`<div class="projects-filters"><${Seek} label="Search the work" value=${q.q ?? ''} onInput=${(v) => setQuery({ q: v })} /><div class="projects-picks">${pick('room', 'Room', rooms)}${pick('trade', 'Trade', trades, titleCase)}</div>${children}</div>`;
}

async function copy(text, what) { try { await navigator.clipboard.writeText(text); toast(`${what} copied`); } catch { toast('This browser would not copy it'); } }
function save(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
/** Words somebody could paste into a message: by phase, in order. */
export function asText(items, title) {
  const by = new Map(); for (const i of items) { const k = i.phase ?? 'none'; if (!by.has(k)) by.set(k, []); by.get(k).push(i); }
  const out = [title]; for (const k of [...PHASES.map(([p]) => p), 'none']) if (by.has(k)) out.push('', phaseName(k).toUpperCase(), ...by.get(k).map((i) => `- ${i.title}${i.room_name ? ` (${i.room_name})` : ''}: ${bandOf(i).toLowerCase()}`)); return out.join('\n');
}
export const TakeAway = ({ items, title }) => html`<div class="flow projects-take"><${Button} small onClick=${() => copy(asText(items, title), 'The list is')}>Copy<//><${Button} small onClick=${() => save('work.csv', toCSV(items), 'text/csv')}>Spreadsheet<//><${Button} small onClick=${() => save('work.json', toJSON(items), 'application/json')}>Data<//><${Button} small onClick=${() => print()}>Print<//></div>`;
export { copy, nice, Price };
