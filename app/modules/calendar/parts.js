// parts.js - one line in the diary, wherever it is met, and the one box
// that puts things into it.
import { html, useState } from '../../vendor/ui.js';
import { Button, Icon, Row, Who, say as toast } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { link, setQuery } from '../../shell/router.js';
import { add, patch, rows, today } from '../../data/store.js';
import { me, person } from '../../data/session.js';
import { now } from '../../data/now.js';
import { addDays, clockLabel, daysBetween, dowOf, local } from '../../kernel/time.js';
import { busyWith, endOf, readLine, span, timesOf } from './sums.js';

const clockOf = (t) => clockLabel(Math.floor(local(t).minutes));
/** When, in words: Sat 16 Jan, 14:00 to 16:00. */
export function sayWhen(e, day = true) {
  const { from, to } = span(e); const n = daysBetween(from, to) + 1;
  if (e.all_day) return n > 1 ? `${say.day(from)} to ${say.day(to)}, ${n} days` : day ? `${say.day(from)}, all day` : 'All day';
  const at = `${clockOf(e.starts_at)}${e.ends_at ? ` to ${n > 1 ? `${say.day(to)} ` : ''}${clockOf(endOf(e))}` : ''}`; return day ? `${say.day(from)}, ${at}` : at;
}
export const isBins = (title) => /\bbins?\b/i.test(title);
const sure = (b) => ['quoted', 'confirmed', 'actual'].includes(b.confidence);
const money = (b) => (b.amount == null ? 'Not known' : `${sure(b) ? '' : 'about '}${say.pounds(b.amount)}`);

export function Item({ x, k }) {
  if (x.kind === 'event') {
    const { from, to } = span(x.e); const n = daysBetween(from, to) + 1; const sub = [n > 1 ? `Until ${to === k ? 'tonight' : say.near(to)}` : null, x.e.location, x.b && money(x.b)].filter(Boolean).join(', ');
    return html`<${Row} lead=${html`<span class="calendar-at">${isBins(x.title) ? html`<${Icon} name="bin" class="t-2" />` : x.e.all_day ? html`<${Icon} name="calendar" class="t-2" />` : from < k ? 'Now' : clockOf(x.e.starts_at)}</span>`} title=${x.title} sub=${sub || null} onOpen=${() => setQuery({ event: x.id })} end=${html`${(x.e.people ?? []).map(person).filter(Boolean).map((p) => html`<${Who} key=${p.id} person=${p} />`)}`} />`;
  }
  const [icon, href, sub, end] = x.kind === 'occasion' ? ['occasions', '#/occasions', null, x.o.turning && x.o.person?.kind !== 'member' ? `Turning ${x.o.turning}` : null] : x.kind === 'delivery' ? ['shopping', '#/shopping', [x.x.late ? 'Expected before today' : null, x.x.order.label].filter(Boolean).join('. ') || null, x.x.order.total ? say.pounds(x.x.order.total) : null] : x.kind === 'ends' ? ['records', link('records', x.id), x.x.record.kind === 'mot' ? null : `${x.x.record.kind[0].toUpperCase()}${x.x.record.kind.slice(1)}`, null] : x.kind === 'dinner' ? ['recipes', x.d.recipe ? link('recipes', x.d.recipe.id) : '#/recipes', x.d.meal.cook ? `${person(x.d.meal.cook)?.name ?? 'Somebody'} cooking` : null, 'Dinner'] : x.kind === 'bill' ? ['bills', '#/bills', null, money(x.b)] : ['chores', `#/chores?job=${x.id}`, null, say.minutes(x.c.minutes)];
  return html`<${Row} lead=${html`<span class="calendar-at"><${Icon} name=${icon} class="t-2" /></span>`} title=${x.title} sub=${sub} href=${href} end=${end && html`<small>${end}</small>`} />`;
}

/** Put something in, say so, and leave a way back. */
export function putIn(row) { const d = add('events', { people: me.value ? [me.value.id] : [], ...row }); toast(`${row.title}: ${say.near(span(row).from)}${row.all_day ? '' : ` ${clockOf(row.starts_at)}`}`, { undo: d.undo }); return d.row; }
export function change(e, changes, text) { const d = patch('events', e.id, changes); toast(text, { undo: d.undo }); }

/** One line of plain words. With no day in it, it asks which. */
export function Quick({ day = null, label = 'Put something in', placeholder, done }) {
  const [q, set] = useState(''); const k = today(); const at = local(now()).minutes; const r = readLine(q, { today: k, day, at }); const sat = addDays(k, ((6 - dowOf(k) + 7) % 7) || 7);
  const keep = (x) => { putIn({ title: x.title, ...timesOf(x) }); set(''); done?.(x.key); }; const also = r && !r.need ? busyWith(rows('events'), r.key) : [];
  return html`<form class="calendar-add" onSubmit=${(e) => { e.preventDefault(); if (r && !r.need) keep(r); }}><label class="seek"><${Icon} name="plus" class="t-2" /><span class="sr">${label}</span><input value=${q} onInput=${(e) => set(e.target.value)} placeholder=${placeholder} enterkeyhint="done" autocomplete="off" autocapitalize="sentences" /></label>
    ${r && html`<div class="calendar-add__is">${r.need ? html`<span class="grow">Which day?</span>${[...new Map([[k, 'Today'], [addDays(k, 1), 'Tomorrow'], [sat, 'Saturday']])].map(([key, l]) => html`<${Button} small key=${key} onClick=${() => keep({ ...r, key })}>${l}<//>`)}` : html`<span class="grow"><b>${r.title}</b><small>${sayWhen(timesOf(r))}</small>${also.length > 0 && html`<small>Also that day: ${also.join(', ')}</small>`}</span><${Button} kind="main" onClick=${() => keep(r)}>Put it in<//>`}</div>`}</form>`;
}
