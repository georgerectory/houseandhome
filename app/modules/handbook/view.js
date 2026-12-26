// Handbook: the plan as something to read. Contents and a search, then
// one section at a time with the next one a thumb away.
import { html, useEffect, useState } from '../../vendor/ui.js';
import { Section, Schedule, Row, Button, Seek, styles } from '../../ui/kit.js';
import { go, link, setQuery } from '../../shell/router.js';
import * as prefs from '../../data/prefs.js';
import { HousePage, howSureLong, plural } from '../../home/plans/which-house.js';
import { isTrusted } from '../../engine/format.js';
import { SYSTEM, contents, find, here, inOrder, leadsTo, marked, parse } from './read.js';

await styles(import.meta.url);

const KEY = 'hh-handbook-at';
/** What is known about the building itself, as a section like the rest. */
const known = (d) => (d.house_facts?.length ? [{ id: 'what-we-know', part: 'This house', title: 'What is known about it', lede: plural(d.house_facts.length, 'thing'), sort_order: -1, confidence: null, facts: d.house_facts }] : []);
const all = (d) => inOrder([...known(d), ...here(d), ...d.document_sections, ...SYSTEM]);

const Block = ({ b }) => (b.kind === 'head' ? html`<h3>${b.text}</h3>` : b.kind === 'list' ? html`<ul>${b.items.map((x) => html`<li key=${x}>${x}</li>`)}</ul>` : b.kind === 'table' ? html`<${Table} b=${b} />` : html`<p>${b.text}</p>`);
/** On a phone each row stands on its own, its cells named; with room to
 *  spare it is a table. Rows of figures are always a table. */
const Table = ({ b }) => html`<div class=${b.figures ? 'scroll-x' : ''}><table class=${`handbook-table${b.figures ? ' handbook-table--figures' : ''}`}><thead><tr>${b.head.map((h) => html`<th scope="col" key=${h}>${h}</th>`)}</tr></thead><tbody>${b.rows.map((r, i) => html`<tr key=${i}>${r.map((c, k) => (k ? html`<td key=${k} data-head=${b.head[k]}>${c}</td>` : html`<th scope="row" key=${k}>${c}</th>`))}</tr>`)}</tbody></table></div>`;
function Text({ s }) {
  if (s.facts) return html`<${Schedule}>${s.facts.map((f) => html`<${Row} key=${f.fact} title=${f.fact} sub=${f.detail} end=${html`<small>${isTrusted(f.confidence) ? 'Confirmed' : 'Not confirmed'}</small>`} />`)}<//>`;
  if (s.counts) return html`<div class="handbook-text"><${Schedule}>${s.counts.map(([name, n, href]) => html`<${Row} key=${name} title=${name} href=${href} end=${html`<span class="row__fig">${n}</span>`} />`)}<//>${parse(s.more).map((b, i) => html`<${Block} key=${i} b=${b} />`)}</div>`;
  return html`<div class="handbook-text">${[...(s.table ? [s.table] : parse(s.body)), ...parse(s.more)].map((b, i) => html`<${Block} key=${i} b=${b} />`)}</div>`;
}
const Lead = ({ s }) => html`${s.lede && !s.facts && html`<p class="handbook-lede">${s.lede}</p>`}`;
const Sure = ({ s }) => (s.confidence && !isTrusted(s.confidence) ? html`<p class="t-s t-2 handbook-sure">${howSureLong(s.confidence)}</p>` : null);
const Mark = ({ text, q }) => marked(text ?? '', q).map((x, i) => (x.on ? html`<mark key=${i}>${x.t}</mark>` : x.t));

function Contents({ d, q }) {
  const list = all(d); const [whole, setWhole] = useState(false); const at = list.find((s) => s.id === prefs.get(KEY)); const hits = q.q ? find(list, q.q) : null;
  useEffect(() => { if (!whole) return undefined; const done = () => setWhole(false); addEventListener('afterprint', done); const t = setTimeout(() => print(), 60); return () => { clearTimeout(t); removeEventListener('afterprint', done); }; }, [whole]);
  if (whole) return html`<div class="handbook-all">${contents(list).map((g) => html`<section key=${g.label}><p class="handbook-part">${g.label}</p>${g.items.map((s) => html`<article key=${s.id}><h2>${s.title}</h2><${Lead} s=${s} /><${Sure} s=${s} /><${Text} s=${s} /></article>`)}</section>`)}</div>`;
  return html`<div class="handbook-seek"><${Seek} label="Search the handbook" value=${q.q ?? ''} onInput=${(v) => setQuery({ q: v || null })} /></div>
    ${hits ? html`<${Section} title=${hits.length ? plural(hits.length, 'section') : 'Nothing found'}>${hits.length ? html`<${Schedule}>${hits.map(({ s, line }) => html`<${Row} key=${s.id} title=${html`<${Mark} text=${s.title} q=${q.q} />`} sub=${html`<${Mark} text=${line} q=${q.q} />`} href=${link('handbook', s.id)} />`)}<//>` : html`<p class="t-2">No section has all of those words.</p>`}<//>`
      : html`${at && html`<p class="handbook-on"><span class="t-2">You were reading</span><a href=${link('handbook', at.id)}>${at.title}</a></p>`}<nav class="handbook-parts" aria-label="Contents">${contents(list).map((g) => html`<${Section} key=${g.label} title=${g.label}><${Schedule}>${g.items.map((s) => html`<${Row} key=${s.id} title=${s.title} sub=${s.lede} href=${link('handbook', s.id)} />`)}<//><//>`)}</nav>
        <div class="flow handbook-print"><${Button} small onClick=${() => setWhole(true)}>Print the handbook's words<//><${Button} small href="#/projects?tab=print">Print the plans<//></div>`}`;
}

/** From the words to the thing itself. */
const Goes = ({ s, d }) => { const to = leadsTo(s, d); return to.length ? html`<${Section} title="Goes with"><${Schedule}>${to.map((x) => html`<${Row} key=${x.href + x.title} title=${x.title} sub=${x.sub} href=${x.href} />`)}<//><//>` : null; };

function Reading({ d, id }) {
  const list = all(d); const n = list.findIndex((s) => s.id === id); const s = list[n]; useEffect(() => { if (s) prefs.set(KEY, s.id); }, [s?.id]);
  useEffect(() => { const k = (e) => { if (e.target.closest?.('input, select, textarea, dialog') || e.metaKey || e.ctrlKey || e.altKey) return; const to = e.key === 'ArrowRight' ? list[n + 1] : e.key === 'ArrowLeft' ? list[n - 1] : null; if (to) go(link('handbook', to.id)); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [n]);
  if (!s) return html`<p class="empty">That section is not in this handbook.</p>`; const Turn = ({ to, back }) => (to ? html`<a class=${`handbook-turn${back ? ' handbook-turn--back' : ''}`} href=${link('handbook', to.id)} rel=${back ? 'prev' : 'next'}><small>${back ? 'Before' : 'Next'}</small><b>${to.title}</b></a>` : html`<span></span>`);
  return html`<div class="handbook-read"><nav class="handbook-side" aria-label="Contents">${contents(list).map((g) => html`<div key=${g.label}><p>${g.label}</p>${g.items.map((x) => html`<a key=${x.id} href=${link('handbook', x.id)} aria-current=${x.id === s.id ? 'page' : null}>${x.title}</a>`)}</div>`)}</nav>
    <article><${Lead} s=${s} /><${Sure} s=${s} /><${Text} s=${s} />${s.page_from ? html`<p class="t-s t-2 gap-t">${`Page ${s.page_from} of the printed plan`}</p>` : ''}<${Goes} s=${s} d=${d} />
      <nav class="handbook-turns" aria-label="Turn the page"><${Turn} to=${list[n - 1]} back=${true} /><${Turn} to=${list[n + 1]} /></nav></article></div>`;
}

export default function Handbook({ route }) {
  const id = route.rest[0]; const q = route.query;
  if (!id) return html`<${HousePage} title="Handbook" lede=${(d) => plural(all(d).length, 'section')}>${(d) => html`<${Contents} d=${d} q=${q} />`}<//>`;
  return html`<${HousePage} bare title=${(d) => all(d).find((s) => s.id === id)?.title ?? 'Not here'} acts=${html`<${Button} small href="#/handbook">Contents<//><${Button} small onClick=${() => print()}>Print<//>`}>${(d) => html`<${Reading} d=${d} id=${id} />`}<//>`;
}
