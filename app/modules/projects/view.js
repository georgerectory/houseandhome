// Projects: the renovation. What to do next, the roadmap, every job, and
// the lists to tick on the day. The rows are written in conversation;
// this only reads them.
import { html } from '../../vendor/ui.js';
import { Segmented, Schedule, Row, Icon, styles } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { context, markRecency } from '../../engine/roadmap-model.js';
import { now } from '../../data/now.js';
import { HousePage, plural } from '../../home/plans/which-house.js';
import { THEMES, isChecklist, jobsOf } from '../../home/plans/plan.js';
import { NoWork } from './first.js';
import { Now } from './now.js';
import { Roadmap } from './roadmap.js';
import { Everything } from './list.js';
import { Checklists } from './lists-to-tick.js';
import { JobPage } from './job.js';
import { PrintedPlan } from './print.js';

await styles(import.meta.url);

const TABS = [{ id: 'now', label: 'Next' }, { id: 'roadmap', label: 'Roadmap' }, { id: 'all', label: 'All' }, { id: 'lists', label: 'Lists' }];
let last = null; let ready = null;
/** One pass over the rows for each time they are read. */
const contextOf = (d) => { if (last !== d) { last = d; markRecency(d.items, now()); ready = context({ items: d.items, themes: THEMES }); } return ready; };

const lede = (d) => { const { live } = jobsOf(d.items); const going = live.filter((i) => i.status === 'in_progress').length; return live.length ? `${plural(live.length, 'job')} to do${going ? `, ${going} under way` : ''}` : null; };

export default function Projects({ route }) {
  const id = route.rest[0]; const q = route.query;
  if (id) return html`<${JobPage} id=${id} contextOf=${contextOf} />`;
  if (q.tab === 'print') return html`<${PrintedPlan} contextOf=${contextOf} />`;
  const tab = TABS.some((t) => t.id === q.tab) ? q.tab : 'now';
  return html`<${HousePage} title="Projects" lede=${lede}>${(d) => {
    if (!d.items.length) return html`<${NoWork} d=${d} />`;
    const ctx = contextOf(d); const tabs = d.items.some(isChecklist) ? TABS : TABS.slice(0, 3);
    return html`<div class="projects-tabs"><${Segmented} label="What to look at" options=${tabs} value=${tab} onChange=${(v) => setQuery({ tab: v === 'now' ? null : v, open: null })} /></div>
      ${tab === 'roadmap' ? html`<${Roadmap} d=${d} q=${q} ctx=${ctx} />` : tab === 'all' ? html`<${Everything} d=${d} q=${q} />` : tab === 'lists' ? html`<${Checklists} d=${d} />` : html`<${Now} d=${d} q=${q} />`}
      ${tab !== 'lists' && html`<div class="projects-paper"><${Schedule}><${Row} title="The whole plan, to print" sub="Condition, drawings, work, costs and the offer" href="#/projects?tab=print" end=${html`<${Icon} name="right" class="t-2" />`} /><${Row} title="Words worth knowing" sub="What first fix, strip-out and the rest mean" href="#/handbook/words" end=${html`<${Icon} name="right" class="t-2" />`} /><//></div>`}`;
  }}<//>`;
}
