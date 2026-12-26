// room-ties.js - one room, and the way from it to everything that hangs
// off it: its devices, its work and what is kept there.
import { html } from '../../vendor/ui.js';
import { Schedule, Row } from '../../ui/kit.js';
import { home, pretend } from '../runtime.js';
import { plural } from './which-house.js';
import { allIn } from './room.js';
import { inRoom, sameRoom } from './ties.js';

/** The same room in the house that is running, when it is this house.
 *  A building is called by its house, then its version. */
export const running = (room, key) => (!pretend.value && home.value?.building.id.split('/')[0] === key ? sameRoom(room, home.value.building.rooms) : null);
export const devicesIn = (room) => (room ? home.value.house.devices.filter((x) => x.room === room.id && x.status === 'in_use').length : 0);

export function RoomTies({ d, room, live, house }) {
  const x = inRoom(d, room.roomKey ?? room.id, live); const on = running(room, house); const n = devicesIn(on); const work = [x.jobs && plural(x.jobs, 'open job'), x.buys && `${plural(x.buys, 'thing')} to buy`].filter(Boolean); const here = [...x.things, ...x.stores];
  if (!n && !work.length && !here.length) return html`<p class="t-2">Nothing else is recorded here.</p>`;
  return html`<${Schedule}>${n > 0 && html`<${Row} title="Devices" sub=${plural(n, 'device')} href=${`#/house?room=${encodeURIComponent(on.id)}`} />`}${work.length > 0 && html`<${Row} title="Work" sub=${work.join(', ')} href=${allIn(x.name)} />`}${here.length > 0 && html`<${Row} title="Equipment and stores" sub=${here.join('; ')} href="#/drawings?view=register" />`}<//>`;
}
