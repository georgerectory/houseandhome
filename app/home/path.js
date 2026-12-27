// path.js - how one thing reaches the internet, a step to a line: the
// thing, what carries it, the hub, the router. The same drawing is used on
// a device's own sheet and under the network map.
import { html } from '../vendor/ui.js';
import { Section, styles } from '../ui/kit.js';
import { say } from '../shell/words.js';
import { WAYS, pathOf, standing, stoppedBy } from '../domain/links.js';
import { known } from '../kernel/capabilities.js';
import { home, minute, stateOf } from './runtime.js';
import { opened } from './control.js';

await styles(import.meta.url, './path.css');

/** Answering is filled, not answering is hollow, never heard is a dot, and
 *  what answers but needs a look is a diamond. Shape first, then colour. */
export const Mark = ({ is }) => html`<i class="path-mark" data-is=${is} aria-hidden="true"></i>`;
/** A length of line in the way each is drawn everywhere: solid for a
 *  cable, dashed for Wi-Fi, dotted for Zigbee, Thread and Bluetooth. */
export const Wire = ({ by, across }) => html`<svg class=${`path-wire wire wire--${by ?? 'none'}`} aria-hidden="true">${across ? html`<line x1="1" y1="50%" x2="100%" y2="50%" />` : html`<line x1="50%" y1="0" x2="50%" y2="100%" />`}</svg>`;
/** When it stopped: the clock alone for today, the day as well before that. */
export const since = (t) => say.past(t).replace(/^today /, '');
const SHORT = { unrecorded: 'What it is joined through is not recorded', missing: 'It is recorded as joined through something that is not here', loop: 'Recorded in a circle: each names the other' };

/** `steps` and `ends` are what `pathOf` gives. `across` sets it out in a
 *  line of words, for a wide screen. */
export function Path({ steps, ends, across }) {
  void minute.value; const cause = stoppedBy(steps, stateOf); const router = ends === 'internet' ? steps.at(-1) : null; const up = router ? stateOf(router.id)?.up : null; const quiet = router && standing(stateOf(router.id)) !== 'ok';
  const list = [...steps.map((s) => ({ ...s, is: s.is ?? (!s.device ? 'ok' : s.id === steps[0].id && cause && standing(stateOf(s.id)) === 'ok' ? 'behind' : standing(stateOf(s.id))), word: s.by === 'line' ? null : WAYS[s.by] ?? null })), ...(router ? [{ id: 'internet', name: 'Internet', is: quiet || !known(up) ? 'unknown' : up ? 'ok' : 'off', by: null }] : [])];
  return html`<ol class="path" data-across=${across ? '' : null}>${list.map((s, i) => { const more = i < list.length - 1; const state = s.is === 'off' ? (s.id === 'internet' ? 'Down' : 'Not answering') : null; return html`<li key=${s.id} class="path__step" data-is=${s.is}><${Mark} is=${s.is} /><span class="path__name">${s.name}${state && html` <small class="t-warn">${state}</small>`}</span>${more && html`<${Wire} by=${s.by} across=${across} />${s.word && html`<small class="path__by">${s.word}</small>`}`}</li>`; })}</ol>
    ${SHORT[ends] && html`<p class="t-s t-2">${SHORT[ends]}.</p>`}${cause && cause.id !== steps[0].id && html`<p class="t-s t-2">Not heard since ${since(stateOf(cause.id).heard)}, when ${cause.name} stopped answering.</p>`}`;
}

/** The part of a device's own sheet that says how it is joined. Nothing at
 *  all for what is joined to nothing, such as a tap. */
export function HowJoined({ d }) {
  const h = home.value; if (!h || d.status !== 'in_use') return null; const { steps, ends } = pathOf(d.id, h.house.device, stateOf); if (ends === 'none') return null; const by = steps[0].by;
  if (!by) return html`<${Section} title="How it is joined"><p class="t-2">Not recorded</p><//>`;
  return html`<${Section} title="How it is joined" side=${html`<a href=${`#/network?see=${encodeURIComponent(d.id)}`} onClick=${() => { opened.value = null; }}>On the map</a>`}><${Path} steps=${steps} ends=${ends} /><//>`;
}
