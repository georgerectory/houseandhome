// Moving in: what to find out about a new home, what matters now first,
// and what comes round once it is all known.
//
// Where the reader is stands in the address: ?open (one thing) and ?group
// (a stretch unfolded). moving/emergency is the page for a bad day.
import { html } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, Icon, Segmented, styles, say as toast } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { setQuery } from '../../shell/router.js';
import { shared } from '../../data/mine.js';
import { today } from '../../data/store.js';
import { moving, isOpen, mark } from '../../home/moving.js';
import { pretend } from '../../home/runtime.js';
import { FITS, KEYS_DAY, comesRound, fit, fitKey, hardDates } from '../../domain/moving.js';
import { daysBetween } from '../../kernel/time.js';
import { Thing, KeysDay, Line } from './thing.js';
import { Emergency } from './emergency.js';

await styles(import.meta.url);
const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const count = (g) => (!g.known ? `${g.of} things` : g.known === g.of ? 'All known' : `${g.known} of ${g.of} known`);
const things = (g, q) => html`<${Schedule}>${g.list.map((t) => html`<${Thing} key=${t.key} t=${t} open=${q.open === t.key} />`)}<//>`;

/** A stretch folded to one line, and how much of it is known. */
function Fold({ g, q }) {
  const on = q.group === g.id || (!q.group && g.list.some((t) => t.key === q.open));
  return html`<div class="moving-fold" data-open=${on ? 'true' : null}><h3><button type="button" class="moving-fold__top" id=${`moving-${g.id}`} aria-expanded=${on ? 'true' : 'false'} onClick=${() => setQuery({ group: on ? null : g.id, open: null })}><${Icon} name="right" /><b>${g.title}</b><span>${count(g)}</span></button></h3>${on && things(g, q)}</div>`;
}

/** One answer each, so that a "no" takes all that hangs on it away. */
function Here({ m, open }) {
  const list = Object.entries(FITS).filter(([, f]) => !f.of || fit(m.a, f.of) !== false).map(([id, f]) => ({ id, is: f.is, v: fit(m.a, id) })); const ask = list.filter((x) => x.v === null).length;
  const put = (id, was, v) => { const d = mark(fitKey(id), v === was ? 'open' : v ? 'done' : 'not_ours'); toast(`${FITS[id].is}: ${v === was ? 'not said' : v ? 'yes' : 'no'}`, { undo: d.undo }); };
  return html`<${Line} id="here" title="What there is here" sub=${ask ? 'Each no takes things off the list' : null} known=${!ask} end=${ask ? null : 'All said'} open=${open} onOpen=${() => setQuery({ open: open ? null : 'here' })}><div class="moving-parts">${list.map((x) => html`<div class="moving-part" key=${x.id}><b>${x.is}</b><${Segmented} label=${x.is} value=${x.v === null ? null : x.v ? 'yes' : 'no'} onChange=${(v) => put(x.id, x.v, v === 'yes')} options=${[{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }]} /></div>`)}</div><//>`;
}

/** Last days still to come, for as long as any of them is. */
function Dates({ list }) {
  if (!list.length) return null;
  return html`<${Section} title="Dates that will not wait"><${Schedule}>${list.map((t) => { const n = daysBetween(today(), t.last); return html`<${Row} key=${t.key} title=${t.name ?? t.title} sub=${n < 0 ? 'It has passed, and is still worth asking about' : say.inDays(n).replace(/^./, (c) => c.toUpperCase())} href=${`#/moving?open=${t.key}`} end=${say.date(t.last)} />`; })}<//><//>`;
}

/** What has been said not to be here, and the way back. */
function Off({ m, on }) {
  const no = Object.keys(FITS).filter((id) => m.a.setup.some((s) => s.key === fitKey(id) && s.state === 'not_ours')); const one = m.all.filter((t) => t.by?.state === 'not_ours'); const n = no.length + one.length; if (!n) return null;
  const back = (key, title) => { const d = mark(key, 'open'); toast(`${title}: back on the list`, { undo: d.undo }); };
  return html`<div class="moving-fold" data-open=${on ? 'true' : null}><h3><button type="button" class="moving-fold__top" id="moving-off" aria-expanded=${on ? 'true' : 'false'} onClick=${() => setQuery({ group: on ? null : 'off', open: null })}><${Icon} name="right" /><b>Not ours</b><span>${n}</span></button></h3>${on && html`<${Schedule}>${[...no.map((id) => [fitKey(id), FITS[id].no]), ...one.map((t) => [t.key, t.title])].map(([key, title]) => html`<${Row} key=${key} title=${title} end=${html`<${Button} small label=${`Put back: ${title}`} onClick=${() => back(key, title)}>Put back<//>`} />`)}<//>`}</div>`;
}

const lede = (m, n) => {
  if (!m.keys) return m.now.id === 'evening' && n ? `${NUMBER[n] ?? n} ${n === 1 ? 'thing' : 'things'} before the first night, in any order.${pretend.value ? ' They hold for where you live now as well.' : ''}` : `In any order, and nothing is asked twice.${pretend.value ? ' Much of it holds for where you live now as well.' : ''}`;
  const d = daysBetween(m.keys, today()); if (d < 0) return `The keys are yours ${say.inDays(-d)}.`; if (d === 0) return 'The keys are yours today. These come before the boxes.'; return m.now.id === 'round' && !m.left ? 'Everything here is known. This is what comes round.' : m.now.id === 'round' || d > 183 ? `Here since ${say.date(m.keys, true)}.` : `Day ${d + 1} here.`;
};

export default function Moving({ route }) {
  if (route.rest[0] === 'emergency') return html`<${Emergency} />`; if (shared()) return html`<${Emergency} wall />`;
  const m = moving(); const q = route.query; const { now } = m; const left = now.list.filter(isOpen); const quiet = now.id === 'round'; const app = m.groups.find((g) => g.id === 'app'); const last = hardDates(m.all, today());
  const round = comesRound(m.all, m.a); const dates = quiet ? [...round, ...last.filter((t) => !round.some((r) => r.key === t.key)).map((t) => ({ ...t, on: t.last }))].filter((t) => t.on).sort((a, b) => (a.on < b.on ? -1 : 1)) : [];
  const rest = m.groups.filter((g) => g.id !== now.id && g.id !== 'app' && g.of); const small = quiet ? now.list.filter((t) => !dates.some((d) => d.key === t.key)) : [];
  return html`<${Page} title="Moving in" lede=${lede({ ...m, left: m.groups.some((g) => g.id !== 'before' && g.known < g.of) }, left.length)} acts=${html`<${Button} icon="alert" href="#/moving/emergency">Emergencies<//>`}><div class="cols cols--2 moving">
    <div>${!m.keys && html`<div class="moving-day"><${KeysDay} m=${m} open=${q.open === KEYS_DAY} /></div>`}
      <${Section} title=${now.title} side=${now.known > 0 && !quiet ? count(now) : null}>${quiet ? html`<${Schedule}>${dates.map((t) => html`<${Thing} key=${t.key} t=${t} on=${t.on} open=${q.open === t.key} />`)}${small.map((t) => html`<${Thing} key=${t.key} t=${t} open=${q.open === t.key} />`)}<//>` : things(now, q)}<//></div>
    <div>${!quiet && html`<${Dates} list=${last} />`}
      <${Section} title=${quiet ? 'What is written down' : 'When there is time'}><div class="moving-folds">${rest.map((g) => html`<${Fold} key=${g.id} g=${g} q=${q} />`)}<${Fold} g=${app} q=${q} /><${Off} m=${m} on=${q.group === 'off'} /></div>
        <div class="moving-foot"><${Here} m=${m} open=${q.open === 'here'} />${m.keys && html`<${KeysDay} m=${m} open=${q.open === KEYS_DAY} />`}</div><//></div></div><//>`;
}
