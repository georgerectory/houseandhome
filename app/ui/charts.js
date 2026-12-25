// charts.js - time series, days and shares.
//
// One axis to a chart. The line is 2px, the grid recedes, the end of a
// series is labelled, and every chart can be read as a table.
import { html, useState, useRef, useEffect } from '../vendor/ui.js';
import { clock, dateKey, fromKey, local } from '../kernel/time.js';

const nice = (max) => { if (max <= 0) return 1; const p = 10 ** Math.floor(Math.log10(max)); return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * p).find((v) => v >= max * 1.0001) ?? 10 * p; };
const num = (v, d = 0) => (v === null || v === undefined || !Number.isFinite(v) ? '-' : v.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }));
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const dayName = (key) => DAYS[local(fromKey(key)).dow];

/** Measure the box so text is drawn at its true size at every width. */
function useWidth(ref) {
  const [w, set] = useState(0);
  useEffect(() => { const o = new ResizeObserver(([e]) => set(Math.round(e.contentRect.width))); o.observe(ref.current); return () => o.disconnect(); }, []);
  return w;
}

/**
 * series: [{ name, tint, points: [[t, value|null]], digits }], one unit.
 * `marks`: [{ t, label }] for things that happened.
 */
export function TimeChart({ series, unit = '', height = 190, floor = 0, digits = 0, label, area = true, line, from, to }) {
  const box = useRef(null); const w = useWidth(box); const [at, setAt] = useState(null);
  const pad = { l: 38, r: 10, t: 12, b: 22 }; const pts = series.flatMap((s) => s.points);
  const t0 = from ?? pts[0]?.[0] ?? 0; const t1 = to ?? pts.at(-1)?.[0] ?? 1;
  const vals = pts.map((p) => p[1]).filter((v) => v !== null && Number.isFinite(v)); if (line) vals.push(line.value);
  const lo = floor === null ? Math.floor(Math.min(...vals) - 0.5) : floor; const hi = floor === null ? Math.ceil(Math.max(...vals) + 0.5) : nice(Math.max(...vals, 0));
  const X = (t) => pad.l + ((t - t0) / (t1 - t0 || 1)) * Math.max(1, w - pad.l - pad.r); const Y = (v) => pad.t + (1 - (v - lo) / (hi - lo || 1)) * (height - pad.t - pad.b);
  const ticks = [lo, lo + (hi - lo) / 2, hi]; const hours = (t1 - t0) / 3600e3; const step = hours > 60 ? 24 : hours > 13 ? (w < 420 ? 6 : 3) : hours > 5 ? 2 : 1;
  const xt = []; for (let t = Math.ceil(t0 / 3600e3) * 3600e3; t <= t1; t += 3600e3) { const m = local(t).minutes; if (step === 24 ? m === 0 : (m / 60) % step === 0) xt.push(t); }
  const path = (p) => { let d = ''; let pen = false; const skip = Math.max(1, Math.floor(p.length / Math.max(60, w))); for (let i = 0; i < p.length; i += skip) { const v = p[i][1]; if (v === null || !Number.isFinite(v)) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${X(p[i][0]).toFixed(1)} ${Y(v).toFixed(1)}`; pen = true; } return d; };
  const near = (p, t) => { let b = null; for (const q of p) if (q[1] !== null && (b === null || Math.abs(q[0] - t) < Math.abs(b[0] - t))) b = q; return b; };
  const move = (e) => { const r = box.current.getBoundingClientRect(); const x = Math.min(w - pad.r, Math.max(pad.l, e.clientX - r.left)); setAt(t0 + ((x - pad.l) / Math.max(1, w - pad.l - pad.r)) * (t1 - t0)); };
  const read = at !== null ? series.map((s) => ({ s, p: near(s.points, at) })).filter((x) => x.p) : [];
  const last = series.map((s) => `${s.name} ${num(near(s.points, t1)?.[1], digits)}${unit}`).join(', ');
  return html`<figure class="chart" ref=${box}>
    ${w > 0 && html`<svg viewBox=${`0 0 ${w} ${height}`} height=${height} role="img" aria-label=${`${label}. Latest: ${last}. Highest ${num(Math.max(...vals), digits)}${unit}.`} onPointerMove=${move} onPointerDown=${move} onPointerLeave=${() => setAt(null)}>
      ${ticks.map((v, i) => html`<line class=${i ? 'grid' : 'base'} x1=${pad.l} x2=${w - pad.r} y1=${Y(v)} y2=${Y(v)} /><text x=${pad.l - 6} y=${Y(v) + 4} text-anchor="end">${num(v, hi - lo < 4 && hi - lo !== 2 ? 1 : 0)}</text>`)}
      ${xt.map((t) => html`<text x=${X(t)} y=${height - 5} text-anchor="middle">${step === 24 ? DAYS[local(t).dow] : clock(t)}</text>`)}
      ${line && html`<line class="base dash" x1=${pad.l} x2=${w - pad.r} y1=${Y(line.value)} y2=${Y(line.value)} /><text x=${w - pad.r} y=${Y(line.value) - 5} text-anchor="end">${line.label}</text>`}
      ${series.map((s, i) => { const d = path(s.points); const f = s.points.find((p) => p[1] !== null)?.[0]; const l = s.points.findLast((p) => p[1] !== null)?.[0]; return html`<g class=${s.tint ? `s-${s.tint}` : `s${i + 1}`}>${area && series.length === 1 && d && html`<path class="area" d=${`${d}L${X(l).toFixed(1)} ${Y(lo)}L${X(f).toFixed(1)} ${Y(lo)}Z`} />`}<path class="mark" d=${d} /></g>`; })}
      ${read.length > 0 && html`<line class="cursor" x1=${X(read[0].p[0])} x2=${X(read[0].p[0])} y1=${pad.t} y2=${height - pad.b} />${read.map(({ s, p }) => html`<circle class=${`dot ${s.tint ? `s-${s.tint}` : `s${series.indexOf(s) + 1}`}`} cx=${X(p[0])} cy=${Y(p[1])} r="4.5" />`)}`}
    </svg>`}
    ${read.length > 0 && html`<div class="chart__tip" style=${{ left: `${Math.min(w - 70, Math.max(70, X(read[0].p[0])))}px` }}>${hours > 30 ? `${dayName(dateKey(read[0].p[0]))} ` : ''}${clock(read[0].p[0])} ${read.map(({ s, p }) => html`<b> ${series.length > 1 ? `${s.name} ` : ''}${num(p[1], digits)}${unit}</b>`)}</div>`}
    ${series.length > 1 && html`<${Legend} items=${series.map((s, i) => ({ name: s.name, tint: s.tint, i }))} />`}
  </figure>`;
}

export const Legend = ({ items }) => html`<ul class="legend">${items.map((s, i) => html`<li class=${s.tint ? `s-${s.tint}` : `s${(s.i ?? i) + 1}`}><i></i>${s.name}</li>`)}</ul>`;

/** bars: [{ key, label, value, faint }]; one measure, one colour. */
export function Bars({ bars, unit = '', digits = 1, tint, label, height = 170, line }) {
  const box = useRef(null); const w = useWidth(box); const [on, set] = useState(null);
  const pad = { l: 38, r: 4, t: 18, b: 22 }; const hi = nice(Math.max(...bars.map((b) => b.value), line?.value ?? 0)); const bw = Math.max(1, w - pad.l - pad.r) / bars.length; const Y = (v) => pad.t + (1 - v / hi) * (height - pad.t - pad.b); const every = Math.ceil(34 / Math.max(1, bw));
  return html`<figure class=${`chart ${tint ? `s-${tint}` : 's1'}`} ref=${box}>${w > 0 && html`<svg viewBox=${`0 0 ${w} ${height}`} height=${height} role="img" aria-label=${`${label}. ${bars.map((b) => `${b.label} ${num(b.value, digits)}${unit}`).join(', ')}`} onPointerLeave=${() => set(null)}>
    ${[0, hi / 2, hi].map((v, i) => html`<line class=${i ? 'grid' : 'base'} x1=${pad.l} x2=${w - pad.r} y1=${Y(v)} y2=${Y(v)} /><text x=${pad.l - 6} y=${Y(v) + 4} text-anchor="end">${num(v, hi < 4 && hi !== 2 ? 1 : 0)}</text>`)}
    ${bars.map((b, i) => { const x = pad.l + i * bw; const bar = Math.min(34, bw * 0.68); const y = Y(b.value); return html`<g onPointerEnter=${() => set(i)} onPointerDown=${() => set(i)}><rect x=${x} y=${pad.t} width=${bw} height=${height - pad.t - pad.b} fill="transparent" /><path class=${`bar ${b.faint ? 'bar--faint' : ''}`} d=${bar > 0 ? `M${x + (bw - bar) / 2} ${Y(0)}V${Math.min(Y(0), y + 3)}q0 -3 3 -3h${Math.max(0, bar - 6)}q3 0 3 3V${Y(0)}Z` : ''} />${i % every === 0 && html`<text x=${x + bw / 2} y=${height - 5} text-anchor="middle">${b.label}</text>`}${(on === i || (on === null && i === bars.length - 1)) && html`<text x=${Math.min(w - 20, x + bw / 2)} y=${y - 5} text-anchor="middle" style="--x:0;font-weight:640;fill:var(--ink)">${num(b.value, digits)}${unit}</text>`}</g>`; })}
    ${line && html`<line class="base dash" x1=${pad.l} x2=${w - pad.r} y1=${Y(line.value)} y2=${Y(line.value)} />`}
  </svg>`}</figure>`;
}

/** What makes up a total, longest first, with its share said in words. */
export function Shares({ parts, unit = '', digits = 1, total, tint }) {
  const sum = total ?? parts.reduce((a, p) => a + p.value, 0); const top = Math.max(...parts.map((p) => p.value), 1e-9);
  return html`<div class="sched" role="list">${parts.map((p) => html`<div class="row row--plain" role="listitem" key=${p.name}><span class="row__body"><span class="apart"><span class="row__title">${p.name}</span><span class="t-s t-2">${sum ? Math.round((p.value / sum) * 100) : 0}%</span></span><span class=${`dim t-${p.tint ?? tint ?? 'power'}`} style=${{ '--v': p.value / top }} aria-hidden="true"><span class="dim__fill"></span></span></span><span class="row__fig">${num(p.value, digits)}<small class="t-2"> ${unit}</small></span></div>`)}</div>`;
}

export function Spark({ points, label }) {
  const v = points.map((p) => p[1]).filter((x) => x !== null); if (v.length < 2) return null; const lo = Math.min(...v); const hi = Math.max(...v); const n = v.length;
  return html`<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label=${label}><path d=${v.map((x, i) => `${i ? 'L' : 'M'}${(i / (n - 1)) * 100} ${28 - ((x - lo) / (hi - lo || 1)) * 26}`).join('')} /></svg>`;
}

/** Any chart's numbers, for anyone who would rather read them. */
export const AsTable = ({ head, rows }) => html`<details class="table-toggle"><summary>See the numbers</summary><div class="scroll-x"><table class="table"><thead><tr>${head.map((h, i) => html`<th class=${i ? 'n' : ''} scope="col">${h}</th>`)}</tr></thead><tbody>${rows.map((r) => html`<tr>${r.map((c, i) => (i ? html`<td class="n">${c}</td>` : html`<th scope="row">${c}</th>`))}</tr>`)}</tbody></table></div></details>`;
export { num };
