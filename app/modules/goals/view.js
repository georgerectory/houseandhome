// Goals: what this year is for. One line each, one tap to log today.
import { html, useState } from '../../vendor/ui.js';
import { Page, Section, Button, Tick, Icon, Empty, styles } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { link, go } from '../../shell/router.js';
import { rows, today } from '../../data/store.js';
import { goals, shared, viewer } from '../../data/mine.js';
import { tickGoal } from '../../home/acts.js';
import { EditSheet } from '../../home/edit.js';
import { progress, logsOf } from '../../domain/goals.js';
import { yearOf, sayGoal, KINDS, groupOf, finished } from './help.js';
import { YearLine, Months, GoalSheet, Paste, oneMore, flip } from './parts.js';

await styles(import.meta.url);
/** What a tap does depends on what sort of thing it is. */
function Act({ g, p, done, open }) {
  if (p.soon) return null;
  if (g.kind === 'avoid') return html`<span class="goals-days" aria-hidden="true">${p.line.split(' ')[0]}</span>`;
  if (g.kind === 'weekly') return html`<${Tick} on=${p.doneToday} label=${`${g.title}, today`} onChange=${() => tickGoal(g)} />`;
  if (g.kind === 'once') return html`<${Tick} on=${p.done} label=${g.title} onChange=${() => flip(g)} />`;
  return done ? html`<span class="goals-days"><${Icon} name="check" class="t-ok" /></span>` : html`<${Button} kind="quiet" icon="plus" label=${g.kind === 'count' ? `One more: ${g.title}` : `Add a number: ${g.title}`} onClick=${g.kind === 'count' ? () => oneMore(g) : open} />`;
}
function Line({ g, p, year, done }) {
  const open = () => go(link('goals', g.id).slice(1)); const on = done && logsOf(g, rows('goal_logs')).at(-1)?.on_date;
  return html`<li class="goals-row" data-done=${done ? 'true' : null} data-bare=${g.kind === 'once' && !done ? 'true' : null}><span class="goals-row__act"><${Act} g=${g} p=${p} done=${done} open=${open} /></span><span class="goals-row__body"><button type="button" class="goals-row__title" onClick=${open}>${g.kind === 'avoid' && !p.soon && html`<span class="sr">${p.line}: </span>`}${g.title}</button><span class="row__sub">${done && on ? `Done ${say.date(on)}` : sayGoal(g, p, rows('goal_logs'))}${!g.owner ? '. Both of us' : ''}</span></span><span class="goals-row__year"><${YearLine} goal=${g} year=${year} /></span></li>`;
}

export default function Goals({ route }) {
  const [paste, setPaste] = useState(false); const [adding, setAdding] = useState(false); const t = today(); const logs = rows('goal_logs'); const list = goals().sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0)).map((g) => ({ g, p: progress(g, logs, t) })); const year = yearOf(list.map((x) => x.g), t); const live = list.filter((x) => !finished(x.g, x.p)); const done = list.filter((x) => finished(x.g, x.p)); const open = list.find((x) => x.g.id === route.rest[0])?.g;
  const weekly = live.filter((x) => x.g.kind === 'weekly'); const kept = weekly.filter((x) => x.p.done).length; const said = [kept ? (kept === weekly.length ? 'Every weekly one full this week' : `${kept} of ${weekly.length} weekly ones full`) : null, done.length ? `${done.length} finished` : null].filter(Boolean).join('. ');
  const Group = ({ title, of, fin }) => of.length > 0 && html`<${Section} title=${title} side=${of.length}><ul class="goals-list">${of.map((x) => html`<${Line} key=${x.g.id} g=${x.g} p=${x.p} year=${year} done=${fin} />`)}</ul><//>`;
  return html`<${Page} title="Goals" lede=${said || null} acts=${viewer() && html`<${Button} icon="plus" onClick=${() => setAdding(true)}>Add<//><${Button} icon="copy" onClick=${() => setPaste(true)}>Paste a list<//>`}>
    ${!list.length ? html`<${Empty}>${viewer() ? 'Nothing yet. Paste a list, one to a line.' : shared() ? 'Goals are each person\'s own, so none are shown on this screen.' : 'Goals belong to a person, and this account is not joined to one yet. Tell Claude who you are.'}<//>` : html`<div class="goals-all"><p class="t-s t-2">Each line is the year. A bar is a week, green when it was full; a rising line is a figure on its way.</p><${Months} year=${year} />${KINDS.map((k) => Group({ title: k.title, of: live.filter((x) => groupOf(x.g) === k.id) }))}${Group({ title: 'Done', of: done, fin: true })}</div>`}
    ${open && html`<${GoalSheet} g=${open} year=${year} onClose=${() => go('/goals')} />`}${adding && html`<${EditSheet} list="goals" onClose=${() => setAdding(false)} />`}${paste && html`<${Paste} onClose=${() => setPaste(false)} />`}<//>`;
}
