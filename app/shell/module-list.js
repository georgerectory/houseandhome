// module-list.js - every module with its one line. What is not there yet
// is grey, and still opens, to say what it takes.
import { html } from '../vendor/ui.js';
import { Schedule, Row, State } from '../ui/kit.js';
import { SYSTEM } from './registry.js';
export const ModuleList = ({ modules, said = {} }) => html`<${Schedule}>${modules.map((m) => { let l = null; try { l = m.line?.() ?? null; } catch (e) { console.error(m.id, e); l = { text: 'Could not be worked out', state: 'attention' }; } return html`<${Row} key=${m.id} icon=${m.icon} title=${m.title} sub=${said[m.id] ?? l?.text} off=${l?.state === 'planned'} href=${`#/${m.id}`} end=${l?.state ? html`<${State} is=${l.state} />` : null} />`; })}<//>`;
/** The way to settings, versions and the backup, from where people look. */
export const About = () => html`<div class="gap-t"><${Schedule}><${Row} icon=${SYSTEM.icon} title=${SYSTEM.title} sub="This device, what is well, a copy of everything" href="#/system" /><//></div>`;
