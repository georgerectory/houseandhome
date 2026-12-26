// Household: everything in it, each with its one line.
import { html } from '../../vendor/ui.js';
import { Page } from '../../ui/kit.js';
import { MODULES } from '../../shell/registry.js';
import { ModuleList, About } from '../../shell/module-list.js';
export default () => html`<${Page} title="Household"><${ModuleList} modules=${MODULES.filter((m) => m.place === 'household')} /><${About} /><//>`;
