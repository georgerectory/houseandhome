// lists-to-tick.js - checklists, by the stage they belong to. A tick is
// for the day itself and stays on this device: the written list does not
// change until somebody says so.
import { html, useState } from '../../vendor/ui.js';
import { Section, Tick, Button, Segmented, say as toast } from '../../ui/kit.js';
import { setQuery, route } from '../../shell/router.js';
import * as prefs from '../../data/prefs.js';
import { parseDetails, itemsOf, tierOf, TIER_LABEL } from '../../engine/checklist.js';
import { isChecklist, nice } from '../../home/plans/plan.js';

const KEY = 'hh-ticks'; const read = () => { try { return new Set(JSON.parse(prefs.get(KEY) ?? '[]')); } catch { return new Set(); } }; const write = (s) => prefs.set(KEY, s.size ? JSON.stringify([...s]) : null);
const keyOf = (item, text) => `${item.id}:${text}`;

/** The body of a job or a list: headings, notes, and boxes to tick. */
export function Details({ item }) {
  const [ticks, set] = useState(read); // Every list on the page writes to the one place, so each starts from it.
  const flip = (k) => { const turn = () => { const next = read(); if (next.has(k)) next.delete(k); else next.add(k); set(next); write(next); }; turn(); return turn; };
  return html`<div class="projects-details">${parseDetails(item.details).map((b, n) => (b.kind === 'heading' ? html`<h3 key=${n}>${b.text}</h3>` : b.kind === 'note' ? html`<p key=${n} class="t-2">${b.text}</p>` : html`<ul key=${n}>${b.items.map((x) => { const k = keyOf(item, x.text); const on = x.done || ticks.has(k); return html`<li key=${k} data-done=${on ? 'true' : null}><${Tick} on=${on} label=${x.text} onChange=${() => (x.done ? toast('Written down as done already') : flip(k))} /><span>${x.text}</span></li>`; })}</ul>`))}</div>`;
}
const ORDER = Object.keys(TIER_LABEL);
export function Checklists({ d }) {
  const lists = d.items.filter((i) => isChecklist(i) && i.status !== 'dropped').sort((a, b) => (a.sort_order ?? 100) - (b.sort_order ?? 100)); const stages = [...new Set(lists.flatMap((i) => (i.tags ?? []).filter((t) => !t.includes(':'))))]; const at = stages.includes(route.value.query.stage) ? route.value.query.stage : stages[0]; const [, again] = useState(0);
  const mine = lists.filter((i) => !at || (i.tags ?? []).includes(at)); const ticks = read(); const left = mine.reduce((n, i) => n + itemsOf(i.details).filter((x) => !x.done && !ticks.has(keyOf(i, x.text))).length, 0); const some = mine.some((i) => itemsOf(i.details).some((x) => ticks.has(keyOf(i, x.text))));
  const clear = () => { const was = read(); const next = new Set([...was].filter((k) => !mine.some((i) => k.startsWith(`${i.id}:`)))); write(next); again((x) => x + 1); toast('Ticks cleared', { undo: () => { write(was); again((x) => x + 1); } }); };
  return html`<div class="apart projects-how">${stages.length > 1 ? html`<${Segmented} label="Stage" value=${at} options=${stages.map((s) => ({ id: s, label: nice(s) }))} onChange=${(v) => setQuery({ stage: v })} />` : html`<b>${nice(at ?? 'Lists')}</b>`}<span class="flow">${some && html`<${Button} small kind="quiet" onClick=${clear}>Clear ticks<//>`}<${Button} small onClick=${() => print()}>Print<//></span></div>
    <div class="cols cols--2" key=${`${at}${left}${some}`}>${[...mine].sort((a, b) => rank(a) - rank(b)).map((i) => html`<${Section} key=${i.id} title=${i.title} side=${TIER_LABEL[tierOf(i)] ?? null} note=${i.summary}><${Details} item=${i} /><//>`)}</div>`;
}
const rank = (i) => { const n = ORDER.indexOf(tierOf(i)); return n < 0 ? 99 : n; };
