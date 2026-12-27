// words.js - what the map says, so that the picture, the list and the row
// in "Needs a look" never put one thing two ways.
import { WAYS } from '../../domain/links.js';
import { signalWord } from './sums.js';

export const things = (n) => `${n.toLocaleString('en-GB')} ${n === 1 ? 'thing' : 'things'}`;
/** When it stopped: the clock alone for today, the day as well before that. */
const from = (t, say) => say.past(t).replace(/^today /, '');
export const speed = (v) => (v < 10 ? v.toFixed(1) : String(Math.round(v)));

/** The one sentence at the top: [the answer, the rest of it]. `up` is what
 *  the router says of the line: true, false, or null when it has not. */
export function headline({ router, state, up, since, n, left = 0, look, say }) {
  const joined = `${things(n)} joined${left ? `, ${left} not recorded` : ''}${look ? `, ${look}\u00a0${look === 1 ? 'needs' : 'need'} a\u00a0look` : ''}.`;
  if (!router) return ['No router recorded.', n ? joined : ''];
  if (state === 'off') return [`Router not answering since ${from(since, say)}.`, 'What is below is as it was last heard.'];
  if (up === false) return [`Internet down${since ? ` since ${from(since, say)}` : ''}.`, `The house still works. ${joined}`];
  if (up !== true) return ['Internet not known.', joined];
  return ['Internet up.', joined];
}
/** Why a thing needs a look: what goes under its name. */
export function why(x, say) {
  if (x.kind === 'off') return `Not answering since ${from(x.since, say)}${x.n ? `, and ${things(x.n)} behind it` : ''}`;
  if (x.kind === 'weak') return x.value === null ? 'Weak signal' : `Weak signal, ${x.value} dBm`;
  if (x.kind === 'low') return `Battery ${x.value}%`;
  return x.n === 1 ? 'On the router\u2019s list, and nothing the house knows' : `${things(x.n)} on the router\u2019s list that the house does not know`;
}
/** The same for one thing where it stands on the map, or null when well. */
export function trouble(t, say) {
  if (t.is === 'off') return `Not heard since ${from(t.since, say)}`; if (t.is === 'behind') return `Behind ${t.cause.name}`; if (t.is === 'unknown') return 'Not known';
  if (t.weak) return 'Weak signal'; if (t.low !== null) return `Battery ${Math.round(t.low)}%`; if (t.stranger) return t.since ? `First seen ${say.past(t.since)}` : 'First seen: not known'; if (t.ends === 'loop') return 'Recorded in a circle'; if (t.ends === 'missing') return 'Joined through something not here'; return null;
}
/** Under a way in: how it joins, how many, and what is wrong. */
export function under(way) {
  const off = way.things.filter((t) => ['off', 'behind'].includes(t.is)).length; const look = way.things.filter((t) => t.look && !['off', 'behind'].includes(t.is) && !t.stranger).length;
  const by = way.by && !way.name.includes(WAYS[way.by]) ? WAYS[way.by] : null;
  return { by, bad: [off && (off > 1 && off === way.things.length ? 'None answering' : `${off} not answering`), look && `${look} ${look === 1 ? 'needs' : 'need'} a look`].filter(Boolean) };
}
/** Everything about one thing in one breath, for somebody listening. */
export const aloud = (t, say) => [t.name, t.by && WAYS[t.by], trouble(t, say), t.db !== null && !t.weak && `${signalWord(t.db)} signal`].filter(Boolean).join(', ');
