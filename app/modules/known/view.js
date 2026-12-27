// What we know: everything found out, said and decided about finding and
// doing up a house, in one place to search and read. The words are the
// database's; each thing says where it came from and what it is joined to.
import { html, useEffect, useState } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Seek, Blank, Empty, Note, Button, styles } from '../../ui/kit.js';
import { Words, marked, readingStyles } from '../../ui/reading.js';
import { link, setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { shared } from '../../data/mine.js';
import { hits, one, shelf, shelves } from '../../data/known.js';
import { plural } from '../../home/plans/which-house.js';
import { GROUPS, facts, iconOf, joins, many, oneOf, ownScreen, plain, quotable } from './say.js';

await styles(import.meta.url); await readingStyles();
const TITLE = 'What we know';
const to = (x) => link('known', x.type, x.id);
const Mark = ({ text, q }) => marked(text ?? '', q).map((x, i) => (x.on ? html`<mark key=${i}>${x.t}</mark>` : x.t));

/** Ask once, and again when the question changes. The last question asked
 *  is the one answered, whichever comes back first. */
function useAsk(ask, key) {
  const [s, set] = useState({ key: null, data: null, error: null }); const [n, again] = useState(0);
  useEffect(() => { let on = true; ask().then((data) => on && set({ key, data, error: null }), (e) => on && set({ key, data: null, error: e.message })); return () => { on = false; }; }, [key, n]);
  return { ...(s.key === key ? s : { data: null, error: null }), again: () => again(n + 1) };
}
const Waiting = ({ a }) => (a.error ? html`<${Note} kind="alarm" title="Could not read it" act=${html`<${Button} onClick=${a.again}>Try again<//>`}>${a.error}<//>` : html`<div class="wait" role="status" aria-busy="true">Reading</div>`);
const Thing = ({ x, q, kind = true }) => html`<${Row} icon=${kind ? iconOf(x.type) : null} title=${q ? html`<${Mark} text=${plain(x.title)} q=${q} />` : plain(x.title)} sub=${q ? html`<${Mark} text=${plain(x.snippet)} q=${q} />` : kind ? oneOf(x.type) : null} end=${quotable(x.ref) && html`<small>${x.ref}</small>`} href=${to(x)} />`;

/** A long list a screen at a time. */
function Long({ list, each }) { const [n, set] = useState(50); return html`<${Schedule}>${list.slice(0, n).map(each)}<//>${list.length > n && html`<p class="gap-t"><${Button} small onClick=${() => set(n + 100)}>${`Show more of the ${list.length}`}<//></p>`}`; }

function Found({ q }) {
  const [asked, settle] = useState(q); useEffect(() => { const t = setTimeout(() => settle(q), 250); return () => clearTimeout(t); }, [q]); const a = useAsk(() => hits(asked), `q ${asked}`);
  if (!a.data) return html`<${Waiting} a=${a} />`; if (!a.data.length) return html`<${Empty}>Nothing has those words in it.<//>`;
  return html`<${Section} title=${a.data.length >= 60 ? 'The closest 60' : plural(a.data.length, 'thing')} class="gap-t"><${Schedule}>${a.data.map((x) => html`<${Thing} key=${x.id} x=${x} q=${asked} />`)}<//><//>`;
}
function Shelves() {
  const a = useAsk(shelves, 'shelves'); if (!a.data) return html`<${Waiting} a=${a} />`; const n = a.data;
  if (!Object.keys(n).length) return html`<${Blank} icon="search" title="Everything found out, in one place" act=${html`<${Button} kind="main" href="#/road">Find a house<//>`} ask="Here is a document about the house. Read it, and keep what matters.">Listings, surveys, prices, what you have said and what you decided, each with where it came from.<//>`;
  return html`<div class="known-shelves gap-t">${GROUPS.map(([title, types]) => [title, types.filter((t) => n[t])]).filter(([, t]) => t.length).map(([title, types]) => html`<${Section} key=${title} title=${title}><${Schedule}>${types.map((t) => html`<${Row} key=${t} icon=${iconOf(t)} title=${many(t)} end=${html`<span class="row__fig">${n[t].toLocaleString('en-GB')}</span>`} href=${link('known', t)} />`)}<//><//>`)}</div>`;
}
function Shelf({ type, q }) {
  const a = useAsk(() => shelf(type), `shelf ${type}`); const w = (q ?? '').toLowerCase().split(/\s+/).filter(Boolean); const list = (a.data ?? []).filter((x) => w.every((k) => `${x.title} ${x.ref}`.toLowerCase().includes(k)));
  return html`<${Page} title=${many(type)} back=${{ href: '#/known', label: TITLE }}><${Seek} label=${`Narrow ${many(type).toLowerCase()}`} value=${q ?? ''} onInput=${(v) => setQuery({ q: v || null })} />
    <div class="gap-t">${!a.data ? html`<${Waiting} a=${a} />` : list.length ? html`<${Long} key=${w.join(' ')} list=${list} each=${(x) => html`<${Thing} key=${x.id} x=${x} kind=${false} />`} />` : html`<${Empty}>None of these has those words.<//>`}</div><//>`;
}

const Facts = ({ list }) => (list.length ? html`<dl class="known-facts">${list.map((f) => html`<div key=${f.k + f.label}><dt>${f.label}</dt><dd>${f.href ? html`<a href=${f.href} target="_blank" rel="noopener noreferrer">${f.value}</a>` : f.day ? say.day(f.day, true) : f.value}</dd></div>`)}</dl>` : null);
function One({ type, id }) {
  const a = useAsk(() => one(type, id), `${type} ${id}`); const x = a.data; const back = { href: link('known', type), label: many(type) };
  if (!x) return html`<${Page} title=${oneOf(type)} back=${back}>${a.data === null && a.key ? html`<${Empty}>That is not here any more.<//>` : html`<${Waiting} a=${a} />`}<//>`;
  const { short, long } = facts(x.row, x.title); const own = ownScreen(x); const body = long.filter((l) => l.k === 'body'); const parts = x.holds.filter((h) => h.type === 'document_section'); const rest = [...new Set(x.holds.filter((h) => h.type !== 'document_section').map((h) => h.type))]; const settled = x.status && !['active', 'current', 'drafted'].includes(x.status);
  return html`<${Page} title=${plain(x.title)} lede=${[oneOf(type), quotable(x.ref), settled && x.status.replaceAll('_', ' ')].filter(Boolean).join(', ')} back=${back}><div class="known-one"><div>
      ${own && html`<p><a class="known-own" href=${own.href}>${own.says}</a></p>`}<${Facts} list=${short} />
      ${long.filter((l) => l.k !== 'body').map((l) => html`<${Section} key=${l.k + l.label} title=${l.label}><${Words} of=${l.text} /><//>`)}${body.map((l) => html`<${Words} key="body" of=${l.text} />`)}
      ${parts.length > 0 && html`<${Section} title="What is in it"><${Schedule}>${parts.map((p) => html`<${Row} key=${p.id} title=${plain(p.title)} href=${to(p)} />`)}<//><//>`}
      ${x.figures?.length > 0 && html`<${Section} title="Figures in it"><${Schedule}>${x.figures.map((f, i) => html`<${Row} key=${i} title=${f.what} sub=${f.page && `Page ${f.page}`} end=${html`<span class="row__fig">${[f.value, f.unit].filter(Boolean).join(' ')}</span>`} />`)}<//><//>`}
      ${x.pictures?.length > 0 && html`<${Section} title="Pictures in it"><${Schedule}>${x.pictures.map((f, i) => html`<${Row} key=${i} title=${f.what} sub=${f.page && `Page ${f.page}`} />`)}<//><//>`}
      ${x.history?.length > 0 && html`<${Section} title="How it changed"><${Schedule}>${x.history.map((h, i) => html`<${Row} key=${i} title=${h.why} sub=${h.what} end=${say.date(h.on)} />`)}<//><//>`}</div>
    <div>${x.points.length > 0 && html`<${Section} title="Belongs to"><${Schedule}>${x.points.map((p) => html`<${Thing} key=${p.id} x=${p} />`)}<//><//>`}
      ${joins(x.links).map((j) => html`<${Section} key=${j.title} title=${j.title}><${Long} list=${j.list} each=${(l) => html`<${Thing} key=${l.id} x=${l} />`} /><//>`)}
      ${rest.map((t) => { const list = x.holds.filter((h) => h.type === t); return html`<${Section} key=${t} title=${many(t)}><${Long} list=${list} each=${(h) => html`<${Row} key=${h.id} title=${plain(h.title)} sub=${h.note} href=${to(h)} />`} /><//>`; })}</div></div><//>`;
}

export default function Known({ route }) {
  const [type, id] = route.rest; const q = route.query.q;
  if (shared()) return html`<${Page} title=${TITLE}><${Empty}>This is not shown on a shared screen.<//><//>`;
  if (id) return html`<${One} key=${id} type=${type} id=${id} />`; if (type) return html`<${Shelf} key=${type} type=${type} q=${q} />`;
  return html`<${Page} title=${TITLE}><${Seek} label="Search everything" placeholder="Damp, mortgage, auction, L02" value=${q ?? ''} onInput=${(v) => setQuery({ q: v || null })} />${q?.trim() ? html`<${Found} q=${q.trim()} />` : html`<${Shelves} />`}<//>`;
}
