// first.js - Projects before any work is written down. The browser cannot
// write it, so each case says the line that starts it.
import { html } from '../../vendor/ui.js';
import { Button } from '../../ui/kit.js';
import { First } from '../../home/plans/which-house.js';

export const NoWork = ({ d }) => html`<${First} data=${d} icon="projects" title="What does the house need?" ask="Go round the house with me, one room at a time, and write down the work it needs and what each job might cost." says=${{
  none: { title: 'The work on your house', ask: 'We have a house. Set it up, then go round it with me one room at a time and write down the work it needs.' },
  choose: { title: 'Which house?', body: 'Work is kept for one house at a time. Choose one to see what it needs.' },
  considered: { title: (n) => `Nothing written down for ${n} yet`, body: 'List what it needs before you offer, and you know what the work would come to.', ask: (n) => `Work up ${n}: list the jobs it needs, room by room, and what each might cost.` },
}}>Every job in the order it is worth doing: what it costs, how long it takes, and what has to come first.<//>`;

/** Jobs there are, but what can start is only worked out for the house
 *  being worked on. */
export const NotSorted = ({ d }) => html`<${First} data=${d} icon="projects" title="What comes first is not worked out" act=${html`<${Button} kind="main" href="#/projects?tab=all">See every job<//>`} ask=${`Make ${d.property?.name ?? 'this house'} the house we are working on.`}>${`Which jobs can start is worked out for one house at a time, and ${d.property?.name ?? 'this'} is not that one.`}<//>`;
