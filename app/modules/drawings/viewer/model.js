// viewer/model.js - the solid house on the page: turned round from
// outside, or walked through. Fetched only when somebody asks for it,
// because the drawing engine is larger than everything else put together.
import { html, useEffect, useRef, useState } from '../../../vendor/ui.js';
import { Button } from '../../../ui/kit.js';
import { theme } from '../../../shell/theme.js';
import { Planner } from './viewer.js';
import { Tags } from './tags.js';

const Compass = ({ host }) => html`<div class="drawings-compass" ref=${host}><svg viewBox="-12 -12 24 24" aria-hidden="true"><circle r="10.5" /><g><path class="drawings-compass__n" d="M0 -8 3.2 1.6 0 0 -3.2 1.6Z" /><path d="M0 8 3.2 -1.6 0 0 -3.2 -1.6Z" /></g></svg><span></span></div>`;
const SHOW = { roof: 'showRoof', furniture: 'showFurniture', ceilings: 'showCeilings', plot: 'showPlot' };

export default function Model({ building, walking, floor, from, layers, tags = [] }) {
  const canvas = useRef(null); const p = useRef(null); const compass = useRef(null); const stick = useRef(null); const names = useRef(null); const [bad, setBad] = useState(false); const [full, setFull] = useState(false); const [places, setPlaces] = useState([]); const [moved, setMoved] = useState(false);
  const facing = ({ yaw, name }) => { const c = compass.current; if (!c) return; c.querySelector('g').setAttribute('transform', `rotate(${(-yaw * 180) / Math.PI})`); const w = c.querySelector('span'); const t = `Facing ${name}`; if (w.textContent !== t) w.textContent = t; };
  const thumb = ({ active, x, y, dx = 0, dy = 0 }) => { const e = stick.current; if (!e) return; e.toggleAttribute('data-on', !!active); if (active) setMoved(true); if (x !== undefined) { e.style.setProperty('--x', `${x}px`); e.style.setProperty('--y', `${y}px`); } e.style.setProperty('--dx', `${dx}px`); e.style.setProperty('--dy', `${dy}px`); };
  const dress = (v) => { for (const [k, fn] of Object.entries(SHOW)) v[fn](!!layers[k]); v.showLevel(floor); };
  const build = (v, back) => { v.setModel(building, back, { glazing: layers.glazing, doorLeaves: layers.doorLeaves }); dress(v); };
  useEffect(() => {
    let v; try { v = new Planner(canvas.current); } catch (e) { console.warn(e); setBad(true); return undefined; } p.current = v; v.onHeading = facing; v.onStick = thumb; v.onFrame = (x) => names.current?.(x); build(v); v.setMode(walking ? 'walk' : 'orbit'); if (walking) setPlaces(v.walkDestinations()); else v.viewpoint(from); v.start();
    return () => { p.current = null; v.dispose(); };
  }, [walking]);
  const first = useRef(true); useEffect(() => { if (first.current) { first.current = false; return; } const v = p.current; if (!v) return; v.repaint(); build(v, v.cameraState()); if (walking) setPlaces(v.walkDestinations()); }, [building.id, theme.value, layers.glazing, layers.doorLeaves]);
  useEffect(() => { const v = p.current; if (v) dress(v); }, [layers.roof, layers.furniture, layers.ceilings, layers.plot]);
  useEffect(() => { const v = p.current; if (!v || walking) return; dress(v); v.viewpoint(from); }, [floor, from]);
  useEffect(() => { if (!full) return undefined; const key = (e) => { if (e.key === 'Escape' && !document.pointerLockElement) setFull(false); }; addEventListener('keydown', key); document.documentElement.style.overflow = 'hidden'; return () => { removeEventListener('keydown', key); document.documentElement.style.overflow = ''; }; }, [full]);
  if (bad) return html`<div class="draw draw--none"><p>This screen cannot show the solid model. The plan has the same rooms and the same sizes.</p></div>`;
  const groups = [...new Set(places.map((x) => x.group))]; const touch = matchMedia('(pointer: coarse)').matches;
  return html`<div class="drawings-model" data-full=${full ? 'true' : null} data-walking=${walking ? 'true' : null}><canvas ref=${canvas} tabindex="0" aria-label=${walking ? `Walking through ${building.name}` : `${building.name}, a model to turn round`} onKeyDown=${() => setMoved(true)}></canvas><${Compass} host=${compass} />${!walking && tags.length > 0 && html`<${Tags} list=${tags} levels=${building.levels} seat=${names} />`}
    ${walking && html`<div class="drawings-stick" ref=${stick} aria-hidden="true"><i></i></div>${!moved && html`<p class="drawings-hint">${touch ? 'Left thumb walks, right thumb looks' : 'Click to look round, W A S D to walk, Shift to hurry, Escape to stop'}</p>`}`}
    <div class="drawings-model__foot">${walking ? html`<label class="drawings-goto"><span class="sr">Go to</span><select value="" onChange=${(e) => { p.current?.goTo(e.target.value); e.target.value = ''; canvas.current.focus({ preventScroll: true }); }}><option value="">Go to</option>${groups.map((g) => html`<optgroup key=${g} label=${g}>${places.filter((x) => x.group === g).map((x) => html`<option key=${x.id} value=${x.id}>${x.name}</option>`)}</optgroup>`)}</select></label>` : html`<span></span>`}<${Button} small onClick=${() => setFull(!full)}>${full ? 'Smaller' : 'Fill the screen'}<//></div></div>`;
}
