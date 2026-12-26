// room.js - a room, wherever a job names one: into the house, onto the
// plan, and to the rest of the work there.
import { html } from '../../vendor/ui.js';
import { link } from '../../shell/router.js';
import { home, pretend } from '../runtime.js';
import { jobsOf, WHOLE_HOUSE } from './plan.js';
import { plural } from './which-house.js';
import { roomOn, useDrawn } from './drawn.js';

/** Everything asked of one room, narrowed the way the lists are. */
export const allIn = (room) => `${link('projects')}?tab=all&room=${encodeURIComponent(room)}`;
export const allBy = (trade) => `${link('projects')}?tab=all&trade=${encodeURIComponent(trade)}`;

/** Its name opens the room itself, when the house on the House screen is
 *  the one being planned; beside it, the plan of its floor. */
export function RoomLinks({ d, i, name }) {
  const { stages, key } = useDrawn(d.property); const h = home.value; const mine = !pretend.value && h?.building.id.startsWith(`${key}/`) ? h.building.rooms.find((r) => r.roomKey === i.room_key) : null; const at = i.room_key ? roomOn(stages, i.room_key) : null; const { live, parked } = jobsOf(d.items); const more = [...live, ...parked].filter((x) => x.id !== i.id && (x.room_name ?? WHOLE_HOUSE) === name).length;
  return html`<span class="plans-room plans-room--one">${mine ? html`<a href=${`${link('house')}?room=${encodeURIComponent(mine.id)}`}>${name}</a>` : html`<span>${name}</span>`}${at && html`<a href=${`${link('drawings')}?floor=${encodeURIComponent(at.level)}`}>On the plan</a>`}${more > 0 && html`<a href=${allIn(name)}>${plural(more, 'other job')}</a>`}</span>`;
}
/** The plan of a room, to stand at the end of its heading. */
export function OnPlan({ d, room }) { const { stages } = useDrawn(d.property); const at = room && roomOn(stages, room); return at ? html`<a href=${`${link('drawings')}?floor=${encodeURIComponent(at.level)}`}>On the plan</a>` : null; }

/** What the materials book says goes on this room: by the room it is
 *  filed under, or by name in its "goes on" line. */
export function finishes(d, room) {
  const said = (m) => /^goes on:\s*(.+)$/im.exec(m.notes ?? '')?.[1].toLowerCase() ?? ''; const is = String(room ?? '').toLowerCase(); if (!is) return [];
  return (d.theme_book ?? []).filter((m) => !['rejected', 'retired'].includes(m.status) && (m.room_name === room || said(m).split(/,| and /).some((x) => x.trim() === is)));
}
