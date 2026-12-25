// module-list.js - every module with its one line. What is not there yet
// is grey, and still opens, to say what it takes.
import { html } from '../vendor/ui.js';
import { Schedule, Row, State } from '../ui/kit.js';
export const ModuleList = ({ modules }) => html`<${Schedule}>${modules.map((m) => { let l = null; try { l = m.line?.() ?? null; } catch (e) { console.error(m.id, e); l = { text: 'Could not be worked out', state: 'attention' }; } return html`<${Row} key=${m.id} icon=${m.icon} title=${m.title} sub=${l?.text} off=${l?.state === 'planned'} href=${`#/${m.id}`} end=${l?.state ? html`<${State} is=${l.state} />` : null} />`; })}<//>`;
