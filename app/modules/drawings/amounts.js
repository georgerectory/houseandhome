// amounts.js - how much of everything, measured off the drawing. The
// drawing is the only authority: nothing here is typed, and it changes
// when a wall does.
import { html, useMemo } from '../../vendor/ui.js';
import { Section, Schedule, Row, Figures, Figure, Button } from '../../ui/kit.js';
import { copy } from '../../home/plans/parts.js';
import { Fold } from '../../home/plans/which-house.js';
import { amounts, amountsText } from './read.js';

const n = (v) => Math.round(v).toLocaleString('en-GB'); const one = (v) => v.toFixed(1);

export function Amounts({ m, building }) {
  const a = useMemo(() => amounts(m), [m]); const main = a.groups.filter((g) => !g.other); const other = a.groups.filter((g) => g.other); const Lines = ({ g }) => html`<div class="sched" role="list">${g.lines.map((l) => html`<${Fold} key=${l.key} title=${l.label} end=${html`<span class="nowrap">${l.much}</span>`}><p class="t-2 drawings-basis">${l.basis}</p><//>`)}</div>`;
  return html`<${Figures} across=${3}><${Figure} label="Walls, inside" value=${n(a.faces.wall)} unit="m\u00b2" /><${Figure} label="Ceilings" value=${n(a.faces.ceiling)} unit="m\u00b2" /><${Figure} label="Floors" value=${n(a.faces.floor)} unit="m\u00b2" /><//>
    <p class="t-2 drawings-warn">Off the drawing, not the house. Measure before ordering.</p>
    <div class="cols cols--2"><div>${main.length ? main.map((g) => html`<${Section} key=${g.title} title=${g.title} note=${g.sub}><${Lines} g=${g} /><//>`) : html`<${Section} title="Nothing to build"><p class="t-2">${`This version adds no outer wall and no heated floor to ${m.from.name.split(' - ')[0]}.`}</p><//>`}
      ${other.map((g) => html`<div class="sched gap-t" role="list" key=${g.title}><${Fold} title=${g.title} sub=${g.sub}><${Schedule}>${g.lines.map((l) => html`<${Row} key=${l.key} title=${l.label} end=${html`<span class="nowrap">${l.much}</span>`} />`)}<//><//></div>`)}</div>
    <div><${Section} title="Room by room" side="m\u00b2"><table class="table drawings-rooms"><thead><tr><th scope="col">Room</th><th scope="col">Walls</th><th scope="col">Ceiling</th><th scope="col">Floor</th></tr></thead><tbody>${a.rooms.map((r) => html`<tr key=${r.id}><th scope="row">${r.name}</th><td>${one(r.wallM2)}</td><td>${one(r.ceilingM2)}</td><td>${one(r.floorM2)}</td></tr>`)}</tbody><tfoot><tr><th scope="row">All of them</th><td>${one(a.faces.wall)}</td><td>${one(a.faces.ceiling)}</td><td>${one(a.faces.floor)}</td></tr></tfoot></table><p class="t-s t-2 gap-t">Doors and windows are not taken off the walls.</p><//></div></div>
    <div class="flow drawings-print"><${Button} small onClick=${() => copy(amountsText(a, `${building.name}, ${m.stage.name}`), 'The list is')}>Copy<//><${Button} small onClick=${() => print()}>Print<//></div>`;
}
