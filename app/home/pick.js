// pick.js - a ready-made list, to keep some or all of in one go. The first
// day of a home is not the day to type sixty rows.
import { html, useState } from '../vendor/ui.js';
import { Sheet, Button, Icon, styles } from '../ui/kit.js';

await styles(import.meta.url, './pick.css');
/**
 * `groups` is [{ title, items: [{ id, label, sub }] }] and `start` the ids
 * ticked to begin with. `word(n)` is what the button says. `tight` sets
 * them out as words to press, where a name is all there is to know.
 */
export function PickSheet({ title, note, groups, start, word, tight, onKeep, onClose, children }) {
  const [on, set] = useState(() => new Set(start)); const every = groups.flatMap((g) => g.items.map((i) => i.id)); const flip = (id) => { const next = new Set(on); if (!next.delete(id)) next.add(id); set(next); };
  return html`<${Sheet} title=${title} onClose=${onClose}><div class="stack pick">${note && html`<p class="t-2">${note}</p>`}
    <div class="flow"><${Button} small disabled=${on.size === every.length} onClick=${() => set(new Set(every))}>All of them<//><${Button} small disabled=${!on.size} onClick=${() => set(new Set())}>None<//></div>
    ${groups.map((g) => html`<div key=${g.title} role="group" aria-label=${g.title}><h3>${g.title}</h3>${tight ? html`<div class="flow">${g.items.map((i) => html`<${Button} small key=${i.id} pressed=${on.has(i.id) ? 'true' : 'false'} onClick=${() => flip(i.id)}>${i.label}<//>`)}</div>`
    : g.items.map((i) => html`<button type="button" class="pick__row" key=${i.id} role="checkbox" aria-checked=${on.has(i.id) ? 'true' : 'false'} onClick=${() => flip(i.id)}><span class="pick__box"><${Icon} name="check" /></span><span class="row__body"><span class="row__title">${i.label}</span>${i.sub && html`<span class="row__sub">${i.sub}</span>`}</span></button>`)}</div>`)}
    <div class="pick__end">${children}<${Button} kind="main" disabled=${!on.size} onClick=${() => { onKeep(on); onClose(); }}>${word(on.size)}<//></div></div><//>`;
}
