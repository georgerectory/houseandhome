// roadmap.js - the same rows read four ways: a timeline whose bars carry
// their titles and open where they stand, a cascade by when, by trade
// and by room. What is parked stands under all four. The filters live in
// the address; they, what is folded away and what is open are remembered
// on this device.
import { html, useState } from '../../vendor/ui.js';
import { Section, Segmented, Button, Icon } from '../../ui/kit.js';
import { link, setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { today } from '../../data/store.js';
import * as prefs from '../../data/prefs.js';
import { byOrder, colStart, isParked } from '../../engine/roadmap-model.js';
import { doable, narrow, readings, isWork, jobsOf, phaseName, BANDS } from '../../home/plans/plan.js';
import { plural } from '../../home/plans/which-house.js';
import { OnPlan } from '../../home/plans/room.js';
import { Job, Few, Filters, TakeAway, bandOf, lookAtAll, looking, useLook, where, whose } from '../../home/plans/parts.js';

const READ = [{ id: 'line', label: 'Timeline' }, { id: 'when', label: 'When' }, { id: 'trade', label: 'Trade' }, { id: 'room', label: 'Room' }];
const KEY = 'hh-projects-roadmap'; const kept = () => prefs.getJSON(KEY, { shut: [], open: [] });

/** How a bar looks says how it stands: solid is under way, a yellow edge
 *  could start today, dashed waits for something. */
function standing(b, ready) { const i = b.item; const inside = (x) => x.kids.some((k) => (k.item && ready.can.has(k.item.id)) || inside(k)); if (!i) return b.kids.some((k) => k.item.status === 'in_progress') ? 'going' : inside(b) ? 'ready' : 'planned'; if (i.status === 'done') return 'done'; if (i.status === 'in_progress') return 'going'; if (isParked(i)) return 'parked'; if (b.kids.length) return inside(b) ? 'ready' : 'planned'; if (ready.can.has(i.id)) return 'ready'; const r = ready.state.get(i.id); return ['waiting_on_work', 'waiting_on_materials', 'blocked'].includes(r) ? 'waits' : 'planned'; }

function Bar({ b, deep = 0, ready, open, flip }) {
  const opens = b.kids.length > 0; const on = opens && open.has(b.id); const s = standing(b, ready); const label = html`<span class="projects-bar__title">${s === 'done' && html`<${Icon} name="check" />`}${b.title}</span>${s === 'parked' && html`<span class="projects-bar__more">Parked</span>`}${opens && html`<span class="projects-bar__more">${b.done ? `${b.done} of ${b.total}` : plural(b.total, deep ? 'step' : 'job')}<${Icon} name="right" /></span>`}`;
  const place = { '--a': b.from + 1, '--b': b.to + 2, '--p': b.total ? b.done / b.total : 0 }; const c = `projects-bar projects-bar--${s}${deep ? ' projects-bar--in' : ''}`;
  return html`<div class="projects-line__row" role="listitem">${opens ? html`<button type="button" class=${c} style=${place} aria-expanded=${on ? 'true' : 'false'} onClick=${() => flip(b.id)}>${label}</button>` : html`<a class=${c} style=${place} href=${link('projects', b.id)}>${label}</a>`}</div>
    ${on && html`<div class="projects-inside" role="list" aria-label=${`Inside ${b.title}`}>${b.kids.map((k) => html`<${Bar} key=${k.id} b=${k} deep=${deep + 1} ready=${ready} open=${open} flip=${flip} />`)}${b.item && html`<div class="projects-line__row"><a class="projects-inside__all" href=${link('projects', b.id)}>All about ${b.title}</a></div>`}</div>`}`;
}

function Timeline({ d, at, q }) {
  const [mem, set] = useState(kept); const save = (next) => { set(next); prefs.setJSON(KEY, next); }; const toggle = (k, id) => save({ ...mem, [k]: mem[k].includes(id) ? mem[k].filter((x) => x !== id) : [...mem[k], id] });
  const ready = { state: new Map(d.work_item_readiness.map((r) => [r.id, r.readiness])), can: new Set(doable(d.work_item_readiness, d.items, { minutes: 1e6 }).map((i) => i.id)) }; const shut = new Set(mem.shut); const found = !!(q.q || q.room || q.trade || q.kind); const open = found ? new Set(at.phases.flatMap((p) => p.bars.map((b) => b.id))) : new Set(mem.open);
  const all = at.phases.flatMap((p) => p.bars).filter((b) => b.kids.length); const every = all.length > 0 && all.every((b) => open.has(b.id));
  if (!at.phases.length && !at.finished.length) return null;
  const groups = [...at.phases, ...(at.finished.length ? [{ key: 'finished', label: 'Finished', bars: at.finished, left: '', start: true }] : [])];
  return html`<div class="projects-line"><div class="projects-line__head" aria-hidden="true">${BANDS.map((b, i) => html`<span key=${b}>${i ? b : html`<${Icon} name="check" /><span class="projects-line__done">${b}</span>`}${i === 1 && html`<small>${say.date(today())}</small>`}</span>`)}</div>
    <p class="sr">Bars run from the band they start in to the band they end in: done, now, next, later. Today is the line between done and now.</p>
    ${groups.map((p) => { const id = p.key; const folded = p.start ? !shut.has(id) && !found : shut.has(id) && !found; return html`<section key=${id} class="projects-phase"><h2 class="projects-phase__name"><button type="button" aria-expanded=${folded ? 'false' : 'true'} onClick=${() => toggle('shut', id)}><${Icon} name="right" />${p.label}<small>${p.left ?? `${p.count} to do`}</small></button></h2>
      ${!folded && html`<div role="list" aria-label=${p.label}>${p.bars.map((b) => html`<${Bar} key=${b.id} b=${b} ready=${ready} open=${open} flip=${(x) => toggle('open', x)} />`)}</div>`}</section>`; })}
    <span class="projects-line__today" aria-hidden="true"></span></div>
    <div class="projects-key"><span class="projects-key__going">Under way</span><span class="projects-key__ready">Could start today</span><span class="projects-key__waits">Waits for something</span>${all.length > 0 && !found && html`<${Button} small kind="quiet" onClick=${() => save({ ...mem, open: every ? [] : all.map((b) => b.id) })}>${every ? 'Close all' : 'Open all'}<//>`}</div>`;
}

/** The project a job is in, or the part of the plan it belongs to when it
 *  has none. */
const under = (i, ctx) => ctx.itemById[i.parent_id]?.title ?? (i.phase ? phaseName(i.phase) : null);
/** Each job in full where it starts, and named where it only carries on. */
const ByWhen = ({ when, ctx }) => html`<div class="cols cols--3">${when.map((c) => html`<${Section} key=${c.key} title=${c.label} side=${c.items.length}>${c.items.length ? html`<${Few} label=${c.label} list=${[...c.items].sort(byOrder)} show=${8} row=${(i) => html`<${Job} key=${i.id} i=${i} sub=${where(i, under(i, ctx), whose(i))} />`} />` : html`<p class="empty">Nothing starts here.</p>`}${c.still.length > 0 && html`<p class="t-s t-2 gap-t">Still going: ${c.still.map((i) => i.title).join(', ')}</p>`}<//>`)}</div>`;
/** By trade says what each trade is wanted for; by room, how much. */
const Groups = ({ d, groups, ctx, room }) => html`<div class="projects-groups">${groups.map((g) => html`<${Section} key=${g.key} title=${g.label} side=${html`<span class="projects-side">${room && html`<${OnPlan} d=${d} room=${g.items[0].room_key} />`}${g.items.length}</span>`} note=${g.themes?.length > 1 && g.themes.map((t) => `${t.theme?.label ?? 'General'} ${t.items.length}`).join(' \u00b7 ')}><${Few} label=${g.label} list=${[...g.items].sort((a, b) => colStart(a) - colStart(b) || byOrder(a, b))} show=${5} row=${(i) => html`<${Job} key=${i.id} i=${i} sub=${(room ? under(i, ctx) : where(i, under(i, ctx))) || null} end=${html`<small>${bandOf(i)}</small>`} />`} /><//>`)}</div>`;

export function Roadmap({ d, q, ctx }) {
  const work = d.items.filter(isWork); useLook(q, work); const as = READ.some((r) => r.id === q.as) ? q.as : prefs.getOneOf('hh-projects-as', READ.map((r) => r.id), 'line'); const on = looking(q); const [asked, ask] = useState(false); const open = asked || on;
  const at = readings(narrow(work, q), ctx, { done: q.done !== 'off', links: d.knowledge_links }); const all = jobsOf(work); const some = at.live.length + at.parked.length; const pick = (v) => { prefs.set('hh-projects-as', v); setQuery({ as: v === 'line' ? null : v }); };
  return html`<div class="apart projects-how"><${Segmented} label="Read it as" options=${READ} value=${as} onChange=${pick} /><${Button} kind="quiet" icon=${open ? 'close' : 'search'} label=${open ? 'Stop filtering' : 'Filter'} onClick=${() => { if (open && on) lookAtAll(q); ask(!open); }} /></div>
    ${open && html`<${Filters} items=${work} q=${q} count=${`${some} of ${plural(all.live.length + all.parked.length, 'open job')}`} />`}
    ${!some && !at.done.length && html`<p class="empty">Nothing matches.</p>`}
    ${as === 'line' ? html`<${Timeline} d=${d} at=${at.line} q=${q} />` : !at.live.length ? null : as === 'when' ? html`<${ByWhen} when=${at.when} ctx=${ctx} />` : html`<${Groups} d=${d} groups=${at[as]} ctx=${ctx} room=${as === 'room'} />`}
    ${at.parked.length > 0 && html`<${Section} title="Parked" side=${at.parked.length}><${Few} label="Parked" list=${at.parked} show=${4} row=${(i) => html`<${Job} key=${i.id} i=${i} sub=${where(i, under(i, ctx), i.summary)} />`} /><//>`}
    ${as !== 'line' && at.done.length > 0 && html`<${Section} title="Done" side=${at.done.length}><${Few} label="Done" list=${at.done} show=${4} row=${(i) => html`<${Job} key=${i.id} i=${i} end=${i.resolved_at && html`<small>${say.date(i.resolved_at.slice(0, 10))}</small>`} />`} /><//>`}
    <${TakeAway} items=${[...at.live, ...at.parked, ...at.done]} title=${`${d.property?.name ?? 'The house'}: the work`} />`;
}
