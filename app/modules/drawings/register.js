// register.js - every room, thing and store in one place: a table to run
// an eye down where there is room for one, and a list in the hand.
import { html, useMemo } from '../../vendor/ui.js';
import { Section, Button } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { howSure, money, plural } from '../../home/plans/which-house.js';
import { nice } from '../../home/plans/plan.js';
import { allIn } from '../../home/plans/room.js';
import { register } from './read.js';

/** The headings, then a row each. `say` is the heading in few words, for
 *  the list, where none stands over it; `none` is what an empty cell says. */
const Table = ({ label, head, rows }) => html`<table class="table drawings-reg" role="table" aria-label=${label}><thead role="rowgroup"><tr role="row">${head.map((h) => html`<th scope="col" role="columnheader" key=${h.name} class=${h.n ? 'n' : null}>${h.name}</th>`)}</tr></thead><tbody role="rowgroup">${rows.map((r) => html`<tr role="row" key=${r.id}>${r.cells.map((c, k) => (k ? html`<td role="cell" key=${k} class=${head[k].n ? 'n' : null} data-say=${c == null ? null : head[k].say}>${c ?? head[k].none ?? 'Not known'}</td>` : html`<th scope="row" role="rowheader" key=${k}>${c}</th>`))}</tr>`)}</tbody></table>`;
const cols = (...names) => names.filter(Boolean).map((n) => (typeof n === 'string' ? { name: n } : n));
/** Its square, and the way to its pin on the plan. */
const Square = ({ at, id }) => (at.ref ? html`${at.sure ? '' : 'about '}<a href=${`#/drawings?floor=${encodeURIComponent(at.level)}&pick=${encodeURIComponent(id)}`}>${at.ref}</a>` : at.why);

export function Register({ d, building, where, live }) {
  const r = useMemo(() => register(d, building, where, live), [d, building, where, live]); const costed = r.rooms.some((x) => x.cost); const dated = (a) => [a.maker, a.warranty ? `warranty to ${say.date(a.warranty)}` : null].filter(Boolean).join(', ');
  return html`<${Section} title="Rooms" side=${plural(r.rooms.length, 'room')} note=${html`How much a room matters is one of the three marks that <a href="#/handbook/how-order">put the work in order</a>.`}>
      <${Table} label="Rooms" head=${cols('Room', { name: 'Matters, of 5', say: 'matters', n: true }, { name: 'Open jobs', n: true, none: 'No jobs' }, costed && { name: 'Still to spend', say: 'to spend', n: true, none: 'Cost not known' }, 'On the drawing')} rows=${r.rooms.map((x) => ({ id: x.key, cells: [x.name, x.weight, x.jobs ? html`<a href=${allIn(x.name)}>${plural(x.jobs, 'job')}</a>` : null, ...(costed ? [x.cost ? `${x.cost.sure ? '' : 'about '}${money(Math.round(x.cost.value))}` : null] : []), x.floor ? html`<a href=${`#/drawings?floor=${encodeURIComponent(x.floor.id)}`}>${x.floor.name}</a>` : 'Not in this version'] }))} /><//>
    <${Section} title="Equipment" side=${plural(r.things.length, 'thing')}>${r.things.length ? html`<${Table} label="Equipment" head=${cols('Thing', 'Kind', { name: 'Room', none: 'No room recorded' }, 'Square', 'State', 'How sure')} rows=${r.things.map((a) => ({ id: a.id, cells: [html`${a.name}${dated(a) && html`<small>${dated(a)}</small>`}`, a.kind, a.room, html`<${Square} at=${a.at} id=${a.id} />`, a.state, nice(howSure(a.confidence))] }))} />` : html`<p class="t-2">No equipment is recorded.</p>`}<//>
    <${Section} title="Stores" side=${plural(r.stores.length, 'store')}>${r.stores.length ? html`<${Table} label="Stores" head=${cols('Store', { name: 'Label', say: 'label', none: 'No label' }, 'Kind', { name: 'Room', none: 'No room recorded' }, 'Square', { name: 'Holds', say: 'holds', none: 'Nothing listed' }, r.stores.some((s) => s.confidence) && 'How sure')} rows=${r.stores.map((s) => ({ id: s.id, cells: [s.name, s.label, s.kind, s.room, html`<${Square} at=${s.at} id=${s.id} />`, s.holds.length ? s.holds.join(', ') : null, ...(r.stores.some((x) => x.confidence) ? [nice(howSure(s.confidence))] : [])] }))} />` : html`<p class="t-2">No stores are recorded.</p>`}<//>
    ${r.squares && html`<p class="t-s t-2 drawings-warn">${`${r.squares} is the floor, then the square across and the square down on the plan. Each is a metre.${r.loose ? ' About means the right room, and not the exact place.' : ''}`}</p>`}
    <div class="flow drawings-print"><${Button} small onClick=${() => print()}>Print<//></div>`;
}
