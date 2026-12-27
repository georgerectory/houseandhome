// Sound and screens: what is playing, in which rooms, and how loud. A
// room switched on beside a tune joins it.
import { html } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, Switch, Range, Icon, styles, say as tell } from '../../ui/kit.js';
import { Strips } from '../../ui/charts.js';
import { say } from '../../shell/words.js';
import { home, stateOf, minute, roomName, activeNow } from '../../home/runtime.js';
import { open, send, sendAll, scene } from '../../home/control.js';
import { ready, heard, says, lately, Flick, NotYet } from '../../home/ready.js';
import { fitted, silence, NotLinked } from '../house/first.js';
import { canDo, inOrder, under } from '../house/common.js';
import { activity, known } from '../../kernel/capabilities.js';
import { spells, lasted } from '../../domain/spells.js';
import { DAY, MIN } from '../../kernel/time.js';
import { groups, sayRooms } from './sums.js';

await styles(import.meta.url);
/** Speakers in the order the rooms are said, and what each is called: its
 *  room, unless two share one. */
const speakers = () => { const all = fitted('speaker'); return [...inOrder(home.value.building.rooms).flatMap((r) => all.filter((d) => d.room === r.id)), ...all.filter((d) => !home.value.building.rooms.some((r) => r.id === d.room))]; };
const named = (d) => (fitted('speaker').filter((x) => x.room === d.room).length > 1 ? d.name : roomName(d.room ?? 'outside'));
const Volume = ({ d }) => { const v = says(d, 'volume') ? Math.round(stateOf(d.id).volume) : null; return html`<div class="sound__vol"><${Range} value=${v} label=${`${d.name} volume`} unit="%" tint="sound" onSettle=${(volume) => send(d.id, { volume })} /><output>${v === null ? silence(d) : `${v}%`}</output></div>`; };

/** One tune and every speaker: on where it plays, off where it could. */
function Tune({ g, all }) {
  const names = sayRooms(g.list.map(named)); const where = (d) => { const s = stateOf(d.id); return !says(d, 'playing') ? silence(d) : s.playing ? `Playing ${s.title}` : 'Quiet'; };
  const flip = (d, on) => sendAll([{ id: d.id, settings: on ? { playing: false } : { playing: true, title: g.title, artist: g.artist } }], on ? `${named(d)} quiet` : `${named(d)} joined`);
  return html`<div class="sound__group"><div class="sound__now"><div><p class="sound__title">${g.title || 'Something'}</p><p class="t-2">${g.artist ? `${g.artist}. ` : ''}${names}</p></div><button type="button" class="btn btn--main sound__play" aria-label=${`Pause in ${names}`} onClick=${() => sendAll(g.list.map((d) => ({ id: d.id, settings: { playing: false } })), `${names} quiet`)}><${Icon} name="pause" /></button></div>
    <${Schedule} label="Rooms">${all.map((d) => { const on = g.list.includes(d); return html`<div class="sound__room" key=${d.id}><${Row} icon="sound" tint=${on ? 'sound' : null} title=${named(d)} sub=${on ? null : where(d)} onOpen=${() => open(d.id)} end=${says(d, 'playing') ? html`<${Switch} on=${on} label=${`${named(d)}: ${on ? 'quiet' : `join ${g.title}`}`} onChange=${() => flip(d, on)} />` : html`<${Button} small label=${`${named(d)}: join ${g.title}`} onClick=${() => flip(d, false)}>Join<//>`} />${on && html`<${Volume} d=${d} />`}</div>`; })}<//></div>`;
}

function Playing() {
  const all = speakers(); if (!all.length) return html`<${NotLinked} title="No speaker is linked yet" what="the speakers">Once one is, this says what is playing and in which rooms, and brings another room in with one press.<//>`; const list = groups(all.filter(heard), stateOf); const told = all.filter((d) => says(d, 'playing')).length; if (list.length) return list.map((g) => html`<${Tune} key=${g.key} g=${g} all=${all} />`);
  return html`<div class="sound__now"><p class="sound__title">${told ? 'Quiet' : silence(all.find((d) => stateOf(d.id)?.heard))}</p>${told > 0 && told < all.length && html`<p class="t-2">Heard from ${told} of ${all.length} speakers.</p>`}</div><${Schedule} label="Rooms">${all.map((d) => html`<${Row} key=${d.id} icon="sound" title=${named(d)} sub=${says(d, 'volume') ? `Volume ${Math.round(stateOf(d.id).volume)}%` : silence(d)} onOpen=${() => open(d.id)} end=${html`<${Button} icon="play" label=${`Play in ${named(d)}`} onClick=${() => { if (send(d.id, { playing: true })) tell(`${named(d)} playing`, { undo: () => send(d.id, { playing: false }) }); }} />`} />`)}<//>`;
}

function Screens({ h }) {
  void minute.value; const list = fitted('tv'); if (!list.length) return null; const t = h.sim.time(); const film = h.house.scenes.find((s) => s.id === 'film' && canDo(s.then, h.house));
  return html`<${Section} title="Screens" side=${film && html`<${Button} small icon="tv" onClick=${() => scene('film')}>Film<//>`}><${Schedule}>${list.map((d) => { const s = stateOf(d.id); const last = spells(h.house.events, d.id, t - 7 * DAY, t, !!s.on).at(-1); return html`<div class="sound__room" key=${d.id}><${Row} icon="tv" tint=${s.on ? 'sound' : null} title=${d.name} sub=${under(d.name, roomName(d.room), !says(d, 'on') ? silence(d) : s.on ? `On since ${last ? say.when(last.since ?? last.from) : 'just now'}` : last ? `Last on ${say.past(last.from)} to ${say.clock(last.to)}` : `Not on ${lately(h)}`)} onOpen=${() => open(d.id)} end=${html`<${Flick} d=${d} />`} />${s.on && html`<${Volume} d=${d} />`}</div>`; })}<//><//>`;
}

function Heard({ h }) {
  void minute.value; const t = h.sim.time(); const list = [...speakers(), ...fitted('tv')].map((d) => ({ d, s: spells(h.house.events, d.id, t - DAY, t, activeNow(d)) })).filter((x) => x.s.length);
  return html`<${Section} title="Last 24 hours">${list.length ? html`<${Strips} label="When each was on" from=${t - DAY} to=${t} rows=${list.map(({ d, s }) => ({ name: d.kind === 'tv' ? d.name : named(d), tint: 'sound', spells: s, said: say.minutes(lasted(s) / MIN) }))} />` : html`<p class="t-2">${[...fitted('speaker'), ...fitted('tv')].every((d) => known(activity(d, stateOf(d.id)))) ? 'Nothing played.' : 'Not known. Nothing has been heard to play.'}</p>`}<//>`;
}

export default function Sound() {
  if (!ready()) return html`<${NotYet} title="Sound and screens" />`; const h = home.value; const on = fitted('speaker', 'tv').filter(activeNow); const made = fitted('speaker'); const pretend = made.length > 0 && made.every((d) => d.source === 'simulated');
  if (!fitted('speaker', 'tv').length) return html`<${Page} title="Sound and screens"><${NotLinked} icon="sound" title="No speaker or screen is linked yet" kinds=${['speaker', 'tv']} what="the speakers and the television" layer="sound">Once one is, this says what is playing and in which rooms, and makes the whole house quiet with one press.<//><//>`;
  return html`<${Page} title="Sound and screens" acts=${on.length > 1 && html`<${Button} icon="moon" onClick=${() => sendAll(on.map((d) => ({ id: d.id, settings: d.kind === 'tv' ? { on: false } : { playing: false } })), 'Everything quiet')}>All quiet<//>`}>
    <div class="cols cols--2"><div><${Playing} /></div><div><${Screens} h=${h} /><${Heard} h=${h} />${pretend && html`<p class="t-s t-2 gap-t">The tunes named here are invented. No music service is linked.</p>`}</div></div><//>`;
}
