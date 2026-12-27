// list.js - every job in one order, and a search over all of it.
import { html } from '../../vendor/ui.js';
import { Section, Row } from '../../ui/kit.js';
import { link } from '../../shell/router.js';
import { narrow, jobsOf, isOpen } from '../../home/plans/plan.js';
import { Price, plural } from '../../home/plans/which-house.js';
import { Few, Filters, TakeAway, bandOf, howLong, hrefOf, looking, placeOf, useLook } from '../../home/plans/parts.js';

const Ranked = ({ i, name }) => html`<${Row} lead=${html`<span class="projects-rank">${i.priority}</span>`} title=${i.title} sub=${[name ?? placeOf(i), bandOf(i), howLong(i)].filter(Boolean).join(' \u00b7 ')} href=${hrefOf(i)} end=${Number(i.cost_expected) > 0 ? html`<${Price} value=${i.cost_expected} confidence=${i.cost_confidence} />` : null} />`;
export function Everything({ d, q }) {
  useLook(q, d.items); const by = new Map(d.items.map((i) => [i.id, i])); const jobs = (items) => jobsOf(items.concat(d.items.filter((i) => i.level === 'project' && !items.includes(i)))); const things = (items) => items.filter((i) => i.kind === 'purchase' && isOpen(i));
  const found = narrow(d.items, q).filter((i) => i.level !== 'project' && i.level !== 'step').sort((a, b) => (a.priority ?? 1e9) - (b.priority ?? 1e9)); const { live: work, parked, done } = jobs(found); const buys = things(found); const row = (i) => html`<${Ranked} key=${i.id} i=${i} name=${by.get(i.parent_id)?.title} />`; const on = looking(q); const closed = q.done === 'off' ? [] : done; const all = jobs(d.items);
  const count = `${work.length + parked.length} of ${plural(all.live.length + all.parked.length, 'open job')}, ${buys.length} of ${plural(things(d.items).length, 'thing')} to buy`;
  return html`<${Filters} items=${d.items} q=${q} count=${count} folded />
    ${(work.length > 0 || !on) && html`<${Section} title="Work" side=${work.length} note=${on ? null : html`In the order <a href="#/handbook/how-order">worked out for them</a>. The numbers run on through the things to buy below.`}><${Few} label="Work" list=${work} show=${20} row=${row} /><//>`}
    ${parked.length > 0 && html`<${Section} title="Parked" side=${parked.length}><${Few} label="Parked" list=${parked} show=${on ? 8 : 3} row=${row} /><//>`}
    ${buys.length > 0 && html`<${Section} title="Things to buy" side=${html`<a href="#/buying">Buying</a>`}><${Few} label="Things to buy" list=${buys} show=${on ? 8 : 3} row=${row} /><//>`}
    ${closed.length > 0 && html`<${Section} title="Finished" side=${closed.length}><${Few} label="Finished" list=${closed} show=${on ? 8 : 3} row=${(i) => html`<${Row} key=${i.id} title=${i.title} sub=${i.resolution} href=${link('projects', i.id)} done end=${i.spent_actual != null && html`<${Price} value=${i.spent_actual} sure />`} />`} /><//>`}
    ${!work.length && !parked.length && !buys.length && !closed.length && html`<p class="empty">Nothing matches.</p>`}
    <${TakeAway} items=${[...work, ...parked, ...buys]} title="Work, in order" />`;
}
