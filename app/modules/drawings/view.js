// Drawings: the house to scale. The plan, the house stood up, a walk
// through it, how much of everything it comes to, what is in it, and how
// far to trust it.
import { html, useMemo, useState } from '../../vendor/ui.js';
import { Segmented, Button, Icon, Note, Sheet, Switch, styles } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import * as prefs from '../../data/prefs.js';
import { First, HousePage } from '../../home/plans/which-house.js';
import { jobsOf } from '../../home/plans/plan.js';
import { remember, useDrawing } from './load.js';
import { LAYERS_ON, changed, layersIn, places, roomNames, roomsHere } from './read.js';
import { Plan } from './plan.js';
import { Solid, Standing } from './house.js';
import { Amounts } from './amounts.js';
import { Register } from './register.js';
import { Check } from './check.js';

await Promise.all([styles(import.meta.url), styles(import.meta.url, './plan.css')]);

const TABS = [{ id: 'plan', label: 'Plan' }, { id: 'house', label: 'House' }, { id: 'walk', label: 'Walk' }, { id: 'amounts', label: 'Amounts' }, { id: 'register', label: 'Register' }, { id: 'check', label: 'Check' }];
const KEY = 'hh-drawings-layers';

const Quiet = ({ label, value, options, onChange }) => html`<label class="drawings-pick"><span class="sr">${label}</span><b aria-hidden="true">${options.find((o) => o.id === value)?.name}</b><${Icon} name="right" /><select value=${value} onChange=${(e) => onChange(e.target.value)}>${options.map((o) => html`<option key=${o.id} value=${o.id} selected=${o.id === value}>${o.name}</option>`)}</select></label>`;
/** Which version of the house, and what stands in it. */
function Version({ m, tab }) {
  const to = (stage, variant) => { remember(m.key, stage, variant); setQuery({ stage, with: variant ?? null, compare: null }); };
  return html`<div class="drawings-version">${m.index.stages.length > 1 ? html`<${Quiet} label="Version of the house" value=${m.stage.id} options=${m.index.stages} onChange=${(id) => to(id, null)} />` : html`<b>${m.stage.name}</b>`}${m.stage.variants.length > 1 && ['plan', 'house', 'walk', 'check'].includes(tab) && html`<${Quiet} label="Furniture" value=${m.variant?.id} options=${m.stage.variants} onChange=${(id) => to(m.stage.id, id)} />`}</div>`;
}
/** What is drawn: only the layers that do something where you are. */
function Layers({ view, building, layers, set }) {
  const [open, setOpen] = useState(false); const n = changed(layers, view, building); const put = (x) => { prefs.setJSON(KEY, x); set(x); };
  return html`<${Button} small icon="layers" label="What is drawn" onClick=${() => setOpen(true)}>${n ? `Layers, ${n} changed` : 'Layers'}<//>${open && html`<${Sheet} title="What is drawn" onClose=${() => setOpen(false)}><div class="sched">${layersIn(view, building).map((l) => html`<label class="row row--plain drawings-layer" key=${l.id}><span class="row__body"><span class="row__title">${l.name}</span></span><span class="row__end"><${Switch} on=${!!layers[l.id]} label=${l.name} onChange=${(v) => put({ ...layers, [l.id]: v })} /></span></label>`)}</div>${n > 0 && html`<div class="gap-t"><${Button} small onClick=${() => put({ ...layers, ...Object.fromEntries(layersIn(view, building).map((l) => [l.id, l.on])) })}>Put them back<//></div>`}<//>`}`;
}

/** No drawing of theirs: what it needs, and the example to look round. */
const NotDrawn = ({ d, example }) => html`<${First} data=${d} icon="drawings" title=${d.property ? `${d.property.name} is not drawn yet` : 'Your house, drawn to scale'} act=${example && html`<${Button} onClick=${() => setQuery({ example: '1' })}>Look round an example<//>`} ask=${d.property ? `Here is the floor plan of ${d.property.name}. Draw it.` : 'Here is the floor plan of our house. Draw it.'}>A plan to measure from, the house to walk through, and how much paint, plaster and pipe it takes. An estate agent's floor plan with sizes on it is enough to start.<//>`;

function Drawn({ d, q }) {
  const s = useDrawing(d, q); const [layers, set] = useState(() => prefs.getJSON(KEY, LAYERS_ON)); const tab = TABS.some((t) => t.id === q.view) ? q.view : 'plan'; const m = s.model; const building = m?.building; const names = useMemo(() => roomNames(d), [d]); const live = useMemo(() => jobsOf(d.items).live, [d]); const where = useMemo(() => building && places(d, building), [d, building]);
  if (s.none || (!d.property && q.example !== '1')) return html`<${NotDrawn} d=${d} example=${!d.property} />`;
  if (s.error) return html`<${Note} kind="alarm" title="Could not open the drawing" act=${html`<${Button} onClick=${s.retry}>Try again<//>`}>${s.error}<//>`;
  if (!m) return html`<div class="wait" role="status" aria-busy="true">Unrolling the drawing</div>`;
  const roomsOn = (level) => roomsHere(building, level, names, live); const tools = (view) => html`<${Layers} view=${view} building=${building} layers=${layers} set=${set} />`; const all = { d, m, building, q, where, names, roomsOn, layers, tools, live };
  return html`<div class="drawings">${!d.property && html`<${Note} title="This is an example house" act=${html`<${Button} small onClick=${() => setQuery({ example: null, view: null, stage: null, with: null, compare: null })}>Close it<//>`}>Yours is drawn here once Claude has its floor plan.<//>`}<${Version} m=${m} tab=${tab} /><div class="scroll-x drawings-tabs"><${Segmented} label="What to look at" options=${TABS} value=${tab} onChange=${(v) => setQuery({ view: v === 'plan' ? null : v })} /></div>
    ${tab === 'register' ? html`<${Register} ...${all} />` : tab === 'plan' ? html`<${Plan} ...${all} />` : tab === 'house' ? html`<${Standing} ...${all} />` : tab === 'walk' ? html`<${Solid} key="walk" building=${building} walking=${true} floor=${null} layers=${layers} /><div class="drawings-how drawings-under">${tools('walk')}</div>` : tab === 'amounts' ? html`<${Amounts} ...${all} />` : html`<${Check} ...${all} />`}</div>`;
}

export default function Drawings({ route }) { return html`<${HousePage} title="Drawings">${(d) => html`<${Drawn} d=${d} q=${route.query} />`}<//>`; }
