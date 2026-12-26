// swatch.js - a small piece of the material, drawn.
import { html } from '../../vendor/ui.js';
import { colour } from './read.js';

/** The thing itself where it has a colour, the number that decides it
 *  where it is a lamp, and its weave where it is neither. */
export const Swatch = ({ r, big }) => { const c = colour(r); return html`<span class=${`materials-swatch${big ? ' materials-swatch--big' : ''}`} data-plain=${c ? null : 'true'} style=${c ? { '--swatch': c } : null} aria-hidden="true">${!c && r.kelvin ? html`<b>${r.kelvin}K</b>` : ''}</span>`; };
