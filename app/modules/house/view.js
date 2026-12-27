// House: the drawing, everything in it listed beside it, and the systems.
//
// Where the reader is stands in the address: ?room, ?floor, ?layer, ?see
// (one thing), ?by (how the list is sorted) and ?above.
import { html, useMemo, useRef, useState, useEffect } from '../../vendor/ui.js';
import { Page, Blank, Button, Segmented, Range, styles } from '../../ui/kit.js';
import { Drawing } from './drawing.js';
import { LAYERS } from './layers.js';
import { List, PARTS } from './list.js';
import { MODULES } from '../../shell/registry.js';
import { ModuleList } from '../../shell/module-list.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { home, stateOf, caught, minute, unlinked } from '../../home/runtime.js';
import { hold, open } from '../../home/control.js';
import { flicks } from '../../home/ready.js';
import { primaryAction } from '../../kernel/capabilities.js';
import { roundFor } from '../../shell/lines.js';
import { MIN } from '../../kernel/time.js';

await styles(import.meta.url);

/** The house as it was, put back together from what happened since. */
function stateAgo(h, t) { const was = new Map(); for (const e of [...h.house.events].reverse()) { if (e.at <= t) break; if (e.type === 'change') was.set(e.device, !e.active); else if (e.type === 'first') was.set(e.device, null); } return (id) => { const s = h.house.state(id); if (!was.has(id) || !s) return s; const on = was.get(id); if (on === null) return { heard: null }; const d = h.house.device(id); return { ...s, on, heating: on, playing: on, open: d.kind === 'stopcock' ? !on : on, locked: !on, motion: on, phase: on ? 'running' : 'idle', lpm: on ? 5 : 0, position: d.kind === 'blind' ? (on ? 0 : 100) : s.position, watts: on ? d.watts : 0 }; }; }
const folkAgo = (h, t) => h.sim.folk?.all(t).filter((p) => p.home && p.room).map((p, i) => { const n = h.graph.nodes.get(p.room); return { initials: p.initials, x: n.x + i * 0.5, y: n.y, h: h.building.levels.find((l) => l.id === n.level).elevation + 1.15, level: n.level }; }) ?? null;

export default function House({ route }) {
  const h = home.value; const q = route.query; const control = useRef(null); void minute.value;
  const layer = LAYERS.some((l) => l.id === q.layer) ? q.layer : 'all'; const part = PARTS.some((p) => p.id === q.see) ? q.see : null; const thing = part ? null : (h?.house.device(q.see) ?? h?.building.furniture.find((f) => `f:${f.id}` === q.see) ?? h?.building.features.find((f) => `f:${f.id}` === q.see) ?? null); const see = part ?? (thing ? q.see : null); const device = h?.house.device(q.see) ?? null;
  const by = ['rooms', 'systems', 'parts'].includes(q.by) ? q.by : layer !== 'all' ? 'systems' : part ? 'parts' : 'rooms'; const outside = q.floor === 'outside' || q.room === 'outside';
  const room = h?.building.rooms.find((r) => r.id === (q.room ?? (by === 'rooms' ? thing?.room : null))) ?? null; const level = room?.level ?? h?.building.levels.find((l) => l.id === q.floor)?.id ?? null; const above = q.above === '1';
  const view = useMemo(() => ({ outside, level, room: room?.id ?? null, see, above }), [outside, level, room?.id, see, above]);

  const [back, look] = useState(false); const [ago, setAgo] = useState(0); const [playing, play] = useState(false); const now = () => { look(false); play(false); setAgo(0); };
  useEffect(() => { if (!playing) return undefined; const t = setInterval(() => setAgo((a) => { if (a <= 10) { play(false); return 0; } return a - 10; }), 160); return () => clearInterval(t); }, [playing]);
  const past = useMemo(() => (ago && h ? stateAgo(h, h.sim.time() - ago * MIN) : null), [ago, h]); const folk = useMemo(() => (ago && h ? folkAgo(h, h.sim.time() - ago * MIN) : null), [ago, h]); const round = useMemo(() => (layer === 'clean' ? roundFor(40) : null), [layer, h]);

  // Going in is a step that Back comes out of; moving about once inside
  // is not.
  const whole = !room && !see; const toRoom = (id) => setQuery({ room: id, floor: null, see: null }, whole && !!id);
  const toThing = (t) => { if (t.id === see) { setQuery({ see: null }); return; } setQuery({ see: t.id, ...(by === 'rooms' ? { room: t.room ?? 'outside' } : { room: null }), floor: null }, whole); };
  const picked = (hit) => {
    if (hit?.device) toThing({ id: hit.device, room: hit.room }); else if (hit?.room && hit.room !== room?.id) setQuery({ room: hit.room, floor: null, see: null }, whole); else if (see) setQuery({ see: null, ...(q.room === 'outside' ? {} : { room: room?.id ?? null }) }); else if (!hit && room) setQuery({ room: null }); else if (!hit && level) setQuery({ floor: null });
  };
  const at = outside || device?.room === null ? 'outside' : level ?? 'floors'; const act = device && !unlinked.value && flicks(device) ? primaryAction(device, stateOf(device.id)) : null;
  // How each part of the house is, and the way to it: first on a phone, and
  // beside every screen already on anything wider.
  const more = whole && layer === 'all' && html`<nav class="house-more" aria-label="Running the house"><${ModuleList} modules=${MODULES.filter((m) => m.place === 'house')} /></nav>`;
  return html`<${Page} title=${room ? room.name : q.room === 'outside' || (device && !device.room) ? 'Outside' : 'House'} acts=${(!whole || level || outside) && html`<${Button} icon="left" label="Whole house" onClick=${() => setQuery({ room: null, floor: null, see: null })} />`}>
    <div class="house"><div class="house-stage"><${Drawing} own kept layer=${layer} view=${view} control=${control} route=${round?.path ?? null} past=${past} people=${folk} onPick=${picked}>${({ moved }) => html`
      <div class="house-tools house-tools--top"><${Button} icon="above" label="From above" pressed=${above ? 'true' : 'false'} onClick=${() => setQuery({ above: above ? null : 1 })} /><${Button} icon="rotate" label="Turn it" onClick=${() => control.current?.turnBy(Math.PI / 4)} />${caught.value >= 1 && h.house.events.length > 0 && html`<${Button} icon="clock" label="Look back over the last day" pressed=${back ? 'true' : 'false'} onClick=${() => (back ? now() : look(true))} />`}</div>
      <div class="house-tools"><${Button} icon="fit" label="Show all of it" disabled=${!moved} onClick=${() => control.current?.rest()} /><${Button} icon="plus" label="Closer" onClick=${() => control.current?.zoomBy(1.5)} /><${Button} icon="minus" label="Further" onClick=${() => control.current?.zoomBy(1 / 1.5)} /></div>
      <div class="house-bar">${back ? html`<div class="house-replay"><${Button} icon=${playing ? 'pause' : 'play'} label=${playing ? 'Pause' : 'Play the last day'} onClick=${() => { if (!playing && ago === 0) setAgo(1440); play(!playing); }} /><${Range} value=${1440 - ago} min=${0} max=${1440} step=${10} label="Look back over the last day" onChange=${(v) => { play(false); setAgo(1440 - v); }} /><span class="house-replay__at">${ago ? say.clock(h.sim.time() - ago * MIN) : 'Now'}</span></div>`
        : see ? html`${act && html`<${Button} onClick=${() => hold(device.id)}>${act.label}<//>`}${device && html`<${Button} onClick=${() => open(device.id)}>Details<//>`}<${Button} icon="close" label=${room ? 'Whole room' : 'Whole house'} onClick=${() => setQuery({ see: null, room: q.room === 'outside' ? 'outside' : room?.id ?? null })} />`
          : h && html`<${Segmented} label="What to look at" value=${at} onChange=${(id) => setQuery({ floor: id === 'floors' ? null : id, room: null, see: null })} options=${[{ id: 'floors', label: 'All' }, ...h.building.levels.map((l) => ({ id: l.id, label: l.name.replace(' floor', '') })), { id: 'outside', label: 'Outside' }]} />`}</div>`}<//></div>
      <div class="house-side">${unlinked.value ? whole && html`<${Blank} title="Nothing here is linked yet" ask="Set up the house's own computer, and link what is fitted.">The rooms are drawn. Once the house has its own computer, every light, radiator, door and sensor shows here as it is.<//>` : more}<${List} by=${by} room=${q.room === 'outside' || (by === 'rooms' && device && !device.room) ? 'outside' : room?.id ?? null} layer=${layer} see=${see} round=${round} onBy=${(v) => setQuery({ by: v === 'rooms' ? null : v, layer: null, see: null, ...(v === 'rooms' ? {} : { room: null }) })} onRoom=${toRoom} onLayer=${(id) => setQuery({ layer: id, by: 'systems', see: null })} onSee=${toThing} onHover=${(id) => control.current?.setHover(id)} />${unlinked.value && more}</div></div>
  <//>`;
}
