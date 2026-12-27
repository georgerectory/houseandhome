// first.js - a house screen on the day somebody moves in: what it will do,
// what to say to have it done, and what is already on the drawing for it.
//
// Until the house has its own computer nothing in it can answer, so
// nothing counts as fitted: no reading, no switch, no claim that all is
// well. A house where only two or three things are linked shows those, and
// asks for the rest the same way.
import { html } from '../../vendor/ui.js';
import { Blank, Button, Row, Schedule, Section } from '../../ui/kit.js';
import { ofKind, stateOf, unlinked } from '../../home/runtime.js';
import { NOT_KNOWN } from '../../kernel/capabilities.js';
import { DeviceRow } from './device-row.js';

/** What is here of these kinds, and linked. */
export const fitted = (...kinds) => (unlinked.value ? [] : ofKind(...kinds).filter((d) => d.status === 'in_use'));
/** What stands where a reading would. One that spoke once and has stopped
 *  is a flat battery; one never heard from was never linked. */
export const silence = (d) => (d && stateOf(d.id)?.heard ? 'Not answering' : NOT_KNOWN);

/** Where the longer record of something is kept: beside a heading, or as a
 *  line of its own at the foot of a screen. */
export const Longer = ({ see, row }) => { const to = `#/data?see=${see}`; const words = 'Weeks, months and years'; return row ? html`<div class="gap-t"><${Schedule}><${Row} icon="data" title=${words} href=${to} /><//></div>` : html`<a href=${to}>${words}</a>`; };

const MOST = 6;
/** `what` is said to Claude: "the lights". `layer` is where the drawing
 *  shows them. With no `kinds` it asks for one part of a screen that has
 *  others to show. */
export function NotLinked({ icon, title, kinds = [], what, layer, children }) {
  const list = ofKind(...kinds); const to = `#/house?layer=${layer}`;
  return html`<${Blank} icon=${icon} title=${title} act=${list.length > 0 && html`<${Button} icon="house" href=${to}>See them on the drawing<//>`} ask=${unlinked.value ? `Set up the house's own computer, then link ${what}.` : `Link ${what} to the house.`}>${children}<//>
    ${list.length > 0 && html`<${Section} title="On the drawing"><${Schedule}>${list.slice(0, MOST).map((d) => html`<${DeviceRow} key=${d.id} d=${d} where />`)}${list.length > MOST && html`<${Row} icon="house" title=${`And ${list.length - MOST} more`} href=${to} />`}<//><//>`}`;
}
