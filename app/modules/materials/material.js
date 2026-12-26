// material.js - one material: its colour as large as the screen allows,
// against what it has to sit with, and the words to use at the counter.
import { html, useEffect, useRef, useState } from '../../vendor/ui.js';
import { Section, Schedule, Row, Button } from '../../ui/kit.js';
import { link } from '../../shell/router.js';
import { HousePage, Price } from '../../home/plans/which-house.js';
import { STATE, code, colour, notes, per, sitsWith } from './read.js';
import { Swatch } from './swatch.js';
import { goesOn, roomsNamed, thingsFor } from '../../home/plans/ties.js';
import { allIn } from '../../home/plans/room.js';

/** Nothing on the screen but the colour, and one it must sit with. */
function Full({ r, other, onClose }) {
  const ref = useRef(null); useEffect(() => { ref.current.showModal(); let lock = null; navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {}); return () => lock?.release?.(); }, []);
  return html`<dialog ref=${ref} class="materials-full" aria-label=${`${r.name}, filling the screen`} onClose=${onClose}><div style=${{ '--swatch': colour(r) }}></div>${other && html`<div style=${{ '--swatch': colour(other) }}></div>`}
    <p><span>${r.name}${other ? ` and ${other.name}` : ''}</span><${Button} onClick=${() => ref.current.close()}>Close<//></p></dialog>`;
}

export function Material({ id }) {
  const [full, setFull] = useState(false); const [by, setBy] = useState(null); const find = (d) => d.theme_book.find((x) => x.id === id);
  return html`<${HousePage} bare title=${(d) => find(d)?.name ?? 'Not here'} acts=${html`<${Button} small href="#/materials">All materials<//>`}>${(d) => {
    const r = find(d); if (!r) return html`<p class="empty">That is not one of the materials for ${d.property?.name ?? 'this house'}.</p>`;
    const c = colour(r); const near = sitsWith(r, d.theme_book); const seen = near.filter(colour); const other = seen.find((x) => x.id === by) ?? seen[0] ?? null; const n = notes(r); const sure = !!r.is_trusted; const rooms = roomsNamed(goesOn(r), d.rooms).filter((x) => d.items.some((i) => i.room_name === x.name)); const buys = thingsFor(r, d.items);
    const facts = [['Finish', r.finish], ['Goes on', n.where], ['From', r.supplier], ['Price', r.unit_cost != null ? html`<${Price} value=${Number(r.unit_cost)} sure=${sure} />${per(r.unit)}` : null], ['Light', r.kelvin ? `${r.kelvin}K${r.cri ? `, CRI ${r.cri} or more` : ''}` : null]].filter(([, v]) => v);
    return html`${c && html`<div class="materials-hold" data-two=${other ? 'true' : null}><div style=${{ '--swatch': c }}></div>${other && html`<div style=${{ '--swatch': colour(other) }}></div>`}</div>
      <div class="materials-hold__under"><p class="t-2 t-s">${other ? `Beside ${other.name}. ` : ''}A screen is close, not exact: trust the sample.</p><${Button} small onClick=${() => setFull(true)}>Fill the screen<//></div>`}
      ${full && html`<${Full} r=${r} other=${other} onClose=${() => setFull(false)} />`}
      <p class="materials-ask">${code(r) || r.spec}</p><p class="t-2">${STATE[r.status] ?? r.status}${sure ? ', confirmed' : ', not confirmed yet'}</p>
      <div class="cols cols--2 materials-body"><div><dl class="materials-take">${r.spec && (code(r) || !r.reject_if) && html`<div><dt>Take</dt><dd>${r.spec}</dd></div>`}${r.reject_if && html`<div><dt>Leave</dt><dd>${r.reject_if}</dd></div>`}${r.rationale && html`<div><dt>Why</dt><dd>${r.rationale}</dd></div>`}${n.rest.map((x) => html`<div key=${x}><dt>Note</dt><dd>${x}</dd></div>`)}</dl></div>
        <div>${facts.length > 0 && html`<dl class="materials-facts">${facts.map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`}</div></div>
      ${(buys.length > 0 || rooms.length > 0) && html`<${Section} title="Goes with"><${Schedule}>${buys.map((i) => html`<${Row} key=${i.id} title=${i.title} sub="On the buying list" href=${link('buying', i.id)} />`)}${rooms.map((x) => html`<${Row} key=${x.key} title=${x.name} sub="The work there" href=${allIn(x.name)} />`)}<//><//>`}
      ${near.length > 0 && html`<${Section} title="Has to sit with"><${Schedule}>${near.map((o) => html`<${Row} key=${o.id} lead=${html`<${Swatch} r=${o} />`} title=${o.name} href=${link('materials', o.id)} sub=${[o.colour_code, o.finish].filter(Boolean).join(' \u00b7 ') || null} end=${c && colour(o) && seen.length > 1 ? html`<${Button} small pressed=${o.id === other?.id ? 'true' : 'false'} onClick=${() => setBy(o.id)}>Beside it<//>` : null} />`)}<//><//>`}`; }}<//>`;
}
