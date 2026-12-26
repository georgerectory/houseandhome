// person.js - one person: how to reach them, their day, and what is
// theirs or what they have done for us.
import { html, useState } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, Segmented, Switch, Icon, say as toast } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { go, link } from '../../shell/router.js';
import { EditSheet, mayEdit } from '../../home/edit.js';
import { rows, patch, today } from '../../data/store.js';
import { members } from '../../data/session.js';
import { now } from '../../data/now.js';
import { gifts, shared as onAWall, viewer } from '../../data/mine.js';
import { diary } from '../../data/diary.js';
import { home } from '../../home/runtime.js';
import { occasions, nextEvent } from '../../domain/dates.js';
import { shared } from '../../domain/chores.js';
import { ways, workBy, duties, keeperOf } from './help.js';

const change = (p, c, text) => { const d = patch('people', p.id, c); toast(text, { undo: d.undo }); };
const Ways = ({ p }) => { const w = ways(p); return w.length ? html`<div class="people-ways" style=${{ '--n': w.length }}>${w.map((x) => html`<a key=${x.id} class="people-ways__one" href=${x.href} target=${x.away ? '_blank' : null} rel=${x.away ? 'noreferrer noopener' : null}><${Icon} name=${x.icon} /><span>${x.label}</span></a>`)}</div>` : html`<p class="t-2">No number or address is kept yet.</p>`; };

function Trade({ p }) {
  const work = workBy(p, diary()).filter((e, i, all) => !e.series || all.findIndex((x) => x.series === e.series) === i); const t = now();
  return html`<${Section} title="Would we have them back?"><${Segmented} label="Would we have them back" value=${p.have_back === true ? 'yes' : p.have_back === false ? 'no' : 'none'} onChange=${(v) => change(p, { have_back: v === 'yes' ? true : v === 'no' ? false : null }, `${p.name}: ${{ yes: 'yes, again', no: 'not again', none: 'not decided' }[v]}`)} options=${[{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }, { id: 'none', label: 'Not decided' }]} /><//>
    <${Section} title="Work"><${Schedule}>${p.notes && html`<${Row} icon="handbook" title=${p.notes} />`}${work.map((e) => html`<${Row} key=${e.id} icon="calendar" title=${e.title} href=${`#/calendar?event=${encodeURIComponent(e.id)}`} end=${html`<span class="row__when">${say.when(e.starts_at)}${e.starts_at > t ? '' : ', done'}</span>`} />`)}${!work.length && !p.notes && html`<${Row} title="Nothing written down yet" />`}<//><//>`;
}

function Member({ p }) {
  const all = duties(home.value?.building, home.value?.house.devices); const jobs = rows('chores').filter((c) => c.status === 'active' && c.assigned_to === p.id); const did = shared(rows('chores'), rows('chore_logs'), [p], today())[0].minutes; const next = nextEvent(diary().filter((e) => e.people?.includes(p.id)), now()); const cook = rows('meals').filter((m) => m.cook === p.id && m.on_date >= today() && m.status !== 'dropped').length;
  return html`<div class="cols cols--2"><${Section} title="Looks after"><${Schedule}>${all.map((g) => { const has = g.items.filter((i) => keeperOf(i.key, members.value) === p.id); return html`<${Row} key=${g.id} icon=${g.icon} title=${g.title} sub=${has.length ? has.map((i) => i.label).join(', ') : 'Nothing in particular'} href=${`#/people?share=${g.id}`} />`; })}<${Row} icon="chores" title="Jobs" sub=${jobs.length ? jobs.map((c) => c.title).join(', ') : 'Nothing in particular'} href="#/people?share=jobs" /><//><//>
    <${Section} title="Now and next"><${Schedule}>${next && html`<${Row} icon="calendar" title=${next.title} href=${`#/calendar?event=${encodeURIComponent(next.id)}`} end=${html`<span class="row__when">${say.when(next.starts_at)}</span>`} />`}<${Row} icon="chores" title=${did ? `${say.minutes(did)} of jobs` : 'No jobs ticked'} sub="In the last four weeks" href="#/chores" />${cook > 0 && html`<${Row} icon="recipes" title=${`Cooking ${cook} ${cook === 1 ? 'night' : 'nights'}`} href="#/recipes" />`}<//><//></div>`;
}

/** Dates that name somebody who is not one of us, soonest first. */
function Dates({ p }) {
  const list = workBy(p, diary()).filter((e) => (e.ends_at ?? e.starts_at) > now()).reverse().slice(0, 4); if (!list.length) return null;
  return html`<${Section} title="In the diary"><${Schedule}>${list.map((e) => html`<${Row} key=${e.id} icon="calendar" title=${e.title} sub=${e.location} href=${`#/calendar?event=${encodeURIComponent(e.id)}`} end=${html`<span class="row__when">${say.when(e.starts_at)}</span>`} />`)}<//><//>`;
}

export function Person({ p, where }) {
  const [edit, setEdit] = useState(false); const me = p.id === viewer(); const o = occasions({ people: [p], today: today() })[0]; const given = me ? [] : gifts().filter((g) => g.person_id === p.id); const about = [p.kind === 'member' ? where : p.relation, p.phone].filter(Boolean).join(', ');
  return html`<${Page} title=${p.name} lede=${about || null} back=${{ href: '#/people', label: 'People' }} acts=${mayEdit() && html`<${Button} icon="edit" onClick=${() => setEdit(true)}>Change<//>`}>
    ${!me && html`<${Ways} p=${p} />`}
    ${p.trade ? html`<${Trade} p=${p} />` : html`${p.kind === 'member' && html`<${Member} p=${p} />`}
      <div class="cols cols--2">${(o || p.address || (p.notes && !p.trade)) && html`<${Section} title="About"><${Schedule}>
        ${o && html`<${Row} icon="occasions" title=${`${say.day(o.on).replace(/ \d{4}$/, '')}${o.turning && p.kind !== 'member' ? `, turning ${o.turning}` : ''}`} sub="Birthday" href=${link('occasions', o.key)} end=${html`<span class="row__when">${say.inDays(o.days)}</span>`} />`}
        ${p.address && html`<${Row} icon="road" title=${p.address} />`}${p.notes && html`<${Row} icon="handbook" title=${p.notes} />`}<//><//>`}
      ${p.kind !== 'member' && html`<${Dates} p=${p} />`}
      ${p.kind !== 'member' && !onAWall() && html`<${Section} title="Cards and presents"><${Schedule}>
        <${Row} icon="mail" title="On the Christmas card list" end=${html`<${Switch} on=${!!p.card_list} label=${`${p.name} on the Christmas card list`} onChange=${(on) => change(p, { card_list: on }, `${p.name} ${on ? 'added to' : 'taken off'} the card list`)} />`} />
        <${Row} icon="gift" title="Gets presents" sub=${given.length ? given.map((g) => g.idea).join(', ') : null} end=${html`<${Switch} on=${p.presents !== false} label=${`Presents for ${p.name}`} onChange=${(on) => change(p, { presents: on }, `Presents for ${p.name}: ${on ? 'yes' : 'no'}`)} />`} /><//><//>`}</div>`}
    ${edit && html`<${EditSheet} list="people" row=${p} onClose=${(gone) => { setEdit(false); if (gone) go('/people'); }} />`}<//>`;
}
