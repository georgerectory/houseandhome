// parts.js - the pieces the house-finding pages share: a house drawn from
// what its listing says, a price on a line, a run in to a sale, the
// what-ifs, and words copied for Claude.
import { html, signal, useEffect, useRef, useState } from '../../vendor/ui.js';
import { Button, Sheet, Segmented, Range, say as toast } from '../../ui/kit.js';
import { setQuery, link } from '../../shell/router.js';
import { CONTROLS, GROUPS, showValue, formatValue, parseValue } from '../../engine/road-ahead/page/state.js';
import { scenarioMessage } from '../../engine/road-ahead/page/message.js';
import { k, gap, day, plural, sketchOf, whatIfs, noWhatIfs, queryFor, restsOn } from './help.js';

/** A link inside this screen, taking any what-ifs with it. */
export const to = (query, path, more) => { const q = [whatIfs(query), more && new URLSearchParams(more).toString()].filter(Boolean).join('&'); return `${path ? link('road', path) : '#/road'}${q ? `?${q}` : ''}`; };

/** Things said in a line, each a link to where it lives. */
export const Links = ({ q, list }) => list.map((l, i) => html`${i ? '; ' : ''}${l.path || l.more ? html`<a href=${to(q, l.path, l.more)}>${l.text}</a>` : l.text}`);
/** The one thing a link came for: on the screen, near its top. */
export function At({ on, children }) { const ref = useRef(null); useEffect(() => { if (on) ref.current.scrollIntoView({ block: 'start' }); }, [on]); return html`<div class="road-at" ref=${ref}>${children}</div>`; }

/** How wide a box is, so words are put only where they fit. */
export function useWide() { const ref = useRef(null); const [w, set] = useState(0); useEffect(() => { const o = new ResizeObserver(([e]) => set(Math.round(e.contentRect.width))); o.observe(ref.current); return () => o.disconnect(); }, []); return [ref, w]; }

// --- A house, drawn ----------------------------------------------------
const box = (x, y, w, h, c) => html`<rect x=${x} y=${y} width=${w} height=${h} class=${c} />`;
const spread = (n, a, b, w) => Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 0.5)) / n - w / 2);
/** Not a picture of the house. Its kind and its bedrooms come from the
 *  listing, and what the listing does not say is dashed. */
export function Sketch({ row, small }) {
  const { kind, windows } = sketchOf(row); const n = windows ?? 2; const un = windows === null ? 'road-sketch__un' : ''; const tops = (a, b, y) => { const w = Math.min(9, (b - a) / n - 3); return spread(n, a, b, w).map((x) => box(x, y, w, 8, un)); };
  const shape = {
    own: () => html`<path class="road-sketch__roof" d="M20 37 35 18H85L100 37Z" />${box(77, 11, 6, 7)}${box(25, 37, 70, 33)}${tops(28, 92, 42)}${box(33, 56, 12, 8)}${box(75, 56, 12, 8)}${box(56, 55, 8, 15)}`,
    low: () => html`<path class="road-sketch__roof" d="M10 49 28 31H92L110 49Z" />${box(80, 24, 6, 7)}${box(15, 49, 90, 21)}${tops(19, 53, 55)}${box(56, 54, 8, 16)}${box(72, 55, 24, 9)}`,
    semi: () => html`<path class="road-sketch__roof" d="M10 37 25 18H60V37Z" /><path class="road-sketch__next" d="M60 18H95L110 37H60M105 37V70H60M68 42h9v8h-9zM88 42h9v8h-9zM84 56h12v8H84zM66 55h8v15" />${box(56, 11, 8, 7)}${box(15, 37, 45, 33)}${tops(17, 58, 42)}${box(20, 56, 14, 8)}${box(46, 55, 8, 15)}`,
    row: () => html`<path class="road-sketch__next" d="M4 24H42M78 24h38M4 38h38M78 38h38M4 70V24M116 70V24M12 44h9v8h-9zM28 44h9v8h-9zM84 44h9v8h-9zM100 44h9v8h-9z" /><path class="road-sketch__roof" d="M42 24H78V38H42Z" />${box(70, 17, 6, 7)}${box(42, 38, 36, 32)}${tops(43, 77, 43)}${box(46, 56, 12, 8)}${box(65, 55, 8, 15)}`,
    barn: () => html`<path class="road-sketch__roof" d="M28 40 60 13 92 40Z" />${box(33, 40, 54, 30)}<path d="M50 70V46H70V70M60 46V70" />${spread(Math.min(4, n), 34, 86, 4).filter((x) => x < 45 || x > 71).map((x) => box(x, 48, 4, 10, un))}`,
    flat: () => html`<path class="road-sketch__next" d="M36 12H84V70H36ZM36 26.500H84M36 55.500H84M42 16h7v7h-7zM56.500 16h7v7h-7zM71 16h7v7h-7z" /><path class="road-sketch__roof" d="M36 26.500H84V55.500H36Z" />${tops(38, 82, 36)}`,
    unknown: () => html`<path class="road-sketch__un" d="M20 37 35 18H85L100 37M25 37V70M95 37V70" />`,
  }[kind];
  return html`<svg class=${`road-sketch ${small ? 'road-sketch--small' : ''}`} viewBox="0 0 120 74" aria-hidden="true"><path class="road-sketch__ground" d="M2 70H118" />${shape()}</svg>`;
}

// --- A price on a line -------------------------------------------------
/** Guide or asking, what it will likely go for, and the most to pay, on a
 *  scale shared with the houses round it. */
export function PriceLine({ p, scale }) {
  if (!scale) return null; const at = (v) => (v === null || v === undefined ? null : scale.at(v)); const both = p.likely !== null && p.limit !== null;
  return html`<span class="road-line" aria-hidden="true" data-over=${p.room < 0 ? 'true' : null}>${scale.ticks.map((t) => html`<s key=${t} style=${{ '--x': scale.at(t) }}></s>`)}
    ${both && html`<i class="road-line__room" style=${{ '--a': at(Math.min(p.likely, p.limit)), '--b': at(Math.max(p.likely, p.limit)) }}></i>`}${p.guide && html`<b class="road-mark road-mark--guide" style=${{ '--x': at(p.guide.at) }}></b>`}${p.limit !== null && html`<b class="road-mark road-mark--limit" style=${{ '--x': at(p.limit) }}></b>`}${p.likely !== null && html`<b class="road-mark road-mark--likely" style=${{ '--x': at(p.likely) }}></b>`}</span>`;
}
export const Scale = ({ scale }) => html`<span class="road-scale" aria-hidden="true">${scale.ticks.map((t) => html`<small key=${t} style=${{ '--x': scale.at(t) }}>${k(t)}</small>`)}</span>`;
export const Mark = ({ is, children }) => html`<span class="road-key"><b class=${`road-mark road-mark--${is}`} aria-hidden="true"></b>${children}</span>`;
export const Key = ({ over }) => html`<p class=${over ? 'road-keys road-keys--over' : 'road-keys'}><${Mark} is="guide">Guide or asking<//><${Mark} is="likely">Likely to go for<//><${Mark} is="limit">Limit<//></p>`;
export const Room = ({ p }) => (p.room === null ? html`<span class="t-2 t-s">Not worked out</span>` : html`<span class="road-room" data-over=${p.room < 0 ? 'true' : null}><b>${gap(p.room)}</b><small>${p.room < 0 ? 'over' : 'of room'}</small></span>`);
/** That it is a model, and exactly how much under it is confirmed, with
 *  the way to those figures one by one. */
export const Rests = ({ on, labels, who, own, href }) => html`<p class="road-rests">A model. ${restsOn(on, labels, { who, own })}${href && html` <a href=${href}>See them</a>`}</p>`;

/** The days up to a sale, each step a mark on the way. */
export function RunIn({ run, today }) {
  if (!run) return null; const s = run.next;
  return html`<div class="road-run"><div class="road-run__line" aria-hidden="true">${run.steps.filter((x) => x.x <= 1).map((x) => html`<b key=${x.key} style=${{ '--x': x.x }} data-done=${x.done ? 'true' : null} data-next=${x.next ? 'true' : null} data-sale=${x.sale ? 'true' : null}></b>`)}<i style=${{ '--x': run.today }}></i></div>
    <div class="road-run__ends"><span>${!s ? 'Every step done' : s.due_on === run.sale ? 'Nothing before the sale' : html`<b>${s.due_on < today ? 'Was due ' : ''}${day(s.due_on, today)}</b> next step`}</span>${run.sale && html`<span class="t-end"><b>${day(run.sale, today)}</b> ${run.days < 0 ? 'was the sale' : 'the sale'}</span>`}</div></div>`;
}
export function DateMark({ on }) { const [, m, d] = on.split('-').map(Number); return html`<span class="road-date"><b>${d}</b>${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]}</span>`; }

// --- Words for Claude --------------------------------------------------
const byHand = signal(null);
export async function copyOut(text, what) { try { await navigator.clipboard.writeText(text); toast(`Copied. Paste it to Claude ${what}`); } catch { byHand.value = text; } }
export const ByHand = () => byHand.value && html`<${Sheet} title="Copy this to Claude" onClose=${() => { byHand.value = null; }}><p class="t-2">This browser would not copy it. Select it all and copy.</p><textarea class="road-paste gap-t" readonly rows="12" aria-label="The message" onFocus=${(e) => e.target.select()}>${byHand.value}</textarea><//>`;

// --- What if -----------------------------------------------------------
export const asking = signal(false);
export const WhatIfButton = () => html`<${Button} onClick=${() => { asking.value = true; }}>What if<//>`;
const said = (w) => [w.state.scenario !== w.base.key || !w.changes.length ? w.ctx.row.name : null, w.changes.length ? plural(w.changes.length, 'change') : null].filter(Boolean).join(', ');
export const Asked = ({ w }) => w.asked && html`<div class="road-asked" role="status"><span><b>What if: ${said(w)}.</b> Nothing is saved.</span><${Button} small icon="undo" onClick=${() => setQuery(noWhatIfs())}>Put back<//></div>`;

const bounds = (c, v, value) => { const lo = [c.min, v?.low, value].filter(Number.isFinite); const hi = [c.max, v?.high, value].filter(Number.isFinite); return [Math.min(...lo), Math.max(...hi)]; };
function Control({ c, w }) {
  const cur = w.current[c.id]; const v = w.state.values[c.id] ?? cur; if (v === null || v === undefined) return null; const moved = showValue(c, v) !== showValue(c, cur); const set = (x) => x !== null && setQuery(queryFor(c, x, w.current)); const name = `road-${c.id}`;
  const [lo, hi] = bounds(c, c.target.startsWith('var:') ? w.labels[c.target.slice(4)] : null, v);
  return html`<div class="road-ctl" data-moved=${moved ? 'true' : null}><label for=${name} class="road-ctl__name">${c.label}</label><output class="road-ctl__now">${showValue(c, v)}${moved && html`<small> was ${showValue(c, cur)}</small>`}</output>${c.kind === 'month' ? html`<input id=${name} type="month" value=${formatValue(c, v)} onChange=${(e) => set(parseValue(c, e.target.value))} />` : html`<${Range} value=${v} min=${lo} max=${hi} step=${c.step} label=${c.label} onChange=${(x) => set(parseValue(c, x))} />`}</div>`;
}
export function WhatIf({ w }) {
  const [group, setGroup] = useState(GROUPS[0].key); if (!asking.value) return null; const sc = w.ctx.row; const now = w.runs(); const was = new Map(w.plainRuns().map((r) => [r.road.code, r.head.forever_today]));
  const send = () => copyOut(scenarioMessage({ key: sc.key, name: sc.name }, w.changes, location.href), 'to keep these settings.');
  return html`<${Sheet} title="What if" wide onClose=${() => { asking.value = false; }}><p class="t-2">Nothing here is saved. It changes what this screen works out, on this device.</p>
    <label class="road-pick"><span>Start from</span><select value=${w.state.scenario} onChange=${(e) => setQuery({ s: e.target.value === w.base.key ? null : e.target.value })}>${w.data.scenarios.map((s) => html`<option key=${s.key} value=${s.key} selected=${s.key === w.state.scenario}>${s.name}</option>`)}</select></label>${sc.description && html`<p class="t-s t-2">${sc.description}</p>`}
    <div class="road-effect" aria-live="polite"><h3>Forever home, today's money</h3><ul>${now.map(({ road, head }) => { const d = head.forever_today !== null && was.get(road.code) ? head.forever_today - was.get(road.code) : 0; return html`<li key=${road.code}><span>${road.name}</span><b>${k(head.forever_today)}</b><small>${Math.abs(d) >= 500 ? `${d > 0 ? 'up' : 'down'} ${gap(d)}` : 'no change'}</small></li>`; })}</ul></div>
    <div class="scroll-x"><${Segmented} label="What to change" value=${group} onChange=${setGroup} options=${GROUPS.map((g) => ({ id: g.key, label: { home: 'Home', money: 'Pay', works: 'Works', listings: 'Houses' }[g.key] ?? g.label }))} /></div>
    <div class="road-ctls">${CONTROLS.filter((c) => c.group === group).map((c) => html`<${Control} key=${c.id} c=${c} w=${w} />`)}</div>
    <div class="flow gap-t"><${Button} icon="undo" disabled=${!w.asked} onClick=${() => setQuery(noWhatIfs())}>Put it all back<//><${Button} icon="copy" disabled=${!w.changes.length} onClick=${send}>Copy for Claude to keep<//></div><//>`;
}
