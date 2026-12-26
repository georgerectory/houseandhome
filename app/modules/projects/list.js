// list.js - every job in one order, and a search over all of it.
import { html } from '../../vendor/ui.js';
import { Section, Row } from '../../ui/kit.js';
import { link } from '../../shell/router.js';
import { narrow, jobsOf, isOpen, whyHere } from '../../home/plans/plan.js';
import { Price } from '../../home/plans/which-house.js';
import { Few, Filters, TakeAway, bandOf } from '../../home/plans/parts.js';

const Ranked = ({ i, name }) => html`<${Row} lead=${html`<span class="projects-rank">${i.priority}</span>`} title=${i.title} sub=${[name ?? i.room_name, bandOf(i)].filter(Boolean).join(' \u00b7 ')} href=${link('projects', i.id)} end=${Number(i.cost_expected) > 0 ? html`<${Price} value=${i.cost_expected} confidence=${i.cost_confidence} />` : null} />`;
export function Everything({ d, q }) {
  const by = new Map(d.items.map((i) => [i.id, i])); const found = narrow(d.items, { trade: q.trade, room: q.room, q: q.q }).filter((i) => i.level !== 'project' && i.level !== 'step').sort((a, b) => (a.priority ?? 1e9) - (b.priority ?? 1e9));
  const { live: work, parked, done: closed } = jobsOf(found.concat(d.items.filter((i) => i.level === 'project'))); const buys = found.filter((i) => i.kind === 'purchase' && isOpen(i)); const row = (i) => html`<${Ranked} key=${i.id} i=${i} name=${by.get(i.parent_id)?.title} />`; const looking = !!(q.q || q.room || q.trade);
  return html`<${Filters} items=${d.items} q=${q} />
    <${Section} title="Work" side=${work.length} note=${looking ? null : 'In the order the sums put it: the room, what it is for, what it buys, and what it frees.'}>${work.length ? html`<${Few} label="Work" list=${work} show=${20} row=${row} />` : html`<p class="empty">Nothing matches.</p>`}<//>
    ${parked.length > 0 && html`<${Section} title="Parked" side=${parked.length}><${Few} label="Parked" list=${parked} show=${looking ? 8 : 3} row=${row} /><//>`}
    ${buys.length > 0 && html`<${Section} title="Things to buy" side=${html`<a href="#/buying">Buying</a>`}><${Few} label="Things to buy" list=${buys} show=${looking ? 8 : 3} row=${row} /><//>`}
    ${closed.length > 0 && html`<${Section} title="Finished" side=${closed.length}><${Few} label="Finished" list=${closed} show=${looking ? 8 : 3} row=${(i) => html`<${Row} key=${i.id} title=${i.title} sub=${i.resolution} href=${link('projects', i.id)} done end=${i.spent_actual != null && html`<${Price} value=${i.spent_actual} sure />`} />`} /><//>`}
    <${TakeAway} items=${work} title="Work, in order" />`;
}
export { whyHere };
