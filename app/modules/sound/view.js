// Sound and screens: what is playing, in which rooms, and how loud. A
// room switched on beside a tune joins it.
import { html } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, Switch, Range, State, Icon, styles, say as tell } from '../../ui/kit.js';
import { Strips } from '../../ui/charts.js';
import { say } from '../../shell/words.js';
import { home, stateOf, ofKind, minute, roomName, activeNow } from '../../home/runtime.js';
import { open, send, sendAll, scene } from '../../home/control.js';
import { ready, heard, says, lately, Flick, NotYet } from '../../home/ready.js';
import { activity, known, NOT_KNOWN } from '../../kernel/capabilities.js';
import { spells, lasted } from '../../domain/spells.js';
import { DAY, MIN } from '../../kernel/time.js';
import { groups, sayRooms } from './sums.js';

await styles(import.meta.url);
const fitted = (...k) => ofKind(...k).filter((d) => d.status === 'in_use');
const Volume = ({ d }) => { const v = says(d, 'volume') ? Math.round(stateOf(d.id).volume) : null; return html`<div class="sound__vol"><${Range} value=${v} label=${`${d.name} volume`} unit="%" tint="sound" onSettle=${(volume) => send(d.id, { volume })} /><output>${v === null ? NOT_KNOWN : `${v}%`}</output></div>`; };

/** One tune and every speaker: on where it plays, off where it could. */
function Tune({ g, all }) {
  const names = sayRooms(g.list.map((d) => roomName(d.room))); const where = (d) => { const s = stateOf(d.id); return !says(d, 'playing') ? NOT_KNOWN : s.playing ? `Playing ${s.title}` : 'Quiet'; };
  const flip = (d, on) => sendAll([{ id: d.id, settings: on ? { playing: false } : { playing: true, title: g.title, artist: g.artist } }], on ? `${roomName(d.room)} quiet` : `${roomName(d.room)} joined`);
  return html`<div class="sound__group"><div class="sound__now"><div><p class="sound__title">${g.title || 'Something'}</p><p class="t-2">${g.artist ? `${g.artist}. ` : ''}${names}</p></div><button type="button" class="btn btn--main sound__play" aria-label=${`Pause in ${names}`} onClick=${() => sendAll(g.list.map((d) => ({ id: d.id, settings: { playing: false } })), `${names} quiet`)}><${Icon} name="pause" /></button></div>
    <${Schedule} label="Rooms">${all.map((d) => { const on = g.list.includes(d); return html`<div class="sound__room" key=${d.id}><${Row} icon="sound" tint=${on ? 'sound' : null} title=${roomName(d.room)} sub=${on ? null : where(d)} onOpen=${() => open(d.id)} end=${says(d, 'playing') ? html`<${Switch} on=${on} label=${`${roomName(d.room)}: ${on ? 'quiet' : `join ${g.title}`}`} onChange=${() => flip(d, on)} />` : html`<${Button} small label=${`${roomName(d.room)}: join ${g.title}`} onClick=${() => flip(d, false)}>Join<//>`} />${on && html`<${Volume} d=${d} />`}</div>`; })}<//></div>`;
}

function Playing() {
  const all = fitted('speaker'); if (!all.length) return html`<p class="t-2">No speaker is linked to the house yet.</p>`; const list = groups(all.filter(heard), stateOf); const told = all.filter((d) => says(d, 'playing')).length; if (list.length) return list.map((g) => html`<${Tune} key=${g.key} g=${g} all=${all} />`);
  return html`<div class="sound__now"><p class="sound__title">${told ? 'Quiet' : NOT_KNOWN}</p>${told > 0 && told < all.length && html`<p class="t-2">In ${told} of ${all.length} rooms. The rest are not known.</p>`}</div><${Schedule} label="Rooms">${all.map((d) => html`<${Row} key=${d.id} icon="sound" title=${roomName(d.room)} sub=${says(d, 'volume') ? `Volume ${Math.round(stateOf(d.id).volume)}%` : NOT_KNOWN} onOpen=${() => open(d.id)} end=${html`<${Button} icon="play" label=${`Play in ${roomName(d.room)}`} onClick=${() => { if (send(d.id, { playing: true })) tell(`${roomName(d.room)} playing`, { undo: () => send(d.id, { playing: false }) }); }} />`} />`)}<//>`;
}

function Screens({ h }) {
  void minute.value; const list = fitted('tv'); if (!list.length) return null; const t = h.sim.time(); const film = h.house.scenes.find((s) => s.id === 'film');
  return html`<${Section} title="Screens" side=${film && html`<${Button} small icon="tv" onClick=${() => scene('film')}>Film<//>`}><${Schedule}>${list.map((d) => { const s = stateOf(d.id); const last = spells(h.house.events, d.id, t - 7 * DAY, t, !!s.on).at(-1); return html`<div class="sound__room" key=${d.id}><${Row} icon="tv" tint=${s.on ? 'sound' : null} title=${d.name} sub=${`${roomName(d.room)}. ${!says(d, 'on') ? NOT_KNOWN : s.on ? `On since ${last ? say.when(last.since ?? last.from) : 'just now'}` : last ? `Last on ${say.past(last.from)} to ${say.clock(last.to)}` : `Not on ${lately(h)}`}`} onOpen=${() => open(d.id)} end=${html`<${Flick} d=${d} />`} />${s.on && html`<${Volume} d=${d} />`}</div>`; })}<//>
    ${film && html`<p class="t-s t-2 gap-t">Film: ${film.note.charAt(0).toLowerCase()}${film.note.slice(1)}</p>`}<//>`;
}

function Heard({ h }) {
  void minute.value; const t = h.sim.time(); const list = [...fitted('speaker'), ...fitted('tv')].map((d) => ({ d, s: spells(h.house.events, d.id, t - DAY, t, activeNow(d)) })).filter((x) => x.s.length);
  return html`<${Section} title="Last 24 hours">${list.length ? html`<${Strips} label="When each was on" from=${t - DAY} to=${t} rows=${list.map(({ d, s }) => ({ name: d.kind === 'tv' ? d.name : roomName(d.room), tint: 'sound', spells: s, said: say.minutes(lasted(s) / MIN) }))} />` : html`<p class="t-2">${[...fitted('speaker'), ...fitted('tv')].every((d) => known(activity(d, stateOf(d.id)))) ? 'Nothing played.' : 'Not known. Nothing has been heard to play.'}</p>`}<//>`;
}

export default function Sound() {
  if (!ready()) return html`<${NotYet} title="Sound and screens" />`; const h = home.value; const on = fitted('speaker', 'tv').filter(activeNow); const pretend = fitted('speaker').every((d) => d.source === 'simulated');
  return html`<${Page} title="Sound and screens" acts=${on.length > 1 && html`<${Button} icon="moon" label="Everything quiet" onClick=${() => sendAll(on.map((d) => ({ id: d.id, settings: d.kind === 'tv' ? { on: false } : { playing: false } })), 'Everything quiet')} />`}>
    <div class="cols cols--2"><div><${Playing} /></div><div><${Screens} h=${h} /><${Heard} h=${h} />${pretend && html`<${Section} title="Not linked"><${Schedule}><${Row} off icon="sound" title="Music service" sub="The tunes named here are invented until one is" end=${html`<${State} is="planned">Not linked<//>`} /><//><//>`}</div></div><//>`;
}
