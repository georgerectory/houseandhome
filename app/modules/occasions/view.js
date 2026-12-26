// Birthdays and cards: who is next, and by when to buy and to post.
import { html, useRef, useState, useEffect } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Segmented, Figures, Figure, Empty, Button, styles } from '../../ui/kit.js';
import { say, MONTHS } from '../../shell/words.js';
import { go, setQuery, link } from '../../shell/router.js';
import { rows, today } from '../../data/store.js';
import { gifts, shared, viewer } from '../../data/mine.js';
import { EditSheet, mayEdit } from '../../home/edit.js';
import { occasions } from '../../domain/dates.js';
import { nextMove, money, layOut } from './help.js';
import { DateLine, stopsFor, Presents, CardLine, cardFor, giftsOf, plain } from './parts.js';
import { Christmas } from './christmas.js';

await styles(import.meta.url);
const yearOf = (o) => +o.on.slice(0, 4);
const mine = (o) => o.person?.id === viewer();
const list = () => occasions({ people: rows('people'), occasions: rows('occasions'), today: today() });
const occasionOf = (o) => (o.person ? 'birthday' : o.key.replace(/-\d{4}$/, ''));
const turning = (o) => (o.turning && !(o.person?.kind === 'member') ? `, turning ${o.turning}` : '');
/** On a shared screen, a day of our own says nothing about presents. */
const quiet = (o) => shared() || (!viewer() && (!o.person || o.person.kind === 'member'));
const moveFor = (o) => (o.person && !mine(o) && !quiet(o) ? nextMove(o, giftsOf(o.person.id, 'birthday', yearOf(o)), cardFor(o), today()) : null);
const sayMove = (m) => (!m ? null : m.late ? `${m.what} now` : m.by ? `${m.what} by ${plain(m.by)}` : m.what);
const others = () => rows('people').filter((p) => p.kind === 'member' && p.id !== viewer());

/** A birthday belongs to a person; any other day stands by itself. */
const Adds = ({ pick }) => mayEdit() && html`<span class="flow"><${Button} small icon="plus" onClick=${() => pick('people')}>Birthday<//><${Button} small icon="plus" onClick=${() => pick('occasions')}>Another day<//></span>`;

/** One day: the line to it, the presents, the card. */
function Day({ o }) {
  if (mine(o)) return html`<p class="t-2">Yours. Leave this one to somebody else.</p>`;
  if (quiet(o)) return html`<p class="t-2">Presents and cards are kept off a shared screen.</p>`;
  const couple = !o.person; const people = couple ? others() : [o.person];
  return html`<div class="stack"><${DateLine} stops=${stopsFor(o)} />${o.present && people.map((p) => html`<${Presents} key=${p.id} person=${p} occasion=${occasionOf(o)} year=${yearOf(o)} />`)}${o.card && o.person && html`<${Schedule}><${CardLine} person=${o.person} occasion="birthday" year=${yearOf(o)} postBy=${o.postBy} /><//>`}</div>`;
}

/** The twelve months ahead on one line, and who is on it. Only to look
 *  at: the list beside it says the same and opens each one. */
function YearLine({ all }) {
  const box = useRef(null); const [w, setW] = useState(0); useEffect(() => { const r = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width))); r.observe(box.current); return () => r.disconnect(); }, []);
  const marks = w ? layOut(all, w) : []; const lanes = Math.max(0, ...marks.map((m) => m.lane)) + 1; const t = today(); const m0 = +t.slice(5, 7) - 1; const d0 = +t.slice(8);
  const months = Array.from({ length: 12 }, (_, i) => ({ name: MONTHS[(m0 + 1 + i) % 12], x: ((i + 1) * 30.42 - d0 + 1) / 365 })).filter((m) => m.x < 0.99);
  return html`<div class="occasions-year" aria-hidden="true" ref=${box} style=${{ '--lanes': lanes }}>${months.map((m, i) => html`<span class="occasions-year__month t-s t-2" key=${m.name} data-i=${i} style=${{ '--x': m.x }}>${w < 560 ? m.name[0] : m.name.slice(0, 3)}</span>`)}
    ${marks.map((o) => html`<span key=${o.key} class="occasions-year__mark" data-first=${o === marks[0] ? 'true' : null} style=${{ '--x': o.x / w, '--lane': o.lane }}>${o.person ? o.person.initials : o.title[0]}</span>`)}</div>`;
}

function Money() {
  const y = +today().slice(0, 4); const m = money(gifts().filter((g) => g.year === y)); if (!m.spent && !m.ideas) return null;
  return html`<${Section} title=${`Presents, ${y}`}><${Figures}><${Figure} label="Bought" value=${say.pounds(m.spent)} /><${Figure} label="Still ideas" value=${`about ${say.pounds(m.ideas)}`} note=${m.unpriced ? `${m.unpriced} with no price` : null} /><//><//>`;
}

function Detail({ o }) {
  const [edit, setEdit] = useState(false); const p = o.person; const day = p ? null : rows('occasions').find((x) => x.id === occasionOf(o));
  return html`<${Page} title=${mine(o) ? 'Your birthday' : o.title} lede=${`${say.weekday(o.on)} ${plain(o.on).replace(/^\w+ /, '')}, ${say.inDays(o.days)}${turning(o)}${moveFor(o)?.by ? `. ${sayMove(moveFor(o))}` : ''}`} back=${{ href: '#/occasions', label: 'Birthdays and cards' }} acts=${html`${p && !mine(o) && html`<${Button} icon="people" href=${link('people', p.id)}>${p.name}<//>`}${mayEdit() && (p || day) && html`<${Button} icon="edit" onClick=${() => setEdit(true)}>Change<//>`}`}><${Day} o=${o} />
    ${edit && html`<${EditSheet} list=${p ? 'people' : 'occasions'} row=${p ?? day} onClose=${(gone) => { setEdit(false); if (gone) go('/occasions'); }} />`}<//>`;
}

export default function Occasions({ route }) {
  const [adding, setAdding] = useState(null);
  const all = list(); const key = route.rest[0]; const one = key && all.find((o) => o.key === key);
  if (one && one.kind !== 'christmas') return html`<${Detail} o=${one} />`;
  const xmas = all.find((o) => o.kind === 'christmas'); const tab = one ? 'christmas' : route.query.tab ?? (xmas && (xmas.days <= 45 || xmas.days > 353) ? 'christmas' : 'year');
  const [first, ...rest] = all.filter((o) => o.kind !== 'christmas');
  return html`<${Page} title="Birthdays and cards" acts=${html`<${Segmented} label="Which" value=${tab} onChange=${(t) => setQuery({ tab: t, who: null })} options=${[{ id: 'year', label: 'All year' }, { id: 'christmas', label: 'Christmas' }]} />`}>
    ${tab === 'christmas' ? html`<${Christmas} o=${xmas} route=${route} />` : !first ? html`<${Empty} act=${html`<${Adds} pick=${setAdding} />`}>No birthdays are written down yet.<//>` : html`<div class="cols cols--main"><div>
      <${Section} title=${mine(first) ? 'Your birthday' : first.title} side=${say.inDays(first.days)}><p class="occasions-when">${say.weekday(first.on)} ${plain(first.on).replace(/^\w+ /, '')}${turning(first)}</p>${moveFor(first)?.by && html`<p class="t-2">${sayMove(moveFor(first))}</p>`}<${Day} o=${first} /><//>
      <${Section} title="After that" side=${html`<${Adds} pick=${setAdding} />`}><${Schedule}>${rest.map((o) => html`<${Row} key=${o.key} lead=${html`<span class="occasions-date"><b>${+o.on.slice(8)}</b>${MONTHS[+o.on.slice(5, 7) - 1].slice(0, 3)}</span>`} title=${mine(o) ? 'Your birthday' : o.title} sub=${sayMove(moveFor(o))} href=${link('occasions', o.key)} end=${html`<span class="row__when">${say.inDays(o.days)}</span>`} />`)}<//><//>
    </div><div><${Section} title="The year ahead"><${YearLine} all=${all} /><//><${Money} /></div></div>`}
    ${adding && html`<${EditSheet} list=${adding} title=${adding === 'people' ? 'Add a birthday' : 'Add a day kept every year'} onClose=${() => setAdding(null)} />`}<//>`;
}
