// month.js - one month, Monday first. The line under a day is broken
// where the day is clear, the same as in the year.
import { html, useRef } from '../../vendor/ui.js';
import { Button, Icon, Section } from '../../ui/kit.js';
import { say, MONTHS } from '../../shell/words.js';
import { addDays } from '../../kernel/time.js';
import { onDay } from '../../domain/dates.js';
import { otherMonth, weeks } from './sums.js';

export function Month({ id, today, chosen, events, occasions, clear, onDay: pick, onMonth, children }) {
  const box = useRef(null); const free = new Set(clear.map((d) => d.key)); const name = `${MONTHS[+id.slice(5) - 1]} ${id.slice(0, 4)}`; const home = chosen.startsWith(id) ? chosen : `${id}-01`;
  const step = (e, k) => { const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!by) return; e.preventDefault(); const to = addDays(k, by); pick(to); requestAnimationFrame(() => box.current?.querySelector(`[data-k="${to}"]`)?.focus()); };
  return html`<${Section} title=${name} side=${html`<${Button} icon="left" label="The month before" onClick=${() => onMonth(otherMonth(id, -1))} /><${Button} icon="right" label="The month after" onClick=${() => onMonth(otherMonth(id, 1))} />`}><div class="calendar-month"><div class="calendar-grid" ref=${box}>${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => html`<span class="calendar-grid__dow" key=${d}>${d}</span>`)}${weeks(id).flat().map((k) => { const list = onDay(events, k); const days = occasions.filter((o) => o.on === k); const all = [...days.map((o) => ({ t: o.title, gift: true })), ...list.map((e) => ({ t: e.title }))]; return html`<button type="button" key=${k} data-k=${k} class="calendar-day" data-out=${k.startsWith(id) ? null : ''} data-past=${k < today ? '' : null} data-today=${k === today ? '' : null} data-clear=${free.has(k) ? '' : null} tabindex=${k === home ? 0 : -1} aria-pressed=${k === chosen ? 'true' : 'false'} aria-label=${`${say.weekday(k)} ${say.date(k)}${free.has(k) ? ', clear' : ''}${all.length ? `: ${all.map((x) => x.t).join(', ')}` : ''}`} onClick=${() => pick(k)} onKeyDown=${(e) => step(e, k)}>
      <span class="calendar-day__n">${+k.slice(8)}</span><span class="calendar-day__marks">${all.slice(0, 3).map((x, i) => (x.gift ? html`<${Icon} key=${i} name="occasions" />` : html`<i key=${i}></i>`))}</span><span class="calendar-day__names">${all.slice(0, 2).map((x, i) => html`<span key=${i}>${x.t}</span>`)}</span></button>`; })}</div></div><p class="calendar-key"><i data-full></i>Something in<i></i>Clear</p>${children}<//>`;
}
