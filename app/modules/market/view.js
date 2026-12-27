// Second-hand: find the kind of thing, see what a good one looks like
// and what to pay. Read only: a find, a price and a check are written in
// conversation. What is typed here stays on this device.
import { html, useMemo } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Seek, Blank, Button, Figures, Figure, Note, styles } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { usePlans, loadPlans } from '../../data/plans.js';
import { today } from '../../data/store.js';
import { plural } from '../../home/plans/which-house.js';
import { TYPES, WHEN, WHO, about, model, pounds, seek } from './help.js';
import { Drawn } from './drawn.js';
import { Look, FindRow, Unknown, at } from './look.js';
import { Beside, MORE, Names } from './more.js';

await styles(import.meta.url);
const HOUSE = { none: 'No house yet, so big things are only watched.', exchanged: 'Contracts have exchanged, so big things can be bought. What is fitted to the house waits for the move.' };
const TITLE = 'Second-hand'; const first = () => (innerWidth < 700 ? 6 : 10);

/** One kind of thing, standing on the floor. Coloured in once we have it. */
function Kind({ k }) {
  const state = k.standing === 'have' ? 'Got it' : k.standing === 'none' ? 'None wanted' : k.fallbackDue ? 'Waited long enough' : k.standing === 'early' ? 'Too early to buy' : `${WHEN[k.tier]}${k.left > 1 ? `, ${k.left} to find` : ''}`;
  return html`<a class="market-kind" href=${at(k)} data-standing=${k.standing}><${Drawn} kind=${k} have=${Number(k.bought_qty) > 0} /><b>${k.name}</b><span>${k.price_good == null ? 'No price yet' : `${about(k, k.price_good).replace(/^a/, 'A')} or less`}</span><small>${state}</small></a>`;
}

function Kinds({ m, q }) {
  const all = q.all === '1'; const types = [...new Set(m.kinds.map((k) => k.category))]; const type = types.includes(q.type) ? q.type : null; const list = type ? m.kinds.filter((k) => k.category === type) : m.kinds; const show = type || all ? list : list.slice(0, first());
  return html`<${Section} title="What to look for" side="In the order it is wanted">
    ${m.kinds.length > 12 && html`<div class="market-types" role="group" aria-label="Only show">${types.map((t) => html`<button type="button" class="chip" key=${t} aria-pressed=${t === type ? 'true' : 'false'} onClick=${() => setQuery({ type: t === type ? null : t })}>${TYPES[t] ?? 'Other'}</button>`)}</div>`}
    ${!list.length ? html`<p class="empty">Nothing is on the list yet.</p>` : html`<div class="market-kinds">${show.map((k) => html`<${Kind} key=${k.id} k=${k} />`)}</div>`}
    ${!type && list.length > first() && html`<div class="gap-t"><${Button} icon=${all ? 'up' : 'down'} onClick=${() => setQuery({ all: all ? null : '1' })}>${all ? 'Fewer' : `All ${list.length}`}<//></div>`}<//>`;
}

/** Wanted from the first night, and not found in the time allowed. */
const Waited = ({ m }) => (m.due.length ? html`<${Section} title="Waited long enough" note="Do this instead, and keep looking for the real one."><${Schedule} label="Waited long enough">${m.due.map((k) => html`<${Row} key=${k.id} lead=${html`<${Drawn} kind=${k} small />`} title=${k.name} sub=${k.fallback} href=${at(k)} end=${html`<small class="nowrap">${plural(k.weeks, 'week')}</small>`} />`)}<//><//>` : null);

/** Come from one line on the buying list: what is wanted for it. */
const ForLine = ({ m, id }) => { const list = m.kinds.filter((k) => k.work_item_id === id); return list.length ? html`<${Section} title=${`For ${list[0].list_title ?? 'the buying list'}`} side=${html`<a href=${`#/buying/${encodeURIComponent(id)}`}>On the buying list</a>`}><div class="market-kinds">${list.map((k) => html`<${Kind} key=${k.id} k=${k} />`)}</div><//>` : null; };

function Finds({ m }) {
  if (!m.live.length) return html`<${Section} title="Finds"><p class="empty">Nothing in play. Send Claude a photo or a link.</p><//>`;
  const who = Object.keys(WHO).map((id) => ({ id, list: m.live.filter((f) => f.waits.who === id) })).filter((g) => g.list.length);
  return html`<${Section} title="Finds" side=${`${m.live.length} in play`}>${who.map((g) => html`<div class="market-who" key=${g.id}><h3>${WHO[g.id]}</h3><${Schedule} label=${WHO[g.id]}>${g.list.map((f) => html`<${FindRow} key=${f.id} f=${f} />`)}<//></div>`)}<//>`;
}

function Plan({ m }) {
  const x = m.money;
  return html`<${Section} title="The plan" side=${html`<a href="#/market/plan">The sums</a>`}><${Figures} across=${2}><${Figure} label="Spent" value=${pounds(x.spent)} note=${x.paid ? `${plural(x.paid, 'thing')}, and the fetching` : 'nothing bought yet'} /><${Figure} label="Still to find" value=${`${x.sure ? '' : 'about '}${pounds(x.left)}`} note=${x.sure ? 'at the good price' : `${Math.round(x.guess * 100)}% of the list is priced by estimate`} /><//><${Beside} m=${m} /><//>`;
}

function Found({ m, q }) {
  const r = seek(q, m); const none = !r.kinds.length && !r.makers.length && !r.finds.length;
  return html`<div class="market-found">${none && html`<p class="empty">Not on the list. Send Claude a photo and it will say what it is.</p>`}${r.kinds.length > 0 && html`<div class="market-kinds">${r.kinds.map((k) => html`<${Kind} key=${k.id} k=${k} />`)}</div>`}
    ${r.finds.length > 0 && html`<${Section} title="Finds"><${Schedule} label="Finds">${r.finds.map((f) => html`<${FindRow} key=${f.id} f=${f} />`)}<//><//>`}${r.makers.length > 0 && html`<${Section} title="Makers"><${Names} list=${r.makers} /><//>`}</div>`;
}

function Front({ m, q }) {
  const s = q.q ?? ''; const behind = Object.entries(MORE).filter(([id]) => id !== 'plan');
  if (!m.kinds.length && !m.finds.length) return html`<${Page} title=${TITLE}><${Blank} icon="marketplace" title="Is it any good, and what should it cost?" ask="Here is something I have seen for sale: [a link or a photograph]. Is it any good, and what should I offer?">What to look for second-hand, what to check when you are standing in front of it, and the most to pay.<//><//>`;
  return html`<${Page} title=${TITLE}><${Seek} value=${s} label="What are you looking at?" onInput=${(v) => setQuery({ q: v })} />
    ${HOUSE[m.state] && !s.trim() && html`<p class="market-house t-2">${HOUSE[m.state]}</p>`}
    ${s.trim() ? html`<${Found} m=${m} q=${s} />` : html`${q.for && html`<${ForLine} m=${m} id=${q.for} />`}<div class="cols cols--main market-front"><div><${Waited} m=${m} /><${Kinds} m=${m} q=${q} /></div><div><${Finds} m=${m} /></div></div><div class="cols cols--main"><div><${Plan} m=${m} /></div><div><${Section} title="Behind it"><${Schedule} label="Behind it">${behind.map(([id, x]) => html`<${Row} key=${id} icon=${x.icon} title=${x.title} sub=${x.line(m)} href=${`#/market/${id}`} />`)}<//><//></div></div>`}<//>`;
}

export default function Market({ route }) {
  const { data, error, busy } = usePlans('market'); const m = useMemo(() => (data ? model(data, today()) : null), [data]); const [a, b] = route.rest;
  if (error) return html`<${Page} title=${TITLE}><${Note} kind="alarm" title="Could not read the list" act=${html`<${Button} onClick=${() => loadPlans('market', { again: true })}>Try again<//>`}>${error}<//><//>`;
  if (!m) return html`<${Page} title=${TITLE}><div class="wait" role="status">${busy ? 'Reading the list' : ''}</div><//>`;
  if (!a) return html`<${Front} m=${m} q=${route.query} />`; const Extra = MORE[a]?.View; if (Extra) return html`<${Extra} m=${m} />`;
  const find = a === 'find' ? m.finds.find((f) => f.id === b) : null; const kind = find ? find.kind : m.kinds.find((k) => k.key === a);
  if (find && !kind) return html`<${Unknown} f=${find} />`; if (!kind) return html`<${Page} title=${TITLE}><p class="empty">That is not on the list. <a href="#/market">See the list</a></p><//>`;
  return html`<${Look} key=${find?.id ?? kind.key} kind=${kind} find=${find} m=${m} />`;
}
