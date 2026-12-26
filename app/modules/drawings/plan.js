// plan.js - the floor plan, to scale. It fills the width it has, comes
// closer under two fingers or two buttons, and every pin answers to the
// list beside it.
import { html, useEffect, useMemo, useRef, useState } from '../../vendor/ui.js';
import { Section, Schedule, Row, Button, Segmented } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { levelSvg } from '../../engine/floorplan-svg.js';
import { Fold, plural } from '../../home/plans/which-house.js';
import { RoomTies } from '../../home/plans/room-ties.js';
import { apart } from '../../scene/apart.js';
import { Where } from './where.js';
import { changes, floorArea, sheet } from './read.js';

const MOST = 5;
/** A drawing that can be brought closer. The text keeps up: small names
 *  wait until there is room for them. */
function Paper({ svg, picked, onPick, children }) {
  const box = useRef(null); const z = useRef(1); const [near, setNear] = useState(1); const vb = /viewBox="([^"]+)"/.exec(svg)?.[1].split(' ').map(Number) ?? [0, 0, 1, 1];
  // A pin is never too small to read, and two in one spot are eased apart.
  const scale = () => {
    const e = box.current; if (!e) return; const px = Math.min(e.clientWidth / vb[2], e.clientHeight / vb[3]) * z.current; e.style.setProperty('--px', px); if (!px) return;
    const pins = [...e.querySelectorAll('.fp-pin')].map((p) => { const [x, y, r] = ['cx', 'cy', 'r'].map((k) => Number(p.firstElementChild.getAttribute(k)) * px); return { p, x, y, r: Math.max(r, 8.5), k: Math.max(1, 8.5 / r) }; });
    apart(pins).forEach(([dx, dy], i) => { const { p, k } = pins[i]; p.style.setProperty('--k', k); p.style.setProperty('--dx', `${dx / px}px`); p.style.setProperty('--dy', `${dy / px}px`); });
  };
  const zoom = (k, x, y) => { const e = box.current; const was = z.current; const now = Math.min(MOST, Math.max(1, k)); if (now === was) return; const mx = x ?? e.clientWidth / 2; const my = y ?? e.clientHeight / 2; const fx = (e.scrollLeft + mx) / was; const fy = (e.scrollTop + my) / was; z.current = now; e.style.setProperty('--z', now); scale(); e.scrollLeft = fx * now - mx; e.scrollTop = fy * now - my; setNear(now); };
  useEffect(() => {
    const e = box.current; const eye = new ResizeObserver(scale); eye.observe(e); let d0 = 0; let z0 = 1; const span = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); const start = (x) => { if (x.touches.length === 2) { d0 = span(x.touches); z0 = z.current; } }; const move = (x) => { if (x.touches.length !== 2 || !d0) return; x.preventDefault(); const b = e.getBoundingClientRect(); zoom((z0 * span(x.touches)) / d0, (x.touches[0].clientX + x.touches[1].clientX) / 2 - b.left, (x.touches[0].clientY + x.touches[1].clientY) / 2 - b.top); }; const wheel = (x) => { if (!x.ctrlKey && !x.metaKey) return; x.preventDefault(); const b = e.getBoundingClientRect(); zoom(z.current * Math.exp(-x.deltaY * 0.004), x.clientX - b.left, x.clientY - b.top); };
    e.addEventListener('touchstart', start, { passive: true }); e.addEventListener('touchmove', move, { passive: false }); e.addEventListener('wheel', wheel, { passive: false }); return () => { eye.disconnect(); e.removeEventListener('touchstart', start); e.removeEventListener('touchmove', move); e.removeEventListener('wheel', wheel); };
  }, [vb.join()]);
  useEffect(() => { for (const p of box.current.querySelectorAll('.fp-pin')) p.toggleAttribute('data-on', p.dataset.assetId === picked); }, [svg, picked]); useEffect(scale, [svg]);
  // A pin is small on a phone, so a tap takes the nearest one in reach.
  const tap = (e) => { let best = null; let near_ = 22; for (const p of box.current.querySelectorAll('.fp-pin')) { const b = p.firstElementChild.getBoundingClientRect(); const far = Math.hypot(b.x + b.width / 2 - e.clientX, b.y + b.height / 2 - e.clientY); if (far < near_) { near_ = far; best = p.dataset.assetId; } } onPick(best); };
  const key = (e) => { const p = e.target.closest?.('.fp-pin'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onPick(p.dataset.assetId); } };
  return html`<div class="drawings-paper"><div class="drawings-paper__sheet" ref=${box} data-scrolls style=${{ '--ratio': vb[2] / vb[3] }} onClick=${tap} onKeyDown=${key} dangerouslySetInnerHTML=${{ __html: svg }}></div><div class="drawings-paper__foot"><p class="t-s t-2">${children}</p><${Button} small icon="minus" label="Further away" disabled=${near <= 1} onClick=${() => zoom(z.current / 1.6)} /><${Button} small icon="plus" label="Closer" disabled=${near >= MOST} onClick=${() => zoom(z.current * 1.6)} /></div></div>`;
}

export function Plan({ d, m, building, q, where, roomsOn, names, layers, tools, live }) {
  const floors = building.levels; const at = floors.some((l) => l.id === q.floor) ? q.floor : floors[0].id; const [picked, setPicked] = useState(q.pick ?? null); useEffect(() => { if (q.pick) setPicked(q.pick); }, [q.pick]); const list = where.on(at); const rooms = roomsOn(at); const compare = q.compare === '1' && m.parts.then; const pick = (id) => setPicked(id === picked ? null : id);
  const svg = useMemo(() => sheet(levelSvg(building, at, layers.markers ? list.map((p) => p.raw) : [], { roomNames: names, title: `${floors.find((l) => l.id === at).name}, ${m.stage.name}`, ghost: compare ? { ...m.parts.then, defaults: building.defaults } : null, ...Object.fromEntries(['rooms', 'sizes', 'grid', 'furniture', 'labels', 'swings', 'dimensions', 'clearance', 'plot'].map((k) => [k, !!layers[k]])) })), [building.id, building.name, at, layers, compare, list.length]);
  const diff = compare ? changes(m.parts.then, m.parts.now) : []; const made = m.parts.now.walls.some((w) => w.level === at && w.provenance === 'new'); const loose = layers.markers && list.some((p) => !p.sure); const key = [made ? 'Red walls are new.' : null, compare ? 'Dashed lines are walls as they were.' : null, loose ? 'A hollow pin is in the right room, not the exact place.' : null].filter(Boolean).join(' ');
  return html`<div class="drawings-how"><${Segmented} label="Floor" value=${at} options=${floors.map((l) => ({ id: l.id, label: l.name }))} onChange=${(v) => { setPicked(null); setQuery({ floor: v === floors[0].id ? null : v, pick: null }); }} /><span class="drawings-how__end">${tools('plan')}</span></div>
    <div class="drawings-plan"><div class="drawings-plan__left"><${Paper} svg=${svg} picked=${picked} onPick=${pick}>${key}<//>
      ${m.parts.then && html`<div class="drawings-print"><${Button} small pressed=${compare ? 'true' : 'false'} onClick=${() => setQuery({ compare: compare ? null : '1' })}>${`Compare with ${m.from.name.split(' - ')[0].toLowerCase()}`}<//></div>`}</div>
      <div class="drawings-plan__right">
        ${diff.length > 0 && html`<${Section} title="What changes"><dl class="drawings-facts">${diff.map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}</dl><//>`}
        <${Section} title="Rooms" side=${`${floorArea(building, at).toFixed(1)} m\u00b2`}><div class="sched" role="list">${rooms.map((r) => html`<${Fold} key=${r.id} title=${r.name} sub=${[r.size ?? 'Not a plain rectangle', r.said ? `${r.said} in your lists` : null, r.jobs ? plural(r.jobs, 'job') : null].filter(Boolean).join(', ')} end=${html`<span class="nowrap">${r.area.toFixed(1)} m\u00b2</span>`}><${RoomTies} d=${d} room=${building.rooms.find((x) => x.id === r.id)} live=${live} house=${m.key} /><//>`)}</div><//>
        ${list.length > 0 && html`<${Section} title="On this floor" side=${plural(list.length, 'thing')}><${Schedule}>${list.map((p) => html`<${Row} key=${p.thing.id} lead=${html`<span class="drawings-n" data-on=${picked === p.thing.id ? 'true' : null} data-loose=${p.sure ? null : 'true'}>${p.n}</span>`} title=${p.thing.name} sub=${[p.room, p.thing.holds?.length ? p.thing.holds.join(', ') : p.thing.label_code ? `label ${p.thing.label_code}` : null].filter(Boolean).join(': ')} onOpen=${() => pick(p.thing.id)} end=${html`<span class="nowrap">${p.fullRef}</span>`} />`)}<//><//>`}
        <div class="sched gap-t" role="list">${where.off.length > 0 && html`<${Fold} title="Not on the drawing" end=${where.off.length}><${Schedule}>${where.off.map((p) => html`<${Row} key=${p.thing.id} title=${p.thing.name} sub=${[p.why, p.thing.holds?.length ? `holds ${p.thing.holds.join(', ').toLowerCase()}` : null].filter(Boolean).join('; ')} />`)}<//><//>`}
          ${building.variant?.changes?.length > 0 && html`<${Fold} title="About this furniture" sub=${m.variant.name}><ul class="drawings-list">${building.variant.changes.map((c) => html`<li key=${c}>${c}</li>`)}</ul><//>`}<${Where} property=${d.property} /></div>
        <div class="flow drawings-print"><${Button} small onClick=${() => print()}>Print this floor<//></div></div></div>`;
}
