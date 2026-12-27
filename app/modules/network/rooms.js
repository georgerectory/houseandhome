// rooms.js - how well the Wi-Fi reaches each room, on the drawing.
import { html } from '../../vendor/ui.js';
import { Section, Schedule, Row, State } from '../../ui/kit.js';
import { Drawing } from '../house/drawing.js';
import { byRoom, signalWord } from './sums.js';
import { Bars } from './map.js';
import { shared } from '../../data/mine.js';

export function Rooms({ h }) {
  // Who stands where says who is in, so a shared screen has the rooms alone.
  const list = byRoom(h.house, h.building); const weak = list.filter((x) => x.worst < -67); const poor = list[0]; const to = (id) => `#/house?layer=network&room=${encodeURIComponent(id)}`;
  return html`<p class="network-is"><strong>${weak.length ? `Weak in ${weak.length === 1 ? weak[0].room.name : `${weak.length} rooms`}.` : 'Good enough for video everywhere.'}</strong> ${weak.length ? 'Video may stutter in the far corners.' : `The far corner of ${poor.room.name} is the weakest, and still ${signalWord(poor.worst).toLowerCase()}.`}</p>
    <div class="cols cols--main"><div class="network-draw"><${Drawing} layer="network" people=${shared() ? [] : undefined} onPick=${(hit) => { if (hit?.room) location.hash = to(hit.room); }} /></div>
    <div><${Section} title="Weakest corner of each room" side=${html`<a href="#/house?layer=network">Larger drawing</a>`}><${Schedule} label="Rooms, weakest first">${list.map((x) => html`<${Row} key=${x.room.id} title=${x.room.name} href=${to(x.room.id)} end=${html`<small>${signalWord(x.worst)}</small><${Bars} db=${x.worst} />`} />`)}<//><p class="t-s t-2 gap-t">Worked out from the drawing, not measured.</p><//>
    <${Section} title="Not recorded"><${Schedule}><${Row} off icon="drawings" title="Where the cables run" sub="To be drawn before walls are closed" end=${html`<${State} is="planned">Not recorded<//>`} /><//><//></div></div>`;
}
