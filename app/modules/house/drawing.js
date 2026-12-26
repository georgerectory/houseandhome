// drawing.js - the drawn house, joined to the running one.
import { html, useEffect, useRef, useState, effect, signal } from '../../vendor/ui.js';
import { Button } from '../../ui/kit.js';
import { iconPath, KIND_ICON } from '../../ui/icons.js';
import { home, stateOf, caught } from '../../home/runtime.js';
import { open, hold } from '../../home/control.js';
import { theme } from '../../shell/theme.js';
import { rows } from '../../data/store.js';
import { thingsOn, roomsOn, runsOn, wifiField } from './layers.js';

const KEY = 'hh-turn'; const kept = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
/** Whether the house turns by itself. Remembered on this device. */
export const turning = signal(kept());
export const setTurning = (on) => { turning.value = on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* this visit only */ } };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function palette() { const s = getComputedStyle(document.documentElement); const v = (n) => s.getPropertyValue(n).trim(); return { dark: theme.value !== 'light', ground: v('--ground'), ink: v('--ink'), ink2: v('--ink-2'), line: v('--line'), lineFaint: v('--line-faint'), lamp: v('--lamp'), alarm: v('--alarm'), light: v('--light'), heat: v('--heat'), air: v('--air'), power: v('--power'), water: v('--water'), network: v('--network'), security: v('--security'), sound: v('--sound'), clean: v('--clean'), works: v('--works') }; }
const ICONS = Object.fromEntries([...new Set([...Object.values(KIND_ICON), 'info'])].map((n) => [n, iconPath(n)]));

/** People stand near the middle of their room, side by side. */
function folk(h) { const at = h.house.people(); return at.filter((p) => p.home && p.room).map((p) => { const n = h.graph.nodes.get(p.room); const same = at.filter((q) => q.room === p.room); const i = same.indexOf(p); return n && { initials: p.initials, x: n.x + (i - (same.length - 1) / 2) * 0.02, y: n.y + 0.35, h: h.building.levels.find((l) => l.id === n.level).elevation + 1.15, level: n.level }; }).filter(Boolean); }

/**
 * `past` is a function id -> state, for looking back at an earlier hour.
 * `own` gives the drawing every gesture; without it a vertical drag still
 * scrolls the page it sits in.
 */
export function Drawing({ layer = 'all', focus = null, opened = true, own = false, route = null, past = null, people = null, tidy = false, onRoom, control }) {
  const box = useRef(null); const s = useRef(null); const [bad, setBad] = useState(false); const props = useRef({}); props.current = { layer, past, people, tidy, onRoom, focus, opened, route, room: focus?.room ?? null }; const poke = useRef(signal(0)); const h = home.value;
  useEffect(() => {
    if (!h) return undefined; let live = true; let stop = () => {}; const canvas = box.current;
    import('../../scene/scene.js').then(({ createScene }) => {
      if (!live) return; let sc;
      try { sc = createScene(canvas, { building: h.building, icons: ICONS, colours: palette(), own, still: false, onTap: (hit) => { if (hit?.device) open(hit.device); else props.current.onRoom?.(hit); }, onHold: hold }); } catch (e) { console.error(e); setBad(true); return; }
      s.current = sc; if (control) control.current = sc; sc.setSpin(turning.value); sc.setOpen(props.current.opened); sc.focus(props.current.focus); sc.setRoute(props.current.route); painting();
      stop = effect(() => { void poke.current.value; void theme.value; const p = props.current; const C = palette(); const read = p.past ?? stateOf; void caught.value; for (const t of ['chores', 'chore_logs']) void rows(t); sc.setThings(thingsOn(p.layer, h.house, read, C, { tidy: p.tidy, room: p.room })); sc.setRooms(roomsOn(p.layer, h.house, h.building, read, C)); sc.setRuns(runsOn(p.layer, h.house, read, C)); sc.setPeople(p.people ?? (caught.value >= 1 ? folk(h) : [])); });
    }).catch((e) => { console.error(e); setBad(true); });
    return () => { live = false; stop(); s.current?.dispose(); s.current = null; };
  }, [h?.building]);
  const painting = () => { if (h && s.current) s.current.setField(props.current.layer === 'network' ? wifiField(h.house, h.building, palette()) : null); };
  useEffect(() => { poke.current.value += 1; painting(); }, [layer, past, people, tidy, theme.value, focus?.room]);
  useEffect(() => { s.current?.setColours(palette()); }, [theme.value]);
  useEffect(() => { s.current?.focus(focus); }, [focus?.level, focus?.room]);
  useEffect(() => { s.current?.setOpen(opened); }, [opened]);
  useEffect(() => { s.current?.setRoute(route); }, [route]);
  useEffect(() => { s.current?.setSpin(turning.value); }, [turning.value]);
  void calm;
  if (bad) return html`<div class="draw draw--none"><p>This screen cannot show the drawing. Everything on it is in the lists below.</p></div>`;
  return html`<div class="draw"><canvas ref=${box} class="draw__sheet" aria-hidden="true"></canvas><div class="draw__turn"><${Button} kind="quiet" icon=${turning.value ? 'pause' : 'rotate'} label=${turning.value ? 'Stop turning' : 'Turn slowly'} onClick=${() => setTurning(!turning.value)} /></div></div>`;
}
