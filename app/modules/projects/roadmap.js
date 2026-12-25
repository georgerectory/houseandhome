// roadmap.js - the same rows read four ways: a timeline whose bars carry
// their titles and open where they stand, a cascade by when, by trade
// and by room. Filters live in the address; what is folded away and what
// is open are remembered on this device.
import { html, useState } from '../../vendor/ui.js';
import { Section, Segmented, Button, Icon } from '../../ui/kit.js';
import { link, setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { today } from '../../data/store.js';
import * as prefs from '../../data/prefs.js';
import { byOrder, colStart, colEnd, isParked } from '../../engine/roadmap-model.js';
import { tradeGroups } from '../../engine/roadmap-summary.js';
import { board, doable, jobsOf, narrow, isWork, isOpen, BANDS, nice } from './plan.js';
import { plural } from './which-house.js';
import { Job, Few, Filters, TakeAway, bandOf, where, whose } from './parts.js';

const READ = [{ id: 'line', label: 'Timeline' }, { id: 'when', label: 'When' }, { id: 'trade', label: 'Trade' }, { id: 'room', label: 'Room' }];
const KEY = 'hh-projects-roadmap'; const kept = () => prefs.getJSON(KEY, { shut: [], open: [] });

/** How a bar looks says how it stands: solid is under way, a yellow edge
 *  could start today, dashed waits for something. */
function standing(b, ready) { const i = b.item; if (!i) return b.kids.some((k) => k.item.status === 'in_progress') ? 'going' : 'planned'; if (i.status === 'done') return 'done'; if (i.status === 'in_progress') return 'going'; if (isParked(i)) return 'parked'; if (b.kids.length) return 'planned'; if (ready.can.has(i.id)) return 'ready'; const r = ready.state.get(i.id); return ['waiting_on_work', 'waiting_on_materials', 'blocked'].includes(r) ? 'waits' : 'planned'; }

function Bar({ b, deep = 0, ready, open, flip }) {
  const opens = b.kids.length > 0; const on = opens && open.has(b.id); const s = standing(b, ready); const label = html`<span class="projects-bar__title">${s === 'done' && html`<${Icon} name="check" />`}${b.title}</span>${s === 'parked' && html`<span class="projects-bar__more">Parked</span>`}${opens && html`<span class="projects-bar__more">${b.done ? `${b.done} of ${b.total}` : plural(b.total, deep ? 'step' : 'job')}<${Icon} name="right" /></span>`}`;
  const place = { '--a': b.from + 1, '--b': b.to + 2, '--p': b.total ? b.done / b.total : 0 }; const c = `projects-bar projects-bar--${s}${deep ? ' projects-bar--in' : ''}`;
  return html`<div class="projects-line__row" role="listitem">${opens ? html`<button type="button" class=${c} style=${place} aria-expanded=${on ? 'true' : 'false'} onClick=${() => flip(b.id)}>${label}</button>` : html`<a class=${c} style=${place} href=${link('projects', b.id)}>${label}</a>`}</div>
    ${on && html`<div class="projects-inside" role="list" aria-label=${`Inside ${b.title}`}>${b.kids.map((k) => html`<${Bar} key=${k.id} b=${k} deep=${deep + 1} ready=${ready} open=${open} flip=${flip} />`)}${b.item && html`<div class="projects-line__row"><a class="projects-inside__all" href=${link('projects', b.id)}>All about ${b.title}</a></div>`}</div>`}`;
}

function Timeline({ d, items, ctx, q }) {
  const [mem, set] = useState(kept); const save = (next) => { set(next); prefs.setJSON(KEY, next); }; const toggle = (k, id) => save({ ...mem, [k]: mem[k].includes(id) ? mem[k].filter((x) => x !== id) : [...mem[k], id] });
  const at = board(items, ctx, { small: q.small !== 'off', links: d.knowledge_links }); const ready = { state: new Map(d.work_item_readiness.map((r) => [r.id, r.readiness])), can: new Set(doable(d.work_item_readiness, d.items, { minutes: 1e6 }).map((i) => i.id)) }; const shut = new Set(mem.shut); const looking = !!(q.q || q.room || q.trade); const open = looking ? new Set(at.phases.flatMap((p) => p.bars.map((b) => b.id))) : new Set(mem.open);
  const all = at.phases.flatMap((p) => p.bars).filter((b) => b.kids.length); const every = all.length > 0 && all.every((b) => open.has(b.id));
  if (!at.phases.length && !at.finished.length && !at.parked.length) return html`<p class="empty">Nothing matches.</p>`;
  const groups = [...at.phases, ...(at.finished.length ? [{ key: 'finished', label: 'Finished', bars: at.finished, left: '', start: true }] : [])];
  return html`<div class="projects-line"><div class="projects-line__head" aria-hidden="true">${BANDS.map((b, i) => html`<span key=${b}>${i ? b : html`<${Icon} name="check" /><span class="projects-line__done">${b}</span>`}${i === 1 && html`<small>${say.date(today())}</small>`}</span>`)}</div>
    <p class="sr">Bars run from the band they start in to the band they end in: done, now, next, later. Today is the line between done and now.</p>
    ${groups.map((p) => { const id = p.key; const folded = p.start ? !shut.has(id) && !looking : shut.has(id) && !looking; return html`<section key=${id} class="projects-phase"><h2 class="projects-phase__name"><button type="button" aria-expanded=${folded ? 'false' : 'true'} onClick=${() => toggle('shut', id)}><${Icon} name="right" />${p.label}<small>${p.left ?? `${p.count} to do`}</small></button></h2>
      ${!folded && html`<div role="list" aria-label=${p.label}>${p.bars.map((b) => html`<${Bar} key=${b.id} b=${b} ready=${ready} open=${open} flip=${(x) => toggle('open', x)} />`)}</div>`}</section>`; })}
    <span class="projects-line__today" aria-hidden="true"></span></div>
    <div class="projects-key"><span class="projects-key__going">Under way</span><span class="projects-key__ready">Could start today</span><span class="projects-key__waits">Waits for something</span>${all.length > 0 && !looking && html`<${Button} small kind="quiet" onClick=${() => save({ ...mem, open: every ? [] : all.map((b) => b.id) })}>${every ? 'Close all' : 'Open all'}<//>`}</div>
    ${at.parked.length > 0 && html`<${Section} title="Parked" side=${at.parked.length}><${Few} label="Parked" list=${at.parked} show=${4} row=${(i) => html`<${Job} key=${i.id} i=${i} sub=${where(i, i.summary)} />`} /><//>`}`;
}

/** Each job in full where it starts, and named where it only carries on. */
function ByWhen({ jobs, done }) {
  const cols = [[1, 'now'], [2, 'next'], [3, 'later']]; const n = (c) => Math.min(3, c - 1);
  return html`<div class="cols cols--3">${cols.map(([c]) => { const mine = jobs.filter((i) => n(colStart(i)) === c).sort(byOrder); const on = jobs.filter((i) => n(colStart(i)) < c && n(colEnd(i)) >= c); return html`<${Section} key=${c} title=${BANDS[c]} side=${mine.length}>${mine.length ? html`<${Few} label=${BANDS[c]} list=${mine} show=${8} row=${(i) => html`<${Job} key=${i.id} i=${i} sub=${where(i, i.project, whose(i))} />`} />` : html`<p class="empty">Nothing starts here.</p>`}${on.length > 0 && html`<p class="t-s t-2 gap-t">Still going: ${on.map((i) => i.title).join(', ')}</p>`}<//>`; })}</div>
    ${done.length > 0 && html`<${Section} title="Done" side=${done.length}><${Few} label="Done" list=${done} show=${4} row=${(i) => html`<${Job} key=${i.id} i=${i} end=${i.resolved_at && html`<small>${say.date(i.resolved_at.slice(0, 10))}</small>`} />`} /><//>`}`;
}
const Groups = ({ groups }) => (groups.length ? html`<div class="projects-groups">${groups.map((g) => html`<${Section} key=${g.key} title=${g.label} side=${g.items.length}><${Few} label=${g.label} list=${[...g.items].sort((a, b) => colStart(a) - colStart(b) || byOrder(a, b))} show=${5} row=${(i) => html`<${Job} key=${i.id} i=${i} sub=${[g.room ? null : i.room_name, i.project].filter(Boolean).join(' \u00b7 ') || null} end=${html`<small>${bandOf(i)}</small>`} />`} /><//>`)}</div>` : html`<p class="empty">Nothing matches.</p>`);

export function Roadmap({ d, q, ctx }) {
  const as = READ.some((r) => r.id === q.as) ? q.as : prefs.getOneOf('hh-projects-as', READ.map((r) => r.id), 'line'); const work = d.items.filter(isWork); const items = narrow(work, { trade: q.trade, room: q.room, q: q.q }); const on = [q.q, q.room, q.trade].filter(Boolean).length; const [looking, look] = useState(on > 0);
  const jobs = items.filter((i) => i.level !== 'project' && i.level !== 'step').map((i) => ({ ...i, project: ctx.itemById[i.parent_id]?.title ?? null })); const { live, done } = jobsOf(jobs.map((i) => (isParked(ctx.itemById[i.parent_id] ?? {}) && isOpen(i) ? { ...i, horizon: 'someday' } : i)));
  const pick = (v) => { prefs.set('hh-projects-as', v); setQuery({ as: v === 'line' ? null : v }); };
  return html`<div class="apart projects-how"><${Segmented} label="Read it as" options=${READ} value=${as} onChange=${pick} /><${Button} kind="quiet" icon=${looking ? 'close' : 'search'} label=${looking ? 'Stop filtering' : 'Filter'} onClick=${() => { if (looking) setQuery({ q: null, room: null, trade: null }); look(!looking); }} /></div>
    ${looking && html`<${Filters} items=${work} q=${q}>${on > 0 && html`<p class="t-s t-2" role="status">${plural(live.length, 'open job')}</p>`}<//>`}
    ${as === 'when' ? html`<${ByWhen} jobs=${live} done=${done} />` : as === 'trade' ? html`<${Groups} groups=${tradeGroups(live, ctx)} />` : as === 'room' ? html`<${Groups} groups=${rooms(live)} />` : html`<${Timeline} d=${d} items=${items} ctx=${ctx} q=${q} />`}
    <${TakeAway} items=${jobs} title=${`${d.property?.name ?? 'The house'}: the work`} />`;
}
function rooms(live) { const by = new Map(); for (const i of live) { const k = i.room_name ?? ''; if (!by.has(k)) by.set(k, []); by.get(k).push(i); } return [...by].sort((a, b) => Number(!a[0]) - Number(!b[0]) || b[1].length - a[1].length).map(([k, items]) => ({ key: k || 'none', label: k || 'The whole house', items, room: true })); }
export { nice };
