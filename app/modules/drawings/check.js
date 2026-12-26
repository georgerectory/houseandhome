// check.js - how far the drawing can be trusted. What somebody printed
// against what is drawn, what is not settled, and whether it would stand
// up as a building. A difference is shown, never absorbed.
import { html } from '../../vendor/ui.js';
import { Section, Schedule, Row, Html } from '../../ui/kit.js';
import { Fold, plural } from '../../home/plans/which-house.js';
import { faults, floors, passing, plain, side, sides, sizes, sourceName, unsettled } from './read.js';

const Size = ({ s }) => html`<${Row} title=${s.what} sub=${html`${`${s.source} says ${s.said}, drawn ${s.drawn}`}${s.note && s.status === 'check' ? html`<span class="drawings-why">${s.note}</span>` : ''}`} end=${html`<span class=${s.status === 'check' ? 't-b nowrap' : 'nowrap'}>${s.out}</span>`} />`;
const Notes = ({ list }) => html`<div class="sched" role="list">${list.map((a) => (a.more ? html`<${Fold} key=${a.id} title=${a.text}><p class="t-2 drawings-basis">${a.more}</p><//>` : html`<${Row} key=${a.id} title=${a.text} />`))}</div>`;
const WAY = { ok: 'Room to move', tight: 'Tight', blocked: 'You cannot get across', 'no-doors': 'No door drawn' };

export function Check({ building }) {
  const all = sizes(building); const out = all.filter((s) => s.status === 'check' || s.status === 'missing'); const fine = all.filter((s) => !out.includes(s)); const open = unsettled(building); const wrong = faults(building); const ways = passing(building); const poor = ways.filter((w) => w.status !== 'ok'); const f = floors(building); const work = (building.stage?.derivation ?? []).map((x) => ({ ...x, note: plain(x.note) }));
  return html`<p class="drawings-lead">${!all.length ? 'No drawing states a size for this version, so there is nothing to check it against.' : out.length ? `${fine.length} of ${all.length} printed sizes agree with the drawing. ${out.length === 1 ? 'One does not.' : `${out.length} do not.`}` : `All ${all.length} printed sizes agree with the drawing.`}</p><p class="t-2 drawings-after">Nothing here has been measured in the house.</p>
    <div class="cols cols--2"><div>
      ${out.length > 0 && html`<${Section} title="Does not agree"><${Schedule}>${out.map((s) => html`<${Size} key=${s.id} s=${s} />`)}<//><//>`}
      ${wrong.length > 0 && html`<${Section} title="Would not pass, or only just"><${Schedule}>${wrong.map((w) => html`<${Row} key=${w.what} title=${w.what} sub=${w.why} />`)}<//><//>`}
      ${open.some((a) => a.high) && html`<${Section} title="To settle first"><${Notes} list=${open.filter((a) => a.high)} /><//>`}</div>
    <div><${Section} title="From outside"><div class="drawings-sides">${sides(building).map((s) => html`<figure key=${s.id}><${Html} of=${side(building, s)} /><figcaption>${s.name}${s.faces && html` <small class="t-2">${s.faces}</small>`}</figcaption></figure>`)}</div><//>
      <div class="sched gap-t" role="list">
        ${fine.length > 0 && html`<${Fold} title="Agrees" end=${fine.length}><${Schedule}>${fine.map((s) => html`<${Size} key=${s.id} s=${s} />`)}<//><//>`}
        <${Fold} title="Room to move" sub=${poor.length ? `${plural(poor.length, 'room')} tight` : 'Every room can be crossed'}><${Schedule}>${ways.map((w) => html`<${Row} key=${w.id} title=${w.name} sub=${[w.way == null ? null : `${w.way.toFixed(2)} m way through, ${w.want.toFixed(2)} m wanted`, ...w.clashes].filter(Boolean).map((t) => html`<span class="drawings-why">${t}</span>`)} end=${html`<small>${WAY[w.status] ?? w.status}</small>`} />`)}<//><//>
        <${Fold} title="Floor area" end=${`${f.rooms.toFixed(1)} m\u00b2`}><dl class="drawings-facts">${f.levels.map((l) => html`<div key=${l.id}><dt>${l.name}</dt><dd>${`${l.area.toFixed(1)} m\u00b2`}</dd></div>`)}<div><dt>Rooms</dt><dd>${`${f.rooms.toFixed(1)} m\u00b2`}</dd></div><div><dt>Counting the inside walls</dt><dd>${`${f.gross.toFixed(1)} m\u00b2, ${f.feet.toLocaleString('en-GB')} sq ft: the figure an agent prints`}</dd></div></dl><//>
        ${open.some((a) => !a.high) && html`<${Fold} title="Also assumed" end=${open.filter((a) => !a.high).length}><${Notes} list=${open.filter((a) => !a.high)} /><//>`}
        ${building.sources?.length > 0 && html`<${Fold} title="Where the sizes came from" end=${building.sources.length}><${Schedule}>${building.sources.map((s) => html`<${Row} key=${s.id} title=${sourceName(building, s.id)} sub=${(s.supplies ?? []).join('; ')} />`)}<//><//>`}
        ${work.length > 0 && html`<${Fold} title="The working" end=${work.length}><${Schedule}>${work.map((x) => html`<${Row} key=${x.id} title=${x.question} sub=${html`${x.working}${x.note && html`<span class="drawings-why">${x.note}</span>`}`} end=${html`<span>${x.result.split(' = ').at(-1)}</span>${x.residualMm ? html`<small>${`${x.residualMm} mm left over`}</small>` : ''}`} />`)}<//><//>`}</div></div></div>`;
}
