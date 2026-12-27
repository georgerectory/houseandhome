// which-house.js - the house Plans is about, and the one way its screens
// read it. The switcher, waiting, a failed read and "no house yet" are
// said here so that six screens say them the same way.
import { html, useState } from '../../vendor/ui.js';
import { Page, Button, Icon, Note, Blank, styles } from '../../ui/kit.js';
import { usePlans, chooseHouse, loadPlans } from '../../data/plans.js';
import { say } from '../../shell/words.js';
import { isTrusted, provenance } from '../../engine/format.js';
import { stage, waysOn } from './stage.js';

await styles(import.meta.url, './which-house.css');

/** Which house, and one line about it. Nothing to press when there is
 *  only one, unless it is still only a candidate: then none is a choice. */
export function WhichHouse({ data, children }) {
  const list = data?.properties ?? []; const now = data?.property; const free = !list.some((p) => p.status !== 'candidate'); const pick = list.length > (free ? 0 : 1);
  return html`<div class="which">${pick ? html`<label class="which__pick"><span class="sr">Which house</span><select value=${now?.ref ?? ''} onChange=${(e) => chooseHouse(e.target.value)}>${(free || !now) && html`<option value="" disabled=${!free} selected=${!now}>${now ? 'No house' : 'No house chosen yet'}</option>`}${list.map((p) => html`<option key=${p.ref} value=${p.ref} selected=${p.ref === now?.ref}>${p.name ?? p.ref}</option>`)}</select><${Icon} name="right" /></label>` : html`<b>${now ? now.name : 'No house chosen yet'}</b>`}${children && html`<span class="which__say">${children}</span>`}</div>`;
}

/**
 * A page about the house. `children` is given the rows once they are
 * here. A read that failed says so and offers to try again: it never
 * looks like an empty list.
 */
export function HousePage({ title, lede, back, acts, bare, children }) {
  const { data, error, busy } = usePlans('house'); const told = (x) => (typeof x === 'function' ? data && x(data) : x);
  return html`<${Page} title=${told(title) ?? 'Projects'} lede=${bare ? told(lede) : null} back=${back} acts=${told(acts)}>
    ${data && !bare && html`<${WhichHouse} data=${data}>${told(lede)}<//>`}
    ${error ? html`<${Note} kind="alarm" title="Could not read the plans" act=${html`<${Button} onClick=${() => loadPlans('house', { again: true })}>Try again<//>`}>${error}<//>` : !data ? html`<div class="wait" role="status">${busy ? 'Reading the plans' : ''}</div>` : children(data)}<//>`;
}

/** From a listing or an offer into the house itself: chooses it, and
 *  opens its drawings. Nothing for a house nobody has modelled. */
export function ItsDrawings({ test }) {
  const house = usePlans('house').data?.properties?.find(test);
  return house ? html`<p class="gap-t"><a href="#/drawings" onClick=${() => chooseHouse(house.ref)}>${house.map_lat == null ? 'See its drawings' : 'See its drawings, and where it is on the map'}</a></p>` : null;
}

/**
 * What a screen of the plans says before it has anything to show: what it
 * is for, a press that goes somewhere, and the line that starts it. `says`
 * has words of its own for a house only being thought about, because then
 * the answers are not empty: they are not worked out.
 */
export function First({ data, icon, title, ask, act, children, says = {} }) {
  const at = stage(data); const name = data?.property?.name; const own = says[at] ?? {}; const fill = (t) => (typeof t === 'function' ? t(name) : t); const ways = waysOn(data); const off = !act && at === 'none';
  return html`<${Blank} icon=${icon} title=${fill(own.title ?? title)} ask=${fill(own.ask ?? ask)} act=${act || ways.length || off ? html`${act}${ways.map((w) => html`<${Button} key=${w.ref} onClick=${() => chooseHouse(w.ref)}>${w.says}<//>`)}${off && html`<${Button} kind="main" href="#/road">Find a house<//>`}` : null}>${fill(own.body) ?? children}<//>`;
}
export const workedOut = (data) => !!data.property && data.propertyIsDefault !== false;
/** Lists that are kept whether or not there is a house: what belongs to
 *  the household and goes wherever it goes. */
export const listed = (data) => workedOut(data) || (!data.property && data.items.some((i) => !i.property_id));

/** A line that opens where it stands to show what is behind it. */
export function Fold({ title, sub, end, open = false, onOpen, children }) {
  const [on, set] = useState(open); const flip = () => { set(!on); onOpen?.(!on); };
  return html`<div class="which-fold" role="listitem"><button type="button" class="which-fold__top" aria-expanded=${on ? 'true' : 'false'} onClick=${flip}><${Icon} name="right" /><span class="which-fold__name"><b>${title}</b>${sub && html`<small>${sub}</small>`}</span>${end && html`<span class="which-fold__end">${end}</span>`}</button>${on && html`<div class="which-fold__in">${children}</div>`}</div>`;
}

/** Pounds, with pence only when there are some to say. */
export const money = (v, exact) => (v != null && !exact && Number.isInteger(Number(v)) ? `${v < 0 ? '-' : ''}\u00a3${Math.abs(Number(v)).toLocaleString('en-GB')}` : say.pounds(v == null ? v : Number(v), exact));
/** A sum of money that says when nobody has confirmed it. */
export function Price({ value, confidence, sure = isTrusted(confidence), exact }) {
  if (value === null || value === undefined) return html`<span class="t-2">Not known</span>`;
  return html`<span class="row__fig">${sure ? '' : html`<span class="t-2">about </span>`}${money(value, exact)}</span>`;
}
const SHORT = { carried_over: 'from before', drafted: 'a guess', researched: 'looked up', quoted: 'quoted', confirmed: 'confirmed', actual: 'paid' };
export const howSure = (c) => SHORT[c] ?? 'not known';
export const howSureLong = (c) => provenance(c).label;
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
