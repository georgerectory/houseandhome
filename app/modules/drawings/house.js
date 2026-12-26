// house.js - the house stood up: drawn in ink, or solid. Both are the
// same numbers as the plan. The drawn one is the app's own drawing; the
// solid one is fetched when it is first asked for.
import { html, useEffect, useMemo, useRef, useState } from '../../vendor/ui.js';
import { Button, Note, Segmented } from '../../ui/kit.js';
import { iconPath } from '../../ui/icons.js';
import { theme } from '../../shell/theme.js';
import { setQuery } from '../../shell/router.js';
import * as prefs from '../../data/prefs.js';
import { palette } from '../house/drawing.js';
import { devicesIn, running } from '../../home/plans/room-ties.js';
import { allIn } from '../../home/plans/room.js';
import { plural } from '../../home/plans/which-house.js';
import { viewpointsFor } from '../../engine/viewpoints.js';

const PIC = { heating: 'climate', electrical: 'energy', plumbing: 'water', appliance: 'appliances', network: 'network', networking: 'network', media: 'tv', cooling: 'snow', air: 'air', security: 'security', garden: 'leaf' }; const picOf = (t) => (t.what === 'store' ? 'records' : PIC[t.category] ?? 'info'); const ICONS = Object.fromEntries([...new Set([...Object.values(PIC), 'records', 'info'])].map((n) => [n, iconPath(n)]));

/** The solid model, once its files are here. */
export function Solid(props) {
  const [M, set] = useState(null); const [bad, setBad] = useState(false); const [go, again] = useState(0);
  useEffect(() => { let on = true; setBad(false); import('./viewer/model.js').then((x) => on && set(() => x.default), () => on && setBad(true)); return () => { on = false; }; }, [go]);
  if (bad) return html`<${Note} kind="alarm" title="The model did not load" act=${html`<${Button} onClick=${() => again(go + 1)}>Try again<//>`}>The plan has the same rooms and the same sizes.<//>`;
  return M ? html`<${M} ...${props} />` : html`<div class="wait drawings-model" role="status">Standing the house up</div>`;
}

function Ink({ building, at, places, rooms, onPick, picked }) {
  const box = useRef(null); const words = useRef(null); const s = useRef(null); const [bad, setBad] = useState(false); const [moved, setMoved] = useState(false); const pick = useRef(onPick); pick.current = onPick; const floor = building.levels.some((l) => l.id === at) ? at : null;
  const fill = () => { const sc = s.current; if (!sc) return; const C = palette(); sc.setColours(C); sc.look({ outside: at === 'all', level: floor }); sc.setRooms(Object.fromEntries(rooms.map((r) => [r.id, { text: `${r.area.toFixed(1)} m\u00b2`, ...(picked === r.id ? { colour: C.lamp, a: 0.3 } : {}) }]))); sc.setThings(floor ? places.map((p) => ({ id: p.thing.id, kind: 'pin', name: p.thing.name, x: p.x, y: p.y, h: building.levels.find((l) => l.id === p.level).elevation + 0.9, facing: null, level: p.level, icon: picOf(p.thing), colour: C.lamp, on: picked === p.thing.id, lit: true, mark: true, show: 'full', room: building.rooms.find((r) => r.level === p.level).id })) : []); };
  useEffect(() => { let on = true; import('../../scene/scene.js').then(({ createScene }) => { if (!on) return; try { s.current = createScene(box.current, { building, icons: ICONS, colours: palette(), words: words.current, own: true, still: matchMedia('(prefers-reduced-motion: reduce)').matches, onTap: (hit) => pick.current(hit?.device ?? hit?.room ?? null), onMoved: setMoved }); } catch (e) { console.warn(e); setBad(true); return; } fill(); }, () => on && setBad(true)); return () => { on = false; s.current?.dispose(); s.current = null; }; }, [building.id]);
  useEffect(fill, [at, places, rooms, picked, theme.value]);
  if (bad) return html`<div class="draw draw--none"><p>This screen cannot show the drawing. The plan has the same rooms and the same sizes.</p></div>`;
  return html`<div class="draw"><canvas ref=${box} class="draw__sheet" aria-hidden="true"></canvas><div class="draw__names" ref=${words} aria-hidden="true"></div>${moved && html`<div class="draw__turn"><${Button} kind="quiet" icon="fit" label="Show all of it" onClick=${() => s.current?.rest()} /></div>`}</div>`;
}

const NONE = [];
/** The room under a finger, and the way to what goes with it. */
function Said({ room, building, house }) {
  const on = running(building.rooms.find((r) => r.id === room.id), house); const n = devicesIn(on); const to = [room.jobs > 0 && html`<a href=${allIn(room.list)}>${plural(room.jobs, 'job')}</a>`, n > 0 && html`<a href=${`#/house?room=${encodeURIComponent(on.id)}`}>${plural(n, 'device')}</a>`].filter(Boolean);
  return html`<b>${room.name}</b> ${[room.size, `${room.high.toFixed(2)} m high`].filter(Boolean).join(', ')}${to.length > 0 && html`. ${to.map((a, i) => html`${i > 0 && ' and '}${a}`)} here`}`;
}

export function Standing({ m, building, d, q, where, roomsOn, layers, tools }) {
  const as = ['ink', 'solid'].includes(q.as) ? q.as : prefs.getOneOf('hh-drawings-as', ['ink', 'solid'], 'ink'); const floors = building.levels; const at = floors.some((l) => l.id === q.at) || (q.at === 'open' && as === 'ink') ? q.at : 'all'; const floor = floors.some((l) => l.id === at) ? at : null; const [picked, setPicked] = useState(null); const views = viewpointsFor(building); const from = views.some((v) => v.id === q.from) ? q.from : 'front';
  const rooms = floors.flatMap((l) => roomsOn(l.id)); const mine = useMemo(() => (floor ? where.on(floor) : NONE), [where, floor]); const room = rooms.find((r) => r.id === picked); const thing = mine.find((p) => p.thing.id === picked);
  const how = html`<div class="drawings-how drawings-under"><${Segmented} label="How it is shown" value=${as} options=${[{ id: 'ink', label: 'Drawn' }, { id: 'solid', label: 'Solid' }]} onChange=${(v) => { prefs.set('hh-drawings-as', v); setQuery({ as: v, at: q.at === 'open' ? null : q.at }); }} />${as === 'solid' && tools(floor ? 'floor' : 'solid')}</div>`;
  return html`<div class="drawings-how"><div class="scroll-x"><${Segmented} label="Which part" value=${at} options=${[{ id: 'all', label: 'Outside' }, ...(as === 'ink' ? [{ id: 'open', label: 'Opened' }] : []), ...floors.map((l) => ({ id: l.id, label: l.name.replace(/ floor$/i, '') }))]} onChange=${(v) => { setPicked(null); setQuery({ at: v === 'all' ? null : v }); }} /></div></div>
    ${as === 'ink' ? html`<div class="drawings-ink"><${Ink} building=${building} at=${at} places=${mine} rooms=${rooms} picked=${picked} onPick=${(id) => setPicked(id === picked ? null : id)} /></div>
      <p class="drawings-said" aria-live="polite">${room ? html`<${Said} room=${room} building=${building} house=${m.key} />` : thing ? html`<b>${thing.thing.name}</b> <a href=${`#/drawings?floor=${encodeURIComponent(thing.level)}&pick=${encodeURIComponent(thing.thing.id)}`}>${thing.fullRef}</a>${thing.sure ? '' : ', in this room, exact place not recorded'}` : html`<span class="t-2">${at === 'all' ? 'Drag to turn it, pinch to come closer' : 'Tap a room for its size'}</span>`}</p>${how}`
      : html`<${Solid} building=${building} floor=${floor} from=${from} layers=${layers} tags=${layers.markers ? mine : NONE} /><div class="scroll-x drawings-from"><${Segmented} label="Stand at" value=${from} options=${views.map((v) => ({ id: v.id, label: { NE: 'North-east', NW: 'North-west', SE: 'South-east', SW: 'South-west' }[v.name] ?? v.name }))} onChange=${(v) => setQuery({ from: v === 'front' ? null : v })} /></div>${how}`}`;
}
