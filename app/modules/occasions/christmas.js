// christmas.js - the cards as a run of envelopes, the last posts, the
// presents and what they come to.
import { html, useState } from '../../vendor/ui.js';
import { Section, Schedule, Row, Button, Tick, Icon, Sheet, Figures, Figure, Switch, say as toast } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { setQuery } from '../../shell/router.js';
import { rows, patch, today } from '../../data/store.js';
import { gifts, viewer } from '../../data/mine.js';
import { CARD, nextCard, money, posting, season, got, stateWord, didWord } from './help.js';
import { DateLine, Presents, setCard, giftsOf, cash } from './parts.js';

const stateOf = (p, year) => rows('cards').find((c) => c.person_id === p.id && c.occasion === 'christmas' && c.year === year && c.status !== 'closed') ?? { state: 'to_write', from_them: false };
const Envelope = ({ state, front }) => html`<svg class="occasions-env" data-state=${state} viewBox="0 0 160 100" aria-hidden="true"><rect x="1" y="1" width="158" height="98" rx="2" class="occasions-env__edge" />${!front && html`<path d="M1 2 80 48 159 2" class="occasions-env__flap" />`}<rect x="128" y="9" width="22" height="27" class="occasions-env__stamp" />${state === 'posted' && html`<path d="M88 14c6-4 9 4 15 0s9 4 15 0M88 22c6-4 9 4 15 0s9 4 15 0M88 30c6-4 9 4 15 0s9 4 15 0" class="occasions-env__mark" /><path d="m133 23 4 4 8-9" class="occasions-env__tick" />`}</svg>`;

/** The envelope on top of the pile, big enough to copy an address from. */
function OnTop({ pile, year }) {
  const [at, setAt] = useState(0); if (!pile.length) return null; const p = pile[at % pile.length]; const c = stateOf(p, year); const n = nextCard(c.state); const last = stateOf(p, year - 1); const go = (d) => setAt((at + d + pile.length) % pile.length); const lines = (p.address ?? '').split(/,\s*/).filter(Boolean);
  return html`<div class="occasions-top"><div class="occasions-top__env"><${Envelope} state=${c.state} front /><div class="occasions-top__to"><b>${p.name}</b>${lines.length ? lines.map((l) => html`<span>${l}</span>`) : html`<span class="t-3">No address kept</span>`}</div></div>
    <div class="occasions-top__side"><div class="occasions-top__do"><${Button} icon="left" label="The one before" disabled=${pile.length < 2} onClick=${() => go(-1)} /><${Button} kind="main" icon="check" onClick=${() => { setCard({ person: p, occasion: 'christmas', year }, { state: n }, `${p.name}'s card: ${CARD[n].toLowerCase()}`); }}>${didWord(n)}<//><${Button} icon="right" label="The next one" disabled=${pile.length < 2} onClick=${() => go(1)} /></div>
    <p class="t-s t-2">${last.from_them ? 'They sent one last year. ' : ''}<button type="button" class="occasions-none" onClick=${() => setCard({ person: p, occasion: 'christmas', year }, { state: 'none' }, `${p.name}: no card this year`)}>No card this year</button></p></div></div>`;
}

function Cards({ year }) {
  const people = rows('people').filter((p) => p.card_list && p.status !== 'closed'); const got = people.filter((p) => stateOf(p, year).from_them).length; const sent = people.filter((p) => stateOf(p, year).state === 'posted').length; const wants = people.filter((p) => stateOf(p, year).state !== 'none'); const pile = wants.filter((p) => stateOf(p, year).state === 'to_write').concat(wants.filter((p) => stateOf(p, year).state === 'written'));
  const step = (p, s) => { const to = nextCard(s) ?? 'to_write'; setCard({ person: p, occasion: 'christmas', year }, { state: to }, `${p.name}'s card: ${CARD[to].toLowerCase()}`); };
  return html`<${Section} title="Cards" side=${`${sent} of ${wants.length} posted, ${got} came`}><${OnTop} pile=${pile} year=${year} />
    <ul class="occasions-run">${people.map((p) => { const c = stateOf(p, year); return html`<li key=${p.id}><button type="button" class="occasions-run__env" data-state=${c.state} onClick=${() => step(p, c.state)} aria-label=${`${p.name}: ${CARD[c.state].toLowerCase()}. Press for ${CARD[nextCard(c.state) ?? 'to_write'].toLowerCase()}`}><${Envelope} state=${c.state} /><span class="occasions-run__name">${p.name}</span></button><span class="occasions-run__in"><span class="t-s t-2">${CARD[c.state]}</span><span class="occasions-run__came t-s t-2" aria-hidden="true">Came</span><${Tick} on=${c.from_them} label=${`A card came from ${p.name}`} onChange=${(on) => setCard({ person: p, occasion: 'christmas', year }, { from_them: on }, on ? `One came from ${p.name}` : `None from ${p.name} yet`)} /></span></li>`; })}</ul><//>`;
}

/** Most of the year there is nothing to write. What helps is who sent
 *  one and who had one, while there is time to change the list. */
function LastCards({ year }) {
  const all = rows('people').filter((p) => p.status !== 'closed' && !p.trade && p.kind !== 'member').map((p) => { const c = stateOf(p, year); return { p, sent: c.state === 'posted', came: !!c.from_them }; }).filter((x) => x.sent || x.came || x.p.card_list); if (!all.length) return null;
  const word = (x) => (x.sent && x.came ? 'One each way' : x.sent ? 'We sent one, none came' : x.came ? 'One came, we sent none' : 'None either way');
  return html`<${Section} title=${`Cards, last Christmas`} side=${`${all.filter((x) => x.sent).length} sent, ${all.filter((x) => x.came).length} came`} note="Switched on, they get one next time."><${Schedule}>${all.map((x) => html`<${Row} key=${x.p.id} icon="mail" title=${x.p.name} sub=${word(x)} end=${html`<${Switch} on=${!!x.p.card_list} label=${`${x.p.name} on the card list`} onChange=${(on) => { const d = patch('people', x.p.id, { card_list: on }); toast(`${x.p.name} ${on ? 'on' : 'off'} the card list`, { undo: d.undo }); }} />`} />`)}<//><//>`;
}

function Gifts({ year, who, early }) {
  const people = rows('people').filter((p) => p.status !== 'closed' && !p.trade && p.presents !== false && (viewer() ? p.id !== viewer() : p.kind !== 'member') && (p.kind === 'member' || p.present_budget || giftsOf(p.id, 'christmas', year).length)); const open = people.find((p) => p.id === who); const mineNow = gifts().filter((g) => g.occasion === 'christmas' && g.year === year); const m = money(mineNow); const plan = people.reduce((a, p) => a + (p.present_budget ?? 0), 0);
  return html`<${Section} title="Presents" side=${early && !mineNow.length ? null : `${people.filter((p) => giftsOf(p.id, 'christmas', year).some(got)).length} of ${people.length} sorted`} note=${early ? 'Note an idea when you hear one.' : null}><${Schedule}>${people.map((p) => { const l = giftsOf(p.id, 'christmas', year); const s = l.reduce((a, g) => a + (g.price ?? 0), 0); return html`<${Row} key=${p.id} lead=${html`<${Icon} name=${l.length && l.every((g) => ['wrapped', 'given'].includes(g.state)) ? 'check' : 'gift'} class=${l.some(got) ? '' : 't-3'} />`} title=${p.name} sub=${l.length ? l.map((g) => `${g.idea}, ${stateWord(g.state).toLowerCase()}`).join('. ') : 'No idea yet'} onOpen=${() => setQuery({ who: p.id, tab: 'christmas' })} end=${(s > 0 || p.present_budget) && html`<span class="row__when">${s ? cash(s) : ''}${p.present_budget ? `${s ? ' of ' : ''}${cash(p.present_budget)}` : ''}</span>`} />`; })}<//>
    ${mineNow.length > 0 && html`<${Figures}><${Figure} label="Bought" value=${say.pounds(m.spent)} note=${plan > 0 ? `of about ${say.pounds(plan)} set aside` : null} /><${Figure} label="Still ideas" value=${`about ${say.pounds(m.ideas)}`} note=${m.unpriced ? `${m.unpriced} with no price` : null} /><//>`}
    ${open && html`<${Sheet} title=${`${open.name}, Christmas`} onClose=${() => setQuery({ who: null })}><${Presents} person=${open} occasion="christmas" year=${year} /><//>`}<//>`;
}

export function Christmas({ route }) {
  const t = today(); const year = season(t); const p = posting(year, t); const left = p.days.filter((d) => d.days >= 0); const day = `${year}-12-25`; const days = Math.round((Date.parse(day) - Date.parse(t)) / 864e5); const early = days > 100;
  return html`<div class="stack">${days >= 0 && html`<div><p class="occasions-when">${days === 0 ? 'Today' : days < 100 ? `${days} ${days === 1 ? 'day' : 'days'} to go` : `${say.weekday(day)} 25 Dec, ${say.inDays(days)}`}</p>
      ${!early && left.length > 0 && html`<${DateLine} stops=${[...left.map((d) => ({ label: d.label, on: d.on, days: d.days })), { label: 'Christmas', on: day, days, main: true }]} />`}
      ${early ? null : left.length > 0 ? html`<p class="t-s t-2">${p.sure ? `Royal Mail's last posting days for ${year}.` : `Royal Mail's last posting days, as they were in ${p.from}. The new ones come out in the autumn.`}</p>` : html`<p class="t-2">The last post has gone. Anything left goes by hand.</p>`}</div>`}
    <div class="cols cols--2">${early ? html`<${LastCards} year=${year - 1} />` : html`<${Cards} year=${year} />`}<${Gifts} year=${year} who=${route.query.who} early=${early} /></div></div>`;
}
