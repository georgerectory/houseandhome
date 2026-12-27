// Money: what the work still needs, where the next money goes, what it
// costs, when the money would be there, and what we have. Read only: a
// money figure is changed in conversation.
import { html } from '../../vendor/ui.js';
import { Page, Segmented, Empty, styles } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { shared } from '../../data/mine.js';
import { HousePage, listed, workedOut } from '../../home/plans/which-house.js';
import { stage } from '../../home/plans/stage.js';
import { NoCosts, NoMoney } from './first.js';
import { Pot } from './pot.js';
import { CostsTab } from './costs.js';
import { TimeTab } from './time.js';
import { Have } from './have.js';

await styles(import.meta.url);

const TABS = [{ id: 'pot', label: 'The pot' }, { id: 'costs', label: 'Costs' }, { id: 'time', label: 'Over time' }, { id: 'have', label: 'We have' }];
export default function Money({ route }) {
  if (shared()) return html`<${Page} title="Money"><${Empty}>Money is not shown on a shared screen.<//><//>`;
  const q = route.query; const tab = TABS.some((t) => t.id === q.tab) ? q.tab : 'pot';
  return html`<${HousePage} title="Money">${(d) => (stage(d) === 'none' && !d.accounts.length && !d.cost_rollup.length && !d.carried_finance.length ? html`<${NoMoney} d=${d} />` : html`<div class="scroll-x money-tabs"><${Segmented} label="What to look at" options=${TABS} value=${tab} onChange=${(v) => setQuery({ tab: v === 'pot' ? null : v, by: null })} /></div>
    ${tab === 'have' ? html`<${Have} d=${d} />` : tab === 'costs' && listed(d) && d.cost_rollup.length ? html`<${CostsTab} d=${d} q=${q} />` : !workedOut(d) || !d.cost_rollup.length ? html`<${NoCosts} d=${d} />` : tab === 'time' ? html`<${TimeTab} d=${d} q=${q} />` : html`<${Pot} d=${d} />`}`)}<//>`;
}
