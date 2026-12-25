// year.js - twelve months as one dimension line. A day that is taken is
// line; a clear day is a gap. Long gaps say how many days they are.
import { html } from '../../vendor/ui.js';
import { MONTHS } from '../../shell/words.js';

const bar = (list) => list.map((b) => `M${b.from} 0H${b.to}`).join('');
export function Year({ months, chosen, onMonth }) {
  return html`<div class="calendar-year" role="group" aria-label="The year ahead">${[months.slice(0, 6), months.slice(6)].map((half, h) => html`<div class="calendar-year__half" key=${h}>${half.map((m) => { const name = MONTHS[+m.id.slice(5) - 1]; const jan = m.id.endsWith('-01') && h + months.indexOf(m) > 0; return html`<button type="button" key=${m.id} class="calendar-year__m" style=${{ '--d': m.days }} aria-pressed=${chosen === m.id ? 'true' : 'false'} aria-label=${`${name} ${m.id.slice(0, 4)}, ${m.clear} clear days`} onClick=${() => onMonth(m.id)}>
    <span class="calendar-year__runs">${m.runs.map((r) => html`<b key=${r.at} style=${{ '--x': r.at }}>${r.n}</b>`)}</span>
    <span class="calendar-year__line"><svg viewBox=${`0 -1 ${m.days} 2`} preserveAspectRatio="none" aria-hidden="true"><path class="is-gone" d=${bar(m.bars.filter((b) => b.is === 'gone'))} /><path d=${bar(m.bars.filter((b) => b.is === 'taken'))} /></svg>${m.today !== null && html`<i style=${{ '--x': (m.today + 0.5) / m.days }}></i>`}</span>
    <span class="calendar-year__name">${name.slice(0, 3)}${jan ? html`<small> ${m.id.slice(0, 4)}</small>` : ''}</span></button>`; })}</div>`)}</div>`;
}
