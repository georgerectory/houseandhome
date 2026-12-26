// room.js - what else belongs to a room: its jobs, the work planned for
// it, and the papers for what stands in it. Ticked here, it is ticked in
// Jobs and on Today: they are the same rows.
import { html } from '../../vendor/ui.js';
import { Section, Schedule, Row, Tick } from '../../ui/kit.js';
import { link } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { rows, today } from '../../data/store.js';
import { viewer } from '../../data/mine.js';
import { usePlans } from '../../data/plans.js';
import { pretend } from '../../home/runtime.js';
import { doneJob, doneToday } from '../../home/acts.js';
import { Job, howLong, whose } from '../../home/plans/parts.js';
import { jobsOf } from '../../home/plans/plan.js';
import { allIn } from '../../home/plans/room.js';
import { dueOn } from '../../domain/chores.js';
import { jobsIn, papersIn, workIn } from '../../domain/joined.js';

const SHOW = 4;
function Jobs({ h, room }) {
  const k = today(); const list = jobsIn(room, h.building, rows('chores'), rows('chore_logs'), k).filter(({ chore }) => !chore.months?.length || chore.months.includes(+k.slice(5, 7))); if (!list.length) return null;
  const when = (c) => { if (doneToday(c)) return 'Done today'; const on = dueOn(c, rows('chore_logs'), k); return on <= k ? 'Due' : say.near(on); };
  return html`<${Section} title="Jobs here" side=${html`<a href="#/chores">All jobs</a>`}><${Schedule}>${list.slice(0, SHOW).map(({ chore: c }) => html`<${Row} key=${c.id} done=${!!doneToday(c)} lead=${html`<${Tick} on=${!!doneToday(c)} label=${c.title} onChange=${() => (doneToday(c) ? import('../../data/store.js').then((m) => m.close('chore_logs', doneToday(c).id)) : doneJob(c))} />`} title=${c.title} sub=${say.minutes(c.minutes)} end=${html`<span class="row__when">${when(c)}</span>`} />`)}<//><//>`;
}
function Work({ h, room }) {
  const { data } = usePlans('house'); const key = data?.property?.building_key; if (!data || (key && !h.building.id.startsWith(`${key}/`))) return null;
  const list = workIn(room, jobsOf(data.items).live); if (!list.length) return null; const name = list[0].room_name;
  return html`<${Section} title="Work planned" side=${html`<a href=${allIn(name)}>${list.length > SHOW ? `All ${list.length}` : 'In Projects'}</a>`}><${Schedule}>${list.slice(0, SHOW).map((i) => html`<${Job} key=${i.id} i=${i} sub=${[howLong(i), whose(i)].filter(Boolean).join(', ') || null} />`)}<//><//>`;
}
function Papers({ h, room }) {
  const list = papersIn(room, h.house.devices, rows('records')); if (!list.length) return null;
  return html`<${Section} title="Papers"><${Schedule}>${list.map((r) => html`<${Row} key=${r.id} icon="records" title=${r.title} sub=${[`${r.kind[0].toUpperCase()}${r.kind.slice(1)}`, r.ends_on && `until ${say.day(r.ends_on, true)}`].filter(Boolean).join(', ')} href=${link('records', r.id)} />`)}<//><//>`;
}
/** Nothing real is shown against a house that is only an example. */
export const RoomToo = ({ h, room }) => (pretend.value ? null : html`<div class="cols cols--2 house-too"><div><${Jobs} h=${h} room=${room} /><${Papers} h=${h} room=${room} /></div><div>${viewer() && html`<${Work} h=${h} room=${room} />`}</div></div>`);
