// drawing.js - the drawn house, joined to the running one.
import { html, useEffect, useRef, useState, effect, signal } from '../../vendor/ui.js';
import { Button } from '../../ui/kit.js';
import { iconPath, KIND_ICON } from '../../ui/icons.js';
import { home, stateOf, caught } from '../../home/runtime.js';
import { hold } from '../../home/control.js';
import { theme } from '../../shell/theme.js';
import { rows } from '../../data/store.js';
import * as prefs from '../../data/prefs.js';
import { hiddenThings, hiddenParts } from './shown.js';
import { thingsOn, roomsOn, runsOn, wifiField } from './layers.js';

const KEY = 'hh-turn'; const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** Whether the house turns by itself. Remembered on this device, and off
 *  to begin with for anybody who has asked for less movement. */
export const turning = signal((prefs.get(KEY) ?? (calm.matches ? 'off' : 'on')) === 'on');
export const setTurning = (on) => { turning.value = on; prefs.set(KEY, on ? 'on' : 'off'); };

export function palette() { const s = getComputedStyle(document.documentElement); const v = (n) => s.getPropertyValue(n).trim(); return { dark: theme.value !== 'light', ground: v('--ground'), ink: v('--ink'), ink2: v('--ink-2'), line: v('--line'), lineFaint: v('--line-faint'), lamp: v('--lamp'), alarm: v('--alarm'), light: v('--light'), heat: v('--heat'), air: v('--air'), power: v('--power'), water: v('--water'), network: v('--network'), security: v('--security'), sound: v('--sound'), clean: v('--clean'), works: v('--works') }; }
const ICONS = Object.fromEntries([...new Set([...Object.values(KIND_ICON), 'info'])].map((n) => [n, iconPath(n)]));

/** People stand near the middle of their room, side by side. */
function folk(h) { const at = h.house.people(); return at.filter((p) => p.home && p.room).map((p) => { const n = h.graph.nodes.get(p.room); const same = at.filter((q) => q.room === p.room); const i = same.indexOf(p); return n && { initials: p.initials, x: n.x + (i - (same.length - 1) / 2) * 0.02, y: n.y + 0.35, h: h.building.levels.find((l) => l.id === n.level).elevation + 1.15, level: n.level }; }).filter(Boolean); }
const WHOLE = {}; const NONE = new Set();

/**
 * `view` is what to look at: { outside, level, room, see, above }.
 * `past` is a function id -> state, for looking back at an earlier hour.
 * `own` gives the drawing every gesture; without it a vertical drag still
 * scrolls the page it sits in. `kept` leaves out what has been hidden on
 * the House screen. `onPick` is told what was pressed: a device, a room,
 * or null for the space around.
 */
export function Drawing({ layer = 'all', view = WHOLE, own = false, kept = false, route = null, past = null, people = null, onPick, onHover, control, label = 'Drawing of the house', children }) {
  const box = useRef(null); const words = useRef(null); const s = useRef(null); const [bad, setBad] = useState(false); const [moved, setMoved] = useState(false); const props = useRef({}); props.current = { layer, past, people, onPick, onHover, view, route, room: view.room ?? null, own }; const poke = useRef(signal(0)); const h = home.value;
  const hide = () => s.current?.setHidden(kept ? hiddenThings.value : NONE, kept ? hiddenParts.value : NONE); const spin = () => s.current?.setSpin(turning.value && !props.current.own);
  useEffect(() => {
    if (!h) return undefined; let live = true; let stop = () => {}; const canvas = box.current;
    import('../../scene/scene.js').then(({ createScene }) => {
      if (!live) return; let sc;
      try { sc = createScene(canvas, { building: h.building, icons: ICONS, colours: palette(), words: words.current, own, still: calm.matches, onTap: (hit) => props.current.onPick?.(hit), onHold: hold, onHover: (id) => props.current.onHover?.(id), onMoved: setMoved }); } catch (e) { console.error(e); setBad(true); return; }
      s.current = sc; if (control) control.current = sc; hide(); spin(); sc.look(props.current.view); sc.setRoute(props.current.route); painting();
      stop = effect(() => { void poke.current.value; void theme.value; const p = props.current; const C = palette(); const read = p.past ?? stateOf; void caught.value; for (const t of ['chores', 'chore_logs']) void rows(t); sc.setThings(thingsOn(p.layer, h.house, read, C, { room: p.room })); sc.setRooms(roomsOn(p.layer, h.house, h.building, read, C)); sc.setRuns(runsOn(p.layer, h.house, read, C)); sc.setPeople(p.people ?? (caught.value >= 1 ? folk(h) : [])); });
    }).catch((e) => { console.error(e); setBad(true); });
    return () => { live = false; stop(); s.current?.dispose(); s.current = null; if (control) control.current = null; };
  }, [h?.building]);
  const painting = () => { if (h && s.current) s.current.setField(props.current.layer === 'network' ? wifiField(h.house, h.building, palette()) : null); };
  useEffect(() => { poke.current.value += 1; painting(); }, [layer, past, people, theme.value, view.room]);
  useEffect(() => { s.current?.setColours(palette()); }, [theme.value]);
  useEffect(() => { s.current?.look(view); }, [view.outside, view.level, view.room, view.see, view.above]);
  useEffect(() => { s.current?.setRoute(route); }, [route]);
  useEffect(hide, [kept, hiddenThings.value, hiddenParts.value]); useEffect(spin, [turning.value]);
  if (bad) return html`<div class="draw draw--none"><p>This screen cannot show the drawing. Everything on it is in the lists below.</p></div>`;
  return html`<div class="draw"><canvas ref=${box} class="draw__sheet" tabindex=${own ? 0 : null} role=${own ? 'application' : null} aria-hidden=${own ? null : 'true'} aria-label=${own ? `${label}. Arrow keys turn it, with Shift they slide it, plus and minus go closer and further, 0 shows all of it.` : null}></canvas><div class="draw__names" ref=${words} aria-hidden="true"></div>
    ${!own && html`<div class="draw__turn"><${Button} kind="quiet" icon=${turning.value ? 'pause' : 'rotate'} label=${turning.value ? 'Stop turning' : 'Turn slowly'} onClick=${() => setTurning(!turning.value)} />${moved && html`<${Button} kind="quiet" icon="fit" label="Show all of it" onClick=${() => s.current?.rest()} />`}</div>`}${typeof children === 'function' ? children({ moved, scene: s }) : children}</div>`;
}
