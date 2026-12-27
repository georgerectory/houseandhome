// list.js - the list beside the drawing: everything there is, whether it
// is shown, and its switch.
//
// Two controls, never confused: the eye is the drawing (show it or leave
// it out), the switch is the real thing (on or off). Pressing a name
// brings the drawing to it.
import { html, useEffect, useMemo, useRef, useState } from '../../vendor/ui.js';
import { Button, Icon, Row, Schedule, Seek, Segmented } from '../../ui/kit.js';
import { home, stateOf, caught, roomName, unlinked } from '../../home/runtime.js';
import { sendAll } from '../../home/control.js';
import { Flick, flicks } from '../../home/ready.js';
import { KINDS, tintOf, describe, isActive, known, NOT_KNOWN } from '../../kernel/capabilities.js';
import { sketch } from '../../scene/shapes.js';
import { MODULES } from '../../shell/registry.js';
import { LAYERS, howIs } from './layers.js';
import { under } from './common.js';
import { byRoom, bySystem, everything, find } from './tree.js';
import { hidden, only, show, showing } from './shown.js';
import { RoomToo } from './room.js';

/** The parts of the house itself. `see` can be pointed at. */
export const PARTS = [
  { id: 'part:roof', name: 'Roof and chimneys', see: true, says: 'Seen from outside' }, { id: 'part:walls', name: 'Walls', see: true }, { id: 'part:doors', name: 'Doors and windows', see: true }, { id: 'part:stairs', name: 'Stairs', see: true },
  { id: 'part:names', name: 'Room names' }, { id: 'part:sizes', name: 'Measurements' }, { id: 'part:people', name: 'Who is where' }, { id: 'part:lines', name: 'Power, water and Wi-Fi moving' },
];
const Thumb = ({ kind, size }) => html`<svg class="house-thumb" viewBox="0 0 24 24" aria-hidden="true"><path d=${sketch(kind, size)} /></svg>`;
const Eye = ({ ids, name }) => { const is = showing(ids, hidden.value); return html`<button type="button" class="house-eye" aria-pressed=${is === 'all' ? 'true' : is === 'some' ? 'mixed' : 'false'} aria-label=${`Show ${name}`} title=${is === 'none' ? 'Show' : 'Hide'} disabled=${!ids.length} onClick=${() => show(ids)}><${Icon} name=${is === 'none' ? 'unseen' : 'eye'} /></button>`; };
const lit = (list) => list.filter((t) => t.d?.status === 'in_use' && KINDS[t.kind].layer === 'light' && t.kind !== 'blind' && isActive(t.d, stateOf(t.id)));

/** Under its room's own heading a thing need not say which room it is in. */
const short = (name, room) => { const s = name.toLowerCase().startsWith(`${room.toLowerCase()} `) ? name.slice(room.length + 1) : name; return s[0].toUpperCase() + s.slice(1); };
/** One thing. */
function Item({ t, see, where, onSee, onHover }) {
  const s = t.d && stateOf(t.id); const off = t.d && (t.d.status !== 'in_use' || unlinked.value); const on = t.d && !off && t.kind !== 'blind' && isActive(t.d, s); const what = !t.d ? t.says : off ? (t.d.status === 'in_use' ? 'Not linked' : 'Not fitted') : describe(t.d, s); const here = see === t.id;
  return html`<div class="house-item" role="listitem" data-id=${t.id} data-off=${off ? '' : null} data-hidden=${hidden.value.has(t.id) ? '' : null} data-here=${here ? '' : null} onPointerEnter=${(e) => e.pointerType === 'mouse' && onHover(t.id)} onPointerLeave=${() => onHover(null)}><${Eye} ids=${[t.id]} name=${t.name} /><button type="button" class=${`house-item__open ${on ? `t-${tintOf(t.kind)}` : ''}`} aria-current=${here ? 'true' : null} onClick=${() => onSee(t)}><${Thumb} kind=${t.kind} size=${t.size} /><span class="house-item__words"><span class="house-item__name">${where || !t.room ? t.name : short(t.name, roomName(t.room))}</span><small>${where ? under(t.name, roomName(t.room ?? 'outside'), what) : what}</small></span></button>${t.d && !off && flicks(t.d) && html`<span class="house-item__end"><${Flick} d=${t.d} /></span>`}</div>`;
}
/** A room or a system: its eye, its name, and what is in it once open. */
function Group({ id, label, icon, tint, things, say, open, onOpen, onHover, children }) {
  return html`<div class="house-group" role="listitem" data-open=${open ? '' : null}><div class="house-item house-item--group"><${Eye} ids=${things.map((t) => t.id)} name=${label} /><button type="button" class="house-item__open" aria-expanded=${open ? 'true' : 'false'} onClick=${() => onOpen(open ? null : id)}>${icon && html`<${Icon} name=${icon} class=${open ? `t-${tint}` : ''} />`}<span class="house-item__words"><span class="house-item__name">${label}</span></span><span class="house-item__say">${say}</span><${Icon} name=${open ? 'up' : 'down'} class="house-item__more" /></button></div>${open && html`<div class="house-group__in" onPointerLeave=${() => onHover(null)}>${children}</div>`}</div>`;
}
const Things = ({ list, label, ...rest }) => html`<div role="list" aria-label=${label}>${list.map((t) => html`<${Item} key=${t.id} t=${t} ...${rest} />`)}</div>`;

export function List({ by, room, layer, see, round, onBy, onRoom, onLayer, onSee, onHover }) {
  const h = home.value; const box = useRef(null); const [words, setWords] = useState(''); const [seeking, seek] = useState(false);
  const all = useMemo(() => (h ? everything(h.building, h.house.devices) : []), [h?.building, h?.house.devices.length, h?.house.devices.map((d) => d.status).join()]); const floors = useMemo(() => (h ? byRoom(h.building, all) : []), [all]); const systems = useMemo(() => bySystem(LAYERS, all), [all]); const pieces = all.filter((t) => !t.d).map((t) => t.id);
  // Chosen in the drawing, a thing is brought into sight here; so is a
  // room, or a system, that has just been opened.
  useEffect(() => { const at = (q) => box.current?.querySelector(q)?.closest('.house-item'); const el = see && at('[aria-current]'); if (el) el.scrollIntoView({ block: 'nearest' }); else at('[aria-expanded="true"]')?.scrollIntoView({ block: 'start' }); }, [see, by, room, layer]);
  if (!h) return null; const ids = [...all.map((t) => t.id), ...PARTS.map((p) => p.id)]; const out = ids.filter((id) => hidden.value.has(id)).length; const rest = { see, onSee, onHover }; const off = (list) => sendAll(list.map((t) => ({ id: t.id, settings: { on: false } })), 'Lights off');
  const climate = (id) => { const c = caught.value >= 1 && !unlinked.value ? h.house.roomClimate(id) : null; return c && (known(c.temp) ? `${c.temp.toFixed(1)}\u00b0` : NOT_KNOWN); }; const count = (things) => { const n = lit(things).length; return n ? html`<span class="t-light">${n} on</span>` : null; };
  const found = find(all, words, (id) => roomName(id ?? 'outside'));
  return html`<div class="house-list" ref=${box}>
    <div class="house-list__head">${seeking ? html`<${Seek} value=${words} onInput=${setWords} label="Find a thing" autofocus /><${Button} kind="quiet" icon="close" label="Stop looking" onClick=${() => { setWords(''); seek(false); }} />` : html`<${Segmented} label="Sorted by" value=${by} onChange=${onBy} options=${[{ id: 'rooms', label: 'Rooms' }, { id: 'systems', label: 'Systems' }, { id: 'parts', label: 'Building' }]} /><${Button} kind="quiet" icon="search" label="Find a thing" onClick=${() => seek(true)} />`}</div>
    ${out > 0 && html`<div class="house-list__out"><span>${out} hidden</span><${Button} small kind="quiet" onClick=${() => show(ids, true)}>Show all<//></div>`}
    ${seeking ? html`${found.length ? html`<${Things} list=${found.slice(0, 40)} label="Found" where ...${rest} />` : words && html`<p class="empty">Nothing here is called that.</p>`}`
      : by === 'parts' ? html`<div role="list" aria-label="The building">${PARTS.map((p) => html`<div class="house-item" role="listitem" key=${p.id} data-hidden=${hidden.value.has(p.id) ? '' : null} data-here=${see === p.id ? '' : null}><${Eye} ids=${[p.id]} name=${p.name} /><button type="button" class="house-item__open" aria-current=${see === p.id ? 'true' : null} onClick=${() => (p.see ? onSee(p) : show([p.id]))}><span class="house-item__words"><span class="house-item__name">${p.name}</span>${p.says && html`<small>${p.says}</small>`}</span></button></div>`)}
          <div class="house-item" role="listitem"><${Eye} ids=${pieces} name="Furniture" /><button type="button" class="house-item__open" onClick=${() => show(pieces)}><span class="house-item__words"><span class="house-item__name">Furniture</span><small>${pieces.length} pieces</small></span></button></div></div>`
        : by === 'systems' ? html`<div role="list" aria-label="Systems">${systems.map((g) => { const on = lit(g.things); return html`<${Group} key=${g.id} ...${g} open=${layer === g.id} onOpen=${onLayer} onHover=${onHover} say=${unlinked.value || g.id === 'clean' ? null : html`<span class=${g.id === 'light' && on.length ? 't-light' : ''}>${howIs(g.id, h.house, stateOf)}</span>`}>
            <div class="house-group__acts"><${Button} small href=${`#/${g.page}`}>${MODULES.find((m) => m.id === g.page).title}<//>${g.id === 'light' && on.length > 0 && html`<${Button} small onClick=${() => off(on)}>All off<//>`}</div>
            ${g.id === 'clean' ? round && html`<p class="house-group__note">A 40-minute round.</p><${Schedule}>${round.jobs.map((j, i) => html`<${Row} key=${j.chore.id + i} lead=${html`<span class="house-num">${i + 1}</span>`} title=${j.chore.title} sub=${j.room?.name} />`)}<//>` : html`<${Things} list=${room ? [...g.things].sort((a, b) => (a.room === room ? 0 : 1) - (b.room === room ? 0 : 1)) : g.things} label=${g.label} where ...${rest} />`}<//>`; })}</div>`
          : floors.map((f) => html`<div class="house-floor" key=${f.id}><h2>${f.label}</h2><div role="list" aria-label=${f.label}>${f.groups.map((g) => { const on = lit(g.things); const open = room === g.id; return html`<${Group} key=${g.id} ...${g} open=${open} onOpen=${onRoom} onHover=${onHover} say=${html`${count(g.things)}${g.id !== 'outside' && html`<span>${climate(g.id)}</span>`}`}>
              <div class="house-group__acts">${g.things.length > 0 && html`<${Button} small onClick=${() => only(g.things.map((t) => t.id), all.map((t) => t.id))}>${g.id === 'outside' ? 'Show only what is outside' : 'Show only this room'}<//>`}${on.length > 0 && html`<${Button} small onClick=${() => off(on)}>Lights off<//>`}</div>
              ${g.things.length ? html`<${Things} list=${g.things} label=${g.label} ...${rest} />` : html`<p class="house-group__note">Nothing is drawn in here yet.</p>`}${g.id !== 'outside' && html`<${RoomToo} h=${h} room=${h.building.rooms.find((r) => r.id === g.id)} />`}<//>`; })}</div></div>`)}</div>`;
}
