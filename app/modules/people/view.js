// People: the two who live here, everyone else, and who did the boiler.
import { html, useState } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Seek, Button, Empty, Who, styles } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { go, link, setQuery } from '../../shell/router.js';
import { EditSheet, mayEdit } from '../../home/edit.js';
import { rows, today } from '../../data/store.js';
import { members } from '../../data/session.js';
import { home, caught, beat, pretend, roomName } from '../../home/runtime.js';
import { occasions } from '../../domain/dates.js';
import { findPeople, groupOf, ways, duties, keeperOf } from './help.js';
import { Person } from './person.js';
import { ShareOut } from './share.js';

await styles(import.meta.url);
/** Where somebody is now. An invented house may not speak for a real person. */
export function whereIs(p) {
  void beat.value; const h = home.value; if (!h || caught.value < 1 || pretend.value) return null; const all = h.house.people(); const at = all.find((x) => x.id === p.id) ?? all[members.value.indexOf(p)]; if (!at) return null;
  return at.home === null || at.home === undefined ? null : at.home ? (at.room ? `In the ${roomName(at.room).toLowerCase()}` : 'In') : 'Out';
}
const birthdayOf = (p) => occasions({ people: [p], today: today() })[0] ?? null;
const Reach = ({ p }) => html`<span class="people-reach">${ways(p).filter((w) => ['call', 'text'].includes(w.id)).reverse().map((w) => html`<${Button} key=${w.id} kind="quiet" icon=${w.icon} label=${`${w.label} ${p.name}`} href=${w.href} />`)}</span>`;
const One = ({ p }) => { const b = birthdayOf(p); return html`<${Row} lead=${html`<${Who} person=${{ name: '', initials: p.initials ?? p.name[0] }} />`} title=${p.name} href=${link('people', p.id)} sub=${[p.relation, b && b.days <= 45 ? `birthday ${say.inDays(b.days)}` : null, p.trade && p.have_back === true ? 'would have them back' : null, p.trade && p.have_back === false ? 'not again' : null].filter(Boolean).join(', ')} end=${html`<${Reach} p=${p} />`} />`; };

/** One of us: where they are, and what is theirs. */
function Us({ m, all }) {
  const own = all.map((g) => ({ g, has: g.items.filter((i) => keeperOf(i.key, members.value) === m.id) })); const jobs = rows('chores').filter((c) => c.status === 'active' && c.assigned_to === m.id); const at = whereIs(m);
  return html`<div class="people-us"><a class="people-us__head" href=${link('people', m.id)}><${Who} person=${m} away=${at === 'Out'} /><span><b>${m.name}</b>${at && html`<span class="t-2 t-s">${at}</span>`}</span></a>
    <dl class="people-us__list">${own.map(({ g, has }) => html`<dt class="t-2 t-s">${g.title}</dt><dd>${has.length ? has.map((i) => i.label).join(', ') : html`<span class="t-3">None</span>`}</dd>`)}<dt class="t-2 t-s">Jobs</dt><dd>${jobs.length ? jobs.map((c) => c.title.split(',')[0]).join(', ') : html`<span class="t-3">None</span>`}</dd></dl></div>`;
}

export default function People({ route }) {
  const [q, setQ] = useState(''); const [adding, setAdding] = useState(false); const id = route.rest[0]; const one = id && rows('people').find((p) => p.id === id && p.status !== 'closed');
  if (one) return html`<${Person} p=${one} where=${one.kind === 'member' ? whereIs(one) : null} />`;
  const h = home.value; const all = duties(h?.building, h?.house.devices); const hits = findPeople(rows('people'), q); const g = Object.groupBy ? Object.groupBy(hits, groupOf) : hits.reduce((a, p) => { (a[groupOf(p)] ??= []).push(p); return a; }, {});
  return html`<${Page} title="People" acts=${mayEdit() && html`<${Button} icon="plus" onClick=${() => setAdding(true)}>Add<//>`}><div class="stack"><${Seek} value=${q} onInput=${setQ} label="Find a person, a trade or a number" placeholder="Name, plumber, number" /></div>
    ${!q && members.value.length > 0 && html`<${Section} title="Us" class="gap-t" side=${html`<${Button} small icon="household" onClick=${() => setQuery({ share: 'rooms' })}>Share out<//>`}><div class="people-both">${members.value.map((m) => html`<${Us} key=${m.id} m=${m} all=${all} />`)}</div><//>`}
    ${q && g.members && html`<${Section} title="Us" class="gap-t"><${Schedule}>${g.members.map((p) => html`<${One} key=${p.id} p=${p} />`)}<//><//>`}
    <div class="cols cols--2">${g.friends && html`<${Section} title="Family and friends" side=${g.friends.length}><${Schedule}>${g.friends.map((p) => html`<${One} key=${p.id} p=${p} />`)}<//><//>`}
      ${g.trades && html`<${Section} title="Trades" side=${g.trades.length}><${Schedule}>${g.trades.map((p) => html`<${One} key=${p.id} p=${p} />`)}<//><//>`}</div>
    ${!hits.length && html`<${Empty}>${q.trim() ? 'Nobody here matches that.' : 'Nobody is written down yet. Add somebody, or tell Claude.'}<//>`}
    ${adding && html`<${EditSheet} list="people" onClose=${() => setAdding(false)} onKept=${(p) => go(`/people/${p.id}`)} />`}
    ${route.query.share && html`<${ShareOut} all=${all} tab=${route.query.share} />`}<//>`;
}
