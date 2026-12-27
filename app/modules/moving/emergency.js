// emergency.js - one page for a bad day: what to do, where it is turned
// off, who to ring. It is made from lists this device keeps, so it opens
// with no signal, and it prints on one sheet for the inside of a cupboard.
import { html } from '../../vendor/ui.js';
import { Page, Button, Icon, Note } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { shared } from '../../data/mine.js';
import { missing, today } from '../../data/store.js';
import { home, pretend } from '../../home/runtime.js';
import { emergencies } from '../../home/moving.js';

const Ring = ({ name, phone }) => html`<a class="moving-ring" href=${`tel:${phone.replace(/[^\d+]/g, '')}`}><${Icon} name="phone" /><span><b>${phone}</b><small>${name}</small></span></a>`;
const Place = ({ p, ask }) => html`<div class="moving-place"><dt>${p.name}</dt><dd>${p.says ?? html`<span class="t-2">Not known yet</span>${ask && html` <a class="moving-fill" href=${`#/moving?open=${p.key}`}>Fill it in</a>`}`}</dd></div>`;

export function Emergency({ wall }) {
  const list = emergencies(); const no = missing.value.records; const ask = !shared(); const name = !pretend.value && home.value?.building.name;
  return html`<${Page} title="If something goes wrong" back=${wall ? null : { href: '#/moving', label: 'Moving in' }} acts=${!wall && html`<${Button} onClick=${() => print()}>Print it<//>`}>
    ${no && html`<${Note} kind="warn" title="The records did not load">This page cannot say where things are. The numbers are right.<//>`}
    <div class="moving-wrong">${list.map((w) => html`<section key=${w.id} class="moving-case" aria-label=${w.title}><h2><${Icon} name=${w.icon} />${w.title}</h2><p>${w.does}</p>
      ${w.places.length > 0 && !no && html`<dl>${w.places.map((p) => html`<${Place} key=${p.key} p=${p} ask=${ask} />`)}</dl>`}
      <div class="moving-rings">${w.ring.map((r) => html`<${Ring} key=${r.phone} ...${r} />`)}${w.person?.phone ? html`<${Ring} name=${[w.person.name, typeof w.person.trade === 'string' ? w.person.trade : w.person.relation].filter(Boolean).join(', ')} phone=${w.person.phone} />` : w.trade && html`<p class="t-2">${w.person ? `${w.person.name}: no number` : `${w.who}: not known yet`}${ask && html` <a class="moving-fill" href="#/moving?open=trades">Add one</a>`}</p>`}</div></section>`)}</div>
    <p class="moving-date">${name ? `${name}. ` : ''}As written down on ${say.date(today(), true)}.</p><//>`;
}
