// Records: where is it, and when does it run out.
import { html, useState } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Seek, Empty, Icon, State, Button, styles } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { go, link } from '../../shell/router.js';
import { EditSheet, mayEdit } from '../../home/edit.js';
import { rows, today } from '../../data/store.js';
import { shared } from '../../data/mine.js';
import { runningOut, grouped, find, split, kindOf, left, SOON } from './help.js';
import { Record, Login, RecordRow } from './one.js';

await styles(import.meta.url);
const span = (n) => (n < 0 ? `${-n} ${n === -1 ? 'day' : 'days'} over` : n === 0 ? 'Today' : n === 1 ? '1 day' : n < 21 ? `${n} days` : `${Math.round(n / 7)} weeks`);

/** What is ending, each on the same ninety days so they compare. */
const Ending = ({ r }) => { const n = left(r, today()); const { name } = split(r.title); return html`<a class="records-end" href=${link('records', r.id)} data-over=${n < 0 ? 'true' : null}><span class="records-end__body"><b>${['warranty', 'manual'].includes(r.kind) ? `${name} ${kindOf(r).toLowerCase()}` : name}</b><small>${n < 0 ? 'Ended' : 'Until'} ${say.day(r.ends_on)}</small></span><span class="records-end__left">${span(n)}</span><span class="records-end__line" aria-hidden="true"><i style=${{ '--v': Math.min(1, Math.max(0, n / SOON)) }}></i></span></a>`; };

/** Which account, and where its password lives. Never the password. */
const LoginRow = ({ l }) => html`<${Row} icon="key" title=${l.service} href=${link('records', l.id)} sub=${[l.notes, l.where_kept ?? 'nobody has said where the password is'].filter(Boolean).join('. ')} end=${l.two_step === false ? html`<${State} is="attention">No second step<//>` : null} />`;

export default function Records({ route }) {
  const [q, setQ] = useState(''); const [adding, setAdding] = useState(null); const t = today(); const id = route.rest[0]; const all = rows('records').filter((r) => r.status === 'active'); const logins = !shared() ? rows('logins').filter((l) => l.status === 'active').sort((a, b) => a.service.localeCompare(b.service)) : [];
  const r = id && all.find((x) => x.id === id); if (r) return html`<${Record} r=${r} all=${all} />`; const l = id && logins.find((x) => x.id === id); if (l) return html`<${Login} l=${l} />`;
  const seek = html`<${Seek} value=${q} onInput=${setQ} label="Find a record" placeholder="Stopcock, boiler, bank" />`;
  if (q.trim()) { const a = find(all, q); const b = find(logins, q); return html`<${Page} title="Records">${seek}${a.length + b.length ? html`<div class="gap-t"><${Schedule} label="Found">${a.map((x) => html`<${RecordRow} key=${x.id} r=${x} />`)}${b.map((x) => html`<${LoginRow} key=${x.id} l=${x} />`)}<//></div>` : html`<div class="gap-t"><${Empty}>Nothing written down matches that.<//></div>`}<//>`; }
  const soon = runningOut(all, t); const rest = grouped(all.filter((x) => !soon.includes(x))); const two = logins.filter((x) => x.two_step).length;
  return html`<${Page} title="Records" acts=${mayEdit() && html`<${Button} icon="plus" onClick=${() => setAdding('records')}>Add<//>`}>${seek}
    ${soon.length > 0 && html`<${Section} title="Running out" class="gap-t" side=${`The next ${SOON} days`}><div class="records-ends">${soon.map((x) => html`<${Ending} key=${x.id} r=${x} />`)}</div><//>`}
    <div class="cols cols--2 records-rest"><div>${rest.map((g) => html`<${Section} key=${g.id} title=${g.title}><${Schedule}>${g.list.map((x) => html`<${RecordRow} key=${x.id} r=${x} />`)}<//><//>`)}</div>
      ${!shared() && html`<div><${Section} title="Logins" side=${html`<${Button} small icon="plus" onClick=${() => setAdding('logins')}>Add<//>`} note=${logins.length ? html`<span class="records-two"><${Icon} name="lock" />${two} of ${logins.length} have a second step</span>` : 'Which account, and where its password is kept. Never the password.'}><${Schedule}>${logins.map((x) => html`<${LoginRow} key=${x.id} l=${x} />`)}<//><//></div>`}</div>
    ${!all.length && !logins.length && html`<${Empty}>Nothing is written down yet.<//>`}
    ${adding && html`<${EditSheet} list=${adding} onClose=${() => setAdding(null)} onKept=${(x) => go(`/records/${x.id}`)} />`}<//>`;
}
