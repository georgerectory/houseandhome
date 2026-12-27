// ready.js - a house screen waits until the week behind it is lived.
import { html } from '../vendor/ui.js';
import { Page, Note, Switch, Button } from '../ui/kit.js';
import { home, caught, failed, stateOf, unlinked } from './runtime.js';
import { hold } from './control.js';
import { activity, holdable, known, primaryAction } from '../kernel/capabilities.js';
import { DAY } from '../kernel/time.js';

export const ready = () => !!home.value && caught.value >= 1;
/** Whether a device has ever answered, and still does. */
export const heard = (d) => { const s = d && stateOf(d.id); return !!s?.heard && s.online !== false; };
/** Whether it answers and has said each of these. One that answers may
 *  still have told only half of what it could. */
export const says = (d, ...keys) => { const s = d && stateOf(d.id); return heard(d) && keys.every((k) => known(s[k])); };
/** What "not opened this week" may honestly end with: a record that began
 *  on Tuesday knows nothing of Monday. */
export const lately = (h) => (h.sim.time() - (h.house.events[0]?.at ?? h.sim.time()) > 6 * DAY ? 'this week' : 'since the record began');
/** A device's switch. Drawn off, it would claim the thing is off, so
 *  until that is known there is a button instead. A blind is neither on
 *  nor off: its button says which way it would go. */
export const flicks = (d) => !unlinked.value && d.status === 'in_use' && holdable(d.kind) && !!primaryAction(d, stateOf(d.id));
export function Flick({ d }) {
  if (!flicks(d)) return null; const s = stateOf(d.id); const act = primaryAction(d, s); const label = `${d.name}: ${act.label}`; const is = heard(d) ? activity(d, s) : null;
  return is === null || d.kind === 'blind' ? html`<${Button} small label=${label} onClick=${() => hold(d.id)}>${act.label}<//>` : html`<${Switch} on=${is} label=${label} onChange=${() => hold(d.id)} />`;
}
/** Stands in for a screen until then, and says when it never will be. */
export const NotYet = ({ title }) => html`<${Page} title=${title}>${failed.value ? html`<${Note} kind="warn" title="The house is not running">${failed.value}<//>` : html`<div class="wait" role="status" aria-busy="true">Catching up with the week</div>`}<//>`;
