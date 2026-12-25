// Materials: what everything is finished in, for somebody in a shop with
// a sample in one hand. The colours first and large, then what to ask
// for, what to leave on the shelf, and what it has to sit beside.
import { html } from '../../vendor/ui.js';
import { Section, Schedule, Row, Segmented, styles } from '../../ui/kit.js';
import { link, setQuery } from '../../shell/router.js';
import { HousePage } from '../projects/which-house.js';
import { STATE, byKind, code, colour, kindName, notes, scheme, tally } from './read.js';
import { Material } from './material.js';

await styles(import.meta.url);

/** The thing itself where it has a colour, the number that decides it
 *  where it is a lamp, and its weave where it is neither. */
export const Swatch = ({ r, big }) => { const c = colour(r); return html`<span class=${`materials-swatch${big ? ' materials-swatch--big' : ''}`} data-plain=${c ? null : 'true'} style=${c ? { '--swatch': c } : null} aria-hidden="true">${!c && r.kelvin ? html`<b>${r.kelvin}K</b>` : ''}</span>`; };

export default function Materials({ route }) {
  const id = route.rest[0]; if (id) return html`<${Material} id=${id} />`;
  return html`<${HousePage} title="Materials" lede=${(d) => tally(d.theme_book)}>${(d) => {
    if (!d.theme_book.length) return html`<p class="empty">Nothing is chosen for this house yet.</p>`;
    const kinds = byKind(d.theme_book); const only = kinds.some((k) => k.key === route.query.kind) ? route.query.kind : null; const top = scheme(d.theme_book);
    return html`${!only && top.items.length > 1 && html`<nav class="materials-scheme" aria-label=${top.settled ? 'The colours chosen' : 'The colours being thought about'} style=${{ '--n': Math.min(top.items.length, 6) }}>${top.items.slice(0, 6).map((r) => html`<a key=${r.id} href=${link('materials', r.id)}><span style=${{ '--swatch': colour(r) }}></span><small>${r.name}</small></a>`)}</nav>`}
      ${kinds.length > 1 && html`<div class="scroll-x materials-kinds"><${Segmented} label="Kind" options=${[{ id: '', label: 'All' }, ...kinds.map((k) => ({ id: k.key, label: kindName(k.key) }))]} value=${only ?? ''} onChange=${(v) => setQuery({ kind: v || null })} /></div>`}
      <div class="materials-list">${byKind(d.theme_book, only).map((g) => html`<${Section} key=${g.key} title=${g.label}><${Schedule}>${g.items.map((r) => html`<${Row} key=${r.id} lead=${html`<${Swatch} r=${r} />`} title=${r.name} href=${link('materials', r.id)} sub=${html`${code(r) || r.finish ? html`<span class="materials-code">${[code(r), r.finish].filter(Boolean).join(' \u00b7 ')}</span>` : ''}${notes(r).where ?? ''}`} end=${html`<small class=${r.status === 'chosen' || r.status === 'bought' ? 't-b' : ''}>${STATE[r.status] ?? r.status}</small>`} />`)}<//><//>`)}</div>`;
  }}<//>`;
}
