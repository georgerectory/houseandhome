// House: the drawing, its layers, any room, any device, and the systems.
import { html, useState, useRef, useEffect } from '../../vendor/ui.js';
import { Along, Page, Section, Schedule, Row, Button, Segmented, Icon, Range } from '../../ui/kit.js';
import { KIND_ICON } from '../../ui/icons.js';
import { Drawing } from './drawing.js';
import { LAYERS } from './layers.js';
import { RoomToo } from './room.js';
import { MODULES } from '../../shell/registry.js';
import { ModuleList } from '../../shell/module-list.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { home, stateOf, caught, minute, roomName } from '../../home/runtime.js';
import { open } from '../../home/control.js';
import { Flick, flicks } from '../../home/ready.js';
import { KINDS, tintOf, describe, isActive, known, NOT_KNOWN } from '../../kernel/capabilities.js';
import { roundFor } from '../../shell/lines.js';
import { MIN } from '../../kernel/time.js';

export const DeviceRow = ({ d, where }) => { const s = stateOf(d.id); const off = d.status !== 'in_use'; const on = !off && d.kind !== 'blind' && isActive(d, s); return html`<${Row} icon=${KIND_ICON[d.kind] ?? 'info'} tint=${on ? tintOf(d.kind) : null} title=${d.name} off=${off} sub=${off ? 'Not fitted' : `${where ? `${roomName(d.room ?? 'outside')}. ` : ''}${describe(d, s)}`} onOpen=${() => open(d.id)} end=${flicks(d) && html`<${Flick} d=${d} />`} />`; };

/** The house as it was, put back together from what happened since. */
function stateAgo(h, t) { const was = new Map(); for (const e of [...h.house.events].reverse()) { if (e.at <= t) break; if (e.type === 'change') was.set(e.device, !e.active); else if (e.type === 'first') was.set(e.device, null); } return (id) => { const s = h.house.state(id); if (!was.has(id) || !s) return s; const on = was.get(id); if (on === null) return { heard: null }; const d = h.house.device(id); return { ...s, on, heating: on, playing: on, open: d.kind === 'stopcock' ? !on : on, locked: !on, motion: on, phase: on ? 'running' : 'idle', lpm: on ? 5 : 0, position: d.kind === 'blind' ? (on ? 0 : 100) : s.position, watts: on ? d.watts : 0 }; }; }

export default function House({ route }) {
  const h = home.value; const q = route.query; const layer = LAYERS.some((l) => l.id === q.layer) ? q.layer : 'all'; const room = h?.building.rooms.find((r) => r.id === q.room) ?? null; const level = room?.level ?? h?.building.levels.find((l) => l.id === q.floor)?.id ?? null; const control = useRef(null); const [shut, setShut] = useState(false); const [ago, setAgo] = useState(0); const [playing, play] = useState(false); void minute.value;
  useEffect(() => { if (!playing) return undefined; const t = setInterval(() => setAgo((a) => { if (a <= 10) { play(false); return 0; } return a - 10; }), 160); return () => clearInterval(t); }, [playing]);
  const past = ago && h ? stateAgo(h, h.sim.time() - ago * MIN) : null; const folk = ago && h?.sim.folk ? h.sim.folk.all(h.sim.time() - ago * MIN).filter((p) => p.home && p.room).map((p, i) => { const n = h.graph.nodes.get(p.room); return { initials: p.initials, x: n.x + i * 0.5, y: n.y, h: h.building.levels.find((l) => l.id === n.level).elevation + 1.15, level: n.level }; }) : null;
  const round = layer === 'clean' ? roundFor(40) : null; const devices = (h?.house.devices ?? []).filter((d) => (room ? d.room === room.id : level ? d.level === level : true) && (layer === 'all' || layer === 'clean' || KINDS[d.kind].layer === layer)); const listed = room || layer !== 'all';
  return html`<${Page} title=${room ? room.name : 'House'} lede=${room ? null : 'Tap a room to go in. Hold a lamp to switch it.'} back=${room || level ? { href: `#/house${layer === 'all' ? '' : `?layer=${layer}`}`, label: 'Whole house' } : null}>
    <${Along} class="layers" label="Layers" now=${layer}>${LAYERS.map((l) => html`<button type="button" key=${l.id} class=${`layer t-${l.tint ?? 'light'}`} aria-pressed=${l.id === layer ? 'true' : 'false'} onClick=${() => setQuery({ layer: l.id === 'all' ? null : l.id })}><${Icon} name=${l.icon} /><span>${l.label}</span></button>`)}<//>
    <div class="house"><${Drawing} own layer=${layer} control=${control} opened=${!shut} focus=${level ? { level, room: room?.id ?? null } : null} route=${round?.path ?? null} past=${past} people=${folk} onRoom=${(hit) => (hit && hit.room !== room?.id ? setQuery({ room: hit.room, floor: null }, !room) : setQuery({ room: null }))} />
      <div class="house__tools"><${Button} icon="plus" label="Closer" onClick=${() => control.current?.zoomBy(1.25)} /><${Button} icon="minus" label="Further" onClick=${() => control.current?.zoomBy(0.8)} /><${Button} icon="layers" label=${shut ? 'Open the house up' : 'Close the house'} pressed=${shut ? 'false' : 'true'} onClick=${() => setShut(!shut)} /></div></div>
    <div class="house__bar">${h && html`<${Segmented} label="Floor" value=${level ?? 'all'} onChange=${(id) => setQuery({ floor: id === 'all' ? null : id, room: null })} options=${[{ id: 'all', label: 'All' }, ...h.building.levels.map((l) => ({ id: l.id, label: l.name.replace(' floor', '') }))]} />`}
      ${caught.value >= 1 && html`<div class="replay"><${Button} kind="quiet" icon=${playing ? 'pause' : 'play'} label=${playing ? 'Pause' : 'Play the last day'} onClick=${() => { if (!playing && ago === 0) setAgo(1440); play(!playing); }} /><${Range} value=${1440 - ago} min=${0} max=${1440} step=${10} label="Look back over the last day" onChange=${(v) => { play(false); setAgo(1440 - v); }} /><span class="replay__at">${ago ? say.clock(h.sim.time() - ago * MIN) : 'Now'}</span></div>`}</div>
    ${round && html`<${Section} title="A 40-minute round" side=${html`<a href="#/chores">Jobs</a>`}><${Schedule}>${round.jobs.map((j, i) => html`<${Row} key=${j.chore.id + i} lead=${html`<span class="num">${i + 1}</span>`} title=${j.chore.title} sub=${j.room?.name} />`)}<//><//>`}
    ${listed && layer !== 'clean' && html`<${Section} title=${room ? 'In this room' : LAYERS.find((l) => l.id === layer).label}><${Schedule}>${[...devices].sort((a, b) => (a.status === 'in_use' ? 0 : 1) - (b.status === 'in_use' ? 0 : 1)).map((d) => html`<${DeviceRow} key=${d.id} d=${d} where=${!room} />`)}<//><//>`}
    ${room && layer === 'all' && html`<${RoomToo} key=${room.id} h=${h} room=${room} />`}
    <${Section} title="Systems"><${ModuleList} modules=${MODULES.filter((m) => m.place === 'house')} /><//>
    ${!listed && h && html`<${Section} title="Rooms"><${Schedule}>${h.building.rooms.map((r) => { const c = caught.value >= 1 ? h.house.roomClimate(r.id) : null; const on = h.house.devices.filter((d) => d.room === r.id && d.status === 'in_use' && KINDS[d.kind].layer === 'light' && d.kind !== 'blind' && isActive(d, stateOf(d.id))).length; return html`<${Row} key=${r.id} icon="door" title=${r.name} sub=${on ? `${on} ${on === 1 ? 'light' : 'lights'} on` : null} onOpen=${() => { setQuery({ room: r.id, floor: null }, true); scrollTo({ top: 0 }); }} end=${c && (known(c.temp) ? html`<span class="row__fig">${c.temp.toFixed(1)}\u00b0</span>` : html`<span class="t-2">${NOT_KNOWN}</span>`)} />`; })}<//><//>`}
  <//>`;
}
