// ready.js - a house screen waits until the week behind it is lived.
import { html } from '../vendor/ui.js';
import { Page, Note } from '../ui/kit.js';
import { home, caught, failed, stateOf } from './runtime.js';

export const ready = () => !!home.value && caught.value >= 1;
/** Whether a device has ever answered, and still does. Until then what
 *  it holds is a starting value, not a reading, and is never shown. */
export const heard = (d) => { const s = d && stateOf(d.id); return !!s?.heard && s.online !== false; };
/** Stands in for a screen until then, and says when it never will be. */
export const NotYet = ({ title }) => html`<${Page} title=${title}>${failed.value ? html`<${Note} kind="warn" title="The house is not running">${failed.value}<//>` : html`<div class="wait" role="status" aria-busy="true">Catching up with the week</div>`}<//>`;
