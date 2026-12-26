// Plans: everything in it, each with its one line.
import { html } from '../../vendor/ui.js';
import { Page } from '../../ui/kit.js';
import { MODULES } from '../../shell/registry.js';
import { ModuleList, About } from '../../shell/module-list.js';
import { usePlans } from '../../data/plans.js';
import { shared } from '../../data/mine.js';
import { answers } from './answers.js';
export default function Plans() {
  const ask = (which) => (shared() ? null : which); const house = usePlans(ask('house')).data; const road = usePlans(ask('road')).data; const market = usePlans(ask('market')).data;
  return html`<${Page} title="Plans"><${ModuleList} modules=${MODULES.filter((m) => m.place === 'plans')} said=${answers({ house, road, market })} /><${About} /><//>`;
}
