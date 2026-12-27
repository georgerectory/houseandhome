// charts.js - time series, days and shares.
//
// One axis to a chart. The line is 2px, the grid recedes, the end of a
// series is labelled, and every chart can be read as a table.
import { html, useState, useRef, useEffect } from '../vendor/ui.js';
import { addDays, clock, dateKey, fromKey, local } from '../kernel/time.js';

export const nice = (max) => { if (max <= 0) return 1; const p = 10 ** Math.floor(Math.log10(max)); return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * p).find((v) => v >= max * 1.0001) ?? 10 * p; };
const num = (v, d = 0) => (v === null || v === undefined || !Number.isFinite(v) ? '-' : v.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** An axis says exactly where its line is: 7.5, never 8. */
export const tick = (v) => num(v, [0, 1].find((d) => Math.abs(v - +v.toFixed(d)) < 1e-9) ?? 2);
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const dayName = (key) => DAYS[local(fromKey(key)).dow];

/** Measure the box so text is drawn at its true size at every width. */
export function useWidth(ref) {
  const [w, set] = useState(0);
  useEffect(() => { const o = new ResizeObserver(([e]) => set(Math.round(e.contentRect.width))); o.observe(ref.current); return () => o.disconnect(); }, []);
  return w;
}

/**
 * series: [{ name, tint, points: [[t, value|null]], digits }], one unit.
 * `marks`: [{ t, label }] for things that happened.
 */
/** With nothing measured there is no chart, and it says so. */
export const TimeChart = (props) => (props.series.some((s) => s.points.some((p) => Number.isFinite(p[1]))) ? html`<${TimeLines} ...${props} />` : html`<p class="t-2">No record yet.</p>`);
/** Room for the longest figure on the side, which is the one that says
 *  what is being measured. */
export const room = (text) => Math.max(38, 12 + Math.ceil(text.length * 7));
function TimeLines({ series, unit = '', height = 190, floor = 0, digits = 0, label, area = true, line, from, to }) {
  const box = useRef(null); const w = useWidth(box); const [at, setAt] = useState(null);
  const pts = series.flatMap((s) => s.points);
  const t0 = from ?? pts[0]?.[0] ?? 0; const t1 = to ?? pts.at(-1)?.[0] ?? 1;
  const vals = pts.map((p) => p[1]).filter((v) => v !== null && Number.isFinite(v)); if (line) vals.push(line.value);
  const lo = floor === null ? Math.floor(Math.min(...vals) - 0.5) : floor; const hi = floor === null ? Math.ceil(Math.max(...vals) + 0.5) : nice(Math.max(...vals, 0));
  const top = `${tick(hi)}${unit}`; const pad = { l: room(top), r: 10, t: 12, b: 22 };
  const X = (t) => pad.l + ((t - t0) / (t1 - t0 || 1)) * Math.max(1, w - pad.l - pad.r); const Y = (v) => pad.t + (1 - (v - lo) / (hi - lo || 1)) * (height - pad.t - pad.b);
  const ticks = [lo, lo + (hi - lo) / 2, hi]; const hours = (t1 - t0) / 3600e3; const step = hours > 60 ? 24 : hours > 13 ? (w < 420 ? 6 : 3) : hours > 5 ? 2 : 1;
  // Past three weeks it is the months a reader wants, not the days; past
  // two years, the years.
  const long = hours > 500; const years = hours > 17600; const some = Math.ceil(hours / 8766 / Math.max(2, (w - pad.l) / 52)); const xt = []; if (long) for (let k = `${dateKey(t0).slice(0, 7)}-01`; fromKey(k) <= t1; k = `${addDays(k, 32).slice(0, 7)}-01`) if (fromKey(k) >= t0 && (!years || (k.slice(5, 7) === '01' && +k.slice(0, 4) % some === 0))) xt.push(fromKey(k));
  const grain = hours > 2 ? 3600e3 : 900e3; if (!long) for (let t = Math.ceil(t0 / grain) * grain; t <= t1; t += grain) { const m = local(t).minutes; if (step === 24 ? m === 0 : hours <= 2 || (m / 60) % step === 0) xt.push(t); }
  // More readings than dots: keep the highest of each few, so a kettle
  // still shows on a phone.
  const path = (p) => { let d = ''; let pen = false; const skip = Math.max(1, Math.floor(p.length / Math.max(60, w))); for (let i = 0; i < p.length; i += skip) { let q = p[i]; for (let j = i + 1; j < Math.min(p.length, i + skip); j++) if (p[j][1] !== null && (q[1] === null || p[j][1] > q[1])) q = p[j]; const v = q[1]; if (v === null || !Number.isFinite(v)) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${X(q[0]).toFixed(1)} ${Y(v).toFixed(1)}`; pen = true; } return d; };
  const near = (p, t) => { let b = null; for (const q of p) if (q[1] !== null && (b === null || Math.abs(q[0] - t) < Math.abs(b[0] - t))) b = q; return b; };
  const move = (e) => { const r = box.current.getBoundingClientRect(); const x = Math.min(w - pad.r, Math.max(pad.l, e.clientX - r.left)); setAt(t0 + ((x - pad.l) / Math.max(1, w - pad.l - pad.r)) * (t1 - t0)); };
  const read = at !== null ? series.map((s) => ({ s, p: near(s.points, at) })).filter((x) => x.p) : [];
  const last = series.map((s) => `${s.name} ${num(near(s.points, t1)?.[1], digits)}${unit}`).join(', ');
  return html`<figure class="chart" ref=${box}>
    ${w > 0 && html`<svg viewBox=${`0 0 ${w} ${height}`} height=${height} role="img" aria-label=${`${label}. Latest: ${last}. Highest ${num(Math.max(...vals), digits)}${unit}.`} onPointerMove=${move} onPointerDown=${move} onPointerLeave=${() => setAt(null)}>
      ${ticks.map((v, i) => html`<line class=${i ? 'grid' : 'base'} x1=${pad.l} x2=${w - pad.r} y1=${Y(v)} y2=${Y(v)} /><text x=${pad.l - 6} y=${Y(v) + 4} text-anchor="end">${v === hi ? top : tick(v)}</text>`)}
      ${xt.map((t) => html`<text x=${X(t)} y=${height - 5} text-anchor="middle">${years ? local(t).y : long ? MONTHS[local(t).m - 1] : step === 24 ? DAYS[local(t).dow] : clock(t)}</text>`)}
      ${line && html`<line class="base dash" x1=${pad.l} x2=${w - pad.r} y1=${Y(line.value)} y2=${Y(line.value)} /><text x=${w - pad.r} y=${Y(line.value) - 5} text-anchor="end">${line.label}</text>`}
      ${series.map((s, i) => { const d = path(s.points); const f = s.points.find((p) => p[1] !== null)?.[0]; const l = s.points.findLast((p) => p[1] !== null)?.[0]; return html`<g class=${s.tint ? `s-${s.tint}` : `s${i + 1}`}>${area && series.length === 1 && d && html`<path class="area" d=${`${d}L${X(l).toFixed(1)} ${Y(lo)}L${X(f).toFixed(1)} ${Y(lo)}Z`} />`}<path class="mark" d=${d} /></g>`; })}
      ${read.length > 0 && html`<line class="cursor" x1=${X(read[0].p[0])} x2=${X(read[0].p[0])} y1=${pad.t} y2=${height - pad.b} />${read.map(({ s, p }) => html`<circle class=${`dot ${s.tint ? `s-${s.tint}` : `s${series.indexOf(s) + 1}`}`} cx=${X(p[0])} cy=${Y(p[1])} r="4.5" />`)}`}
    </svg>`}
    ${read.length > 0 && html`<div class="chart__tip" style=${{ left: `${Math.min(w - 70, Math.max(70, X(read[0].p[0])))}px` }}>${long ? `${years ? '' : `${local(read[0].p[0]).d} `}${MONTHS[local(read[0].p[0]).m - 1]}${years ? ` ${local(read[0].p[0]).y}` : ''}` : `${hours > 30 ? `${dayName(dateKey(read[0].p[0]))} ` : ''}${clock(read[0].p[0])}`} ${read.map(({ s, p }) => html`<b> ${series.length > 1 ? `${s.name} ` : ''}${num(p[1], digits)}${unit}</b>`)}</div>`}
    ${series.length > 1 && html`<${Legend} items=${series.map((s, i) => ({ name: s.name, tint: s.tint, i }))} />`}
  </figure>`;
}

export const Legend = ({ items }) => html`<ul class="legend">${items.map((s, i) => html`<li class=${s.tint ? `s-${s.tint}` : `s${(s.i ?? i) + 1}`}><i></i>${s.name}</li>`)}</ul>`;

/** bars: [{ key, label, value, faint }]; one measure, one colour. `at` is
 *  the bar whose number is shown until another is touched. */
export function Bars({ bars, unit = '', digits = 1, tint, label, height = 170, line, at = bars.length - 1 }) {
  const box = useRef(null); const w = useWidth(box); const [on, set] = useState(null);
  const hi = nice(Math.max(...bars.map((b) => b.value), line?.value ?? 0)); const top = `${tick(hi)}${unit}`; const pad = { l: room(top), r: 4, t: 18, b: 22 }; const bw = Math.max(1, w - pad.l - pad.r) / bars.length; const Y = (v) => pad.t + (1 - v / hi) * (height - pad.t - pad.b); const every = Math.ceil(34 / Math.max(1, bw));
  return html`<figure class=${`chart ${tint ? `s-${tint}` : 's1'}`} ref=${box}>${w > 0 && html`<svg viewBox=${`0 0 ${w} ${height}`} height=${height} role="img" aria-label=${`${label}. ${bars.map((b) => `${b.label} ${num(b.value, digits)}${unit}`).join(', ')}`} onPointerLeave=${() => set(null)}>
    ${[0, hi / 2, hi].map((v, i) => html`<line class=${i ? 'grid' : 'base'} x1=${pad.l} x2=${w - pad.r} y1=${Y(v)} y2=${Y(v)} /><text x=${pad.l - 6} y=${Y(v) + 4} text-anchor="end">${v === hi ? top : tick(v)}</text>`)}
    ${bars.map((b, i) => { const x = pad.l + i * bw; const bar = Math.min(34, bw * 0.68); const y = Y(b.value); return html`<g onPointerEnter=${() => set(i)} onPointerDown=${() => set(i)}><rect x=${x} y=${pad.t} width=${bw} height=${height - pad.t - pad.b} fill="transparent" /><path class=${`bar ${b.faint ? 'bar--faint' : ''}`} d=${bar > 0 && b.value > 0 ? `M${x + (bw - bar) / 2} ${Y(0)}V${Math.min(Y(0), y + 3)}q0 -3 3 -3h${Math.max(0, bar - 6)}q3 0 3 3V${Y(0)}Z` : ''} />${i % every === 0 && html`<text x=${x + bw / 2} y=${height - 5} text-anchor="middle">${b.label}</text>`}${(on === i || (on === null && i === at)) && html`<text x=${Math.min(w - 20, x + bw / 2)} y=${y - 5} text-anchor="middle" style="--x:0;font-weight:640;fill:var(--ink)">${num(b.value, digits)}${unit}</text>`}</g>`; })}
    ${line && html`<line class="base dash" x1=${pad.l} x2=${w - pad.r} y1=${Y(line.value)} y2=${Y(line.value)} />`}
  </svg>`}</figure>`;
}

/** What makes up a total, longest first, with its share said in words. */
export function Shares({ parts, unit = '', digits = 1, total, tint }) {
  const sum = total ?? parts.reduce((a, p) => a + p.value, 0);
  return html`<div class="sched" role="list">${parts.map((p) => html`<div class="row row--plain" role="listitem" key=${p.name}><span class="row__body"><span class="apart"><span class="row__title">${p.name}</span><span class="t-s t-2">${sum ? Math.round((p.value / sum) * 100) : 0}%</span></span><span class=${`dim t-${p.tint ?? tint ?? 'power'}`} style=${{ '--v': sum ? p.value / sum : 0 }} aria-hidden="true"><span class="dim__fill"></span></span></span><span class="row__fig">${num(p.value, digits)}<small class="t-2"> ${unit}</small></span></div>`)}</div>`;
}

/** When things were on: a line each, the hours left to right.
 *  rows: [{ name, tint, said, spells: [{ from, to }] }] */
export function Strips({ rows, from, to, label }) {
  const pc = (t) => `${(((t - from) / (to - from)) * 100).toFixed(2)}%`; const hours = (to - from) / 3600e3; const step = hours > 60 ? 24 : 6; const marks = []; for (let t = Math.ceil(from / 3600e3) * 3600e3; t <= to; t += 3600e3) { const m = local(t).minutes; if (step === 24 ? m === 0 : (m / 60) % 6 === 0) marks.push(t); }
  return html`<div class="strips" role="list" aria-label=${label}>${rows.map((r) => html`<div class=${`strip s-${r.tint ?? 'light'}`} role="listitem" key=${r.name}><span class="strip__name">${r.name}</span><span class="sr">${r.spells.length ? r.spells.map((s) => `${clock(s.from)} to ${clock(s.to)}`).join(', ') : 'Not on'}</span><span class="strip__run" aria-hidden="true">${marks.map((t) => html`<b style=${{ '--a': pc(t) }}></b>`)}${r.spells.map((s) => html`<i style=${{ '--a': pc(s.from), '--b': pc(s.to) }}></i>`)}</span>${r.said && html`<span class="strip__said">${r.said}</span>`}</div>`)}
    <div class="strip strip--hours" aria-hidden="true"><span></span><span class="strip__run">${marks.map((t) => html`<small style=${{ '--a': pc(t) }}>${step === 24 ? html`${DAYS[local(t).dow][0]}<span>${DAYS[local(t).dow].slice(1)}</span>` : clock(t)}</small>`)}</span></div></div>`;
}

/** Any chart's numbers, for anyone who would rather read them. */
export const AsTable = ({ head, rows }) => html`<details class="table-toggle"><summary>See the numbers</summary><div class="scroll-x"><table class="table"><thead><tr>${head.map((h, i) => html`<th class=${i ? 'n' : ''} scope="col">${h}</th>`)}</tr></thead><tbody>${rows.map((r) => html`<tr>${r.map((c, i) => (i ? html`<td class="n">${c}</td>` : html`<th scope="row">${c}</th>`))}</tr>`)}</tbody></table></div></details>`;
export { num };
