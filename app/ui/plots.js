// plots.js - the charts of a longer stretch: what made up each column,
// how a month ran against the one before, a year on one page.
//
// They all read the same way. What is under the finger is said in words
// above the drawing, where the finger does not cover it, and stays there
// when the finger lifts. Arrow keys do the same. Nothing is said by
// colour alone, and every one has its numbers as a table beside it.
import { html, useEffect, useRef, useState } from '../vendor/ui.js';
import { nice, num, room, tick, useWidth } from './charts.js';
import { cx } from './kit.js';

let made = 0; const useId = () => { const r = useRef(null); r.current ??= `hatch${made += 1}`; return r.current; };
/** Laid over a column that is not finished, so it never reads as a fall. */
const Hatch = ({ id }) => html`<defs><pattern id=${id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="hatch" width="3" height="6" /></pattern></defs>`;
const tone = (s) => (typeof s.tint === 'number' ? `s${s.tint}` : `s-${s.tint}`);
/** One place at a time out of `n`, chosen by finger, mouse or arrow keys.
 *  `place(e)` says which place a pointer is over. */
function useScrub({ n, at, onPick, place, name, words }) {
  const [over, setOver] = useState(null); const [held, setHeld] = useState(null); useEffect(() => { setHeld(null); setOver(null); }, [at, n]); const now = Math.min(n - 1, over ?? held ?? at); const pick = (i) => { const k = Math.min(n - 1, Math.max(0, i)); setHeld(k); setOver(null); onPick?.(k); };
  const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 7, PageDown: -7, Home: -n, End: n };
  return { now, chosen: held, props: {
    tabIndex: 0, role: 'slider', 'aria-label': name, 'aria-valuemin': 1, 'aria-valuemax': n, 'aria-valuenow': now + 1, 'aria-valuetext': words(now),
    onKeyDown: (e) => { if (!(e.key in step)) return; e.preventDefault(); pick(now + step[e.key]); },
    onPointerMove: (e) => { if (e.pointerType === 'mouse' || e.buttons) { const i = place(e); if (i !== null) setOver(i); } }, onPointerLeave: () => setOver(null), onPointerDown: (e) => { const i = place(e); if (i !== null) pick(i); },
  } };
}
const Said = ({ name, value, children }) => html`<p class="said"><span class="said__name">${name}</span><b>${value}</b>${children && html`<span class="said__also">${children}</span>`}</p>`;
const along = (box, pad, w, n) => (e) => { const r = box.current.getBoundingClientRect(); const x = e.clientX - r.left - pad.l; const each = (w - pad.l - pad.r) / n; return x < -8 ? null : Math.min(n - 1, Math.max(0, Math.floor(x / each))); };
/** Which places along the bottom are named: weeks in a month, else as
 *  many as fit. */
const named = (n, each) => { const fit = Math.ceil(30 / Math.max(1, each)); return n >= 28 && n <= 31 ? Math.max(7, fit) : fit; };

/** The top of a scale of things that come one at a time: its half is a
 *  whole number too, so nobody reads of twelve and a half dinners. */
const halves = (v) => { const ten = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, v)))); for (const k of ten > 1 ? [1, 1.2, 1.6, 2, 3, 4, 6, 8, 10] : [2, 4, 6, 8, 10]) if (k * ten >= v) return k * ten; return 20 * ten; };

/**
 * Columns, each made of parts. cols: [{ key, label, full, parts: { id:
 * amount }, ahead, none }]; kinds: [{ id, name, tint }] from the bottom up.
 * `ghost` is what each was the time before: a mark across the column.
 * One still going on is hatched. `usual` is a line across, { value,
 * name }. `whole` counts things. `steady` keeps the chosen one lit: these are ways in, not only
 * figures. `figure(v)` writes an amount, `axis(v)` a short one.
 */
export function Columns({ cols, kinds, ghost, ghostName, usual, figure = num, axis = tick, label, height = 210, at, onPick, note, steady, whole }) {
  const box = useRef(null); const id = useId(); const w = useWidth(box); const n = cols.length; const up = cols.map((c) => kinds.reduce((a, k) => a + Math.max(0, c.parts[k.id] ?? 0), 0)); const down = cols.map((c) => kinds.reduce((a, k) => a + Math.min(0, c.parts[k.id] ?? 0), 0)); const total = cols.map((c) => kinds.reduce((a, k) => a + (c.parts[k.id] ?? 0), 0));
  const most = Math.max(...up, ...(ghost ?? []).map((v) => v ?? 0), usual?.value ?? 0); const hi = whole ? halves(most) : nice(most); const least = Math.min(0, ...down); const lo = least < 0 ? -nice(-least) : 0; const pad = { l: room(axis(hi)), r: 2, t: 8, b: 22 }; const each = Math.max(1, w - pad.l - pad.r) / n; const Y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (height - pad.t - pad.b); const bar = Math.max(2, Math.min(24, each - Math.max(2, each * 0.24))); const every = named(n, each);
  const words = (i) => `${cols[i].full ?? cols[i].label}: ${cols[i].ahead ? 'still to come' : cols[i].none ? 'not recorded' : figure(total[i])}`; const first = at ?? Math.max(0, cols.findLastIndex((c) => !c.ahead)); const { now, chosen, props } = useScrub({ n, at: first, onPick, place: (e) => along(box, pad, w, n)(e), name: label, words }); const c = cols[now];
  const used = kinds.filter((k) => cols.some((x) => x.parts[k.id])); const parts = used.filter((k) => c.parts[k.id]).sort((a, b) => c.parts[b.id] - c.parts[a.id]);
  return html`<figure class="chart plot"><${Said} name=${c.full ?? c.label} value=${c.ahead ? 'To come' : c.none ? 'Not recorded' : figure(total[now])}>${ghost && ghost[now] !== null && ghost[now] !== undefined && `${ghostName} ${figure(ghost[now])}`}<//>
    <div class="plot__box" ref=${box} ...${props}>${w > 0 && html`<svg viewBox=${`0 0 ${w} ${height}`} height=${height} aria-hidden="true"><${Hatch} id=${id} />
      ${(lo < 0 ? [lo, 0, hi] : [0, hi / 2, hi]).map((v) => html`<line class=${v === 0 ? 'base' : 'grid'} x1=${pad.l} x2=${w - pad.r} y1=${Y(v)} y2=${Y(v)} /><text x=${pad.l - 6} y=${Y(v) + 4} text-anchor="end">${axis(v)}</text>`)}
      <rect class="plot__on" x=${pad.l + now * each} y=${pad.t} width=${each} height=${height - pad.t - pad.b} />
      ${cols.map((k, i) => { const x = pad.l + i * each + (each - bar) / 2; let y = 0; let z = 0; const list = used.filter((q) => k.parts[q.id]); const top = list.filter((q) => k.parts[q.id] > 0).at(-1)?.id; const r = Math.min(3, bar / 3); return html`<g class=${cx((steady || chosen !== null) && i !== now && 'plot__off')} key=${k.key}>${list.map((q) => { const v = k.parts[q.id]; const a = v > 0 ? y : z; const b = a + v; if (v > 0) y = b; else z = b; const y1 = Y(Math.max(a, b)); const y0 = Y(Math.min(a, b)); const gap = Math.min(2, Math.max(0, (y0 - y1) - 1)); const h = Math.max(1, y0 - y1 - (a !== 0 && v > 0 ? gap : 0)); return html`<path class=${`bar ${tone(q)}`} d=${q.id === top && h > r ? `M${x} ${y1 + h}V${y1 + r}q0 ${-r} ${r} ${-r}h${bar - 2 * r}q${r} 0 ${r} ${r}V${y1 + h}Z` : `M${x} ${y1}h${bar}v${h}h${-bar}Z`} />`; })}${k.going && up[i] > 0 && html`<rect x=${x} y=${Y(up[i])} width=${bar} height=${Math.max(0, Y(0) - Y(up[i]))} fill=${`url(#${id})`} />`}</g>`; })}
      ${ghost && ghost.map((v, i) => v !== null && v !== undefined && v > 0 && html`<line class="ghost" x1=${pad.l + i * each + Math.max(1, (each - bar) / 2 - 2)} x2=${pad.l + (i + 1) * each - Math.max(1, (each - bar) / 2 - 2)} y1=${Y(v)} y2=${Y(v)} />`)}
      ${usual && html`<line class="base dash" x1=${pad.l} x2=${w - pad.r} y1=${Y(usual.value)} y2=${Y(usual.value)} />`}
      ${cols.map((k, i) => (i % every === 0 || i === now) && !(i !== now && Math.abs(i - now) * each < 24) && html`<text class=${i === now ? 'plot__here' : ''} x=${pad.l + (i + 0.5) * each} y=${height - 5} text-anchor="middle">${k.label}</text>`)}
    </svg>`}</div>
    ${used.length > 1 ? html`<ul class="legend legend--said">${used.map((k) => html`<li class=${tone(k)} key=${k.id}><i></i>${k.name}${chosen !== null && html` <b>${figure(c.parts[k.id] ?? 0)}</b>`}</li>`)}${ghost && html`<li class="legend__mark"><i></i>${ghostName}</li>`}</ul>` : ghost && html`<ul class="legend"><li class=${tone(used[0] ?? kinds[0])}><i></i>${used[0]?.name ?? kinds[0].name}</li><li class="legend__mark"><i></i>${ghostName}</li></ul>`}
    ${usual && html`<p class="legend"><span class="legend__dash"></span>${usual.name}, ${figure(usual.value)}</p>`}${note}${parts.length > 1 && html`<span class="sr" aria-live="polite">${chosen !== null ? parts.map((k) => `${k.name} ${figure(c.parts[k.id])}`).join(', ') : ''}</span>`}</figure>`;
}

/**
 * Lines over places rather than moments: a month against the one before.
 * series: [{ name, tint, values, quiet }]; `band` is { name, lo, hi }.
 * `also(i)` says something else in place of the other lines' figures.
 */
export function Runs({ places, series, band, also, onPick, figure = num, axis = tick, label, height = 200, floor = 0, at, mark }) {
  const box = useRef(null); const w = useWidth(box); const n = places.length; const all = [...series.flatMap((s) => s.values), ...(band ? [...band.lo, ...band.hi] : []), mark?.value].filter(Number.isFinite); if (!all.length) return html`<p class="t-2">No record yet.</p>`;
  const lo = floor === null ? Math.floor(Math.min(...all) - 0.5) : Math.min(floor, ...all); const hi = floor === null ? Math.ceil(Math.max(...all) + 0.5) : nice(Math.max(...all)); const pad = { l: room(axis(hi)), r: 8, t: 8, b: 22 }; const each = Math.max(1, w - pad.l - pad.r) / n; const X = (i) => pad.l + (i + 0.5) * each; const Y = (v) => pad.t + (1 - (v - lo) / (hi - lo || 1)) * (height - pad.t - pad.b); const every = named(n, each);
  const main = series.find((s) => !s.quiet) ?? series[0]; const last = main.values.findLastIndex(Number.isFinite); const read = (i) => series.filter((s) => Number.isFinite(s.values[i])).map((s) => `${series.length > 1 ? `${s.name} ` : ''}${figure(s.values[i])}`); const { now, props } = useScrub({ n, at: at ?? Math.max(0, last), onPick, place: (e) => along(box, pad, w, n)(e), name: label, words: (i) => `${places[i].full ?? places[i].label}: ${read(i).join(', ') || 'nothing recorded'}` });
  const path = (v) => { let d = ''; let pen = false; v.forEach((y, i) => { if (!Number.isFinite(y)) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(y).toFixed(1)}`; pen = true; }); return d; };
  const wide = () => { const ok = band.lo.map((v, i) => [i, v, band.hi[i]]).filter((r) => Number.isFinite(r[1]) && Number.isFinite(r[2])); return ok.length > 1 ? `M${ok.map(([i, , h]) => `${X(i).toFixed(1)} ${Y(h).toFixed(1)}`).join('L')}L${ok.reverse().map(([i, l]) => `${X(i).toFixed(1)} ${Y(l).toFixed(1)}`).join('L')}Z` : ''; };
  // Each line is named at its own end, the higher one above and the lower
  // one below, so neither the eye nor a key has to match colours.
  const ends = series.length !== 2 ? [] : series.map((s) => { const i = s.values.findLastIndex(Number.isFinite); return i < 0 ? null : { name: s.name, i, v: s.values[i] }; }).filter(Boolean).map((e, _, all) => { const o = all.find((x) => x !== e); const over = !o || Math.abs(o.i - e.i) > n / 3 ? !o || e.i > o.i || e.v >= (series.find((s) => s.name === o.name).values[e.i] ?? 0) : e.v >= o.v; const end = X(e.i) > w * 0.6; const y = Y(e.v) + (over ? -10 : 18); const alone = series.find((s) => s.name === e.name).values.filter(Number.isFinite).length === 1; if (alone) return { ...e, end, x: X(e.i) + (end ? 5 : -5), y: Math.max(pad.t + 8, Y(e.v) - 11) }; return { ...e, end, x: X(e.i) + (end ? 4 : -4), y: Math.min(height - pad.b - 4, Math.max(pad.t + 8, y)) }; });
  const mine = main.values[now]; const rest = series.filter((s) => s !== main && Number.isFinite(s.values[now]));
  return html`<figure class="chart plot"><${Said} name=${places[now].full ?? places[now].label} value=${Number.isFinite(mine) ? figure(mine) : now > last ? 'To come' : 'Not known'}>${also?.(now) ?? rest.map((s) => `${s.name} ${figure(s.values[now])}`).join(', ')}<//>
    <div class="plot__box" ref=${box} ...${props}>${w > 0 && html`<svg viewBox=${`0 0 ${w} ${height}`} height=${height} aria-hidden="true">
      ${[lo, (lo + hi) / 2, hi].map((v, i) => html`<line class=${i ? 'grid' : 'base'} x1=${pad.l} x2=${w - pad.r} y1=${Y(v)} y2=${Y(v)} /><text x=${pad.l - 6} y=${Y(v) + 4} text-anchor="end">${axis(v)}</text>`)}
      ${band && html`<path class="plot__band" d=${wide()} />`}${mark && html`<line class="base dash" x1=${pad.l} x2=${w - pad.r} y1=${Y(mark.value)} y2=${Y(mark.value)} /><text x=${w - pad.r} y=${Y(mark.value) - 5} text-anchor="end">${mark.label}</text>`}
      <line class="cursor" x1=${X(now)} x2=${X(now)} y1=${pad.t} y2=${height - pad.b} />
      ${[...series].sort((a, b) => (b.quiet ? 1 : 0) - (a.quiet ? 1 : 0)).map((s) => html`<g class=${s.quiet ? 's-usual' : tone(s)} key=${s.name}><path class=${cx('mark', s.quiet && 'mark--quiet')} d=${path(s.values)} />${Number.isFinite(s.values[now]) && html`<circle class="dot" cx=${X(now)} cy=${Y(s.values[now])} r=${s.quiet ? 3.5 : 4.5} />`}</g>`)}
      ${ends.map((e) => html`<text class="plot__name" key=${e.name} x=${e.x} y=${e.y} text-anchor=${e.end ? 'end' : 'start'}>${e.name}</text>`)}
      ${places.map((k, i) => (i % every === 0 || i === now) && !(i !== now && Math.abs(i - now) * each < 24) && html`<text class=${i === now ? 'plot__here' : ''} x=${X(i)} y=${height - 5} text-anchor="middle">${k.label}</text>`)}
    </svg>`}</div>
    ${(series.length > 2 || band) && html`<ul class="legend">${series.map((s) => html`<li class=${s.quiet ? 's-usual' : tone(s)} key=${s.name}><i class="line"></i>${s.name}</li>`)}${band && html`<li class="legend__band"><i></i>${band.name}</li>`}</ul>`}</figure>`;
}

/** The shape of something, with no figures: the tile beside it has them. */
export function Spark({ values, tint = 'usual', label }) {
  const v = values.filter(Number.isFinite); if (v.length < 2) return null; const lo = Math.min(...v); const hi = Math.max(...v); const X = (i) => 1 + (i / (values.length - 1)) * 94; const Y = (y) => 22 - ((y - lo) / (hi - lo || 1)) * 18; let d = ''; let pen = false; let end = null; values.forEach((y, i) => { if (!Number.isFinite(y)) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(y).toFixed(1)}`; pen = true; end = [X(i), Y(y)]; });
  return html`<svg class=${`sparkline ${tone({ tint })}`} viewBox="0 0 100 26" preserveAspectRatio="none" role=${label ? 'img' : null} aria-label=${label} aria-hidden=${label ? null : 'true'}><path d=${d} /><path class="sparkline__end" d=${`M${end[0]} ${end[1]}h0.01`} /></svg>`;
}

/** The last twelve as bars too small to read off: which way it is going,
 *  and where it is now. The unfinished one is an outline. */
export function Twelve({ values, going, at, tint }) {
  const hi = Math.max(...values.map((v) => v ?? 0)); if (!(hi > 0)) return html`<svg class="twelve" aria-hidden="true"></svg>`; const n = values.length;
  return html`<svg class=${`twelve ${tone({ tint })}`} viewBox=${`0 0 ${n * 7 - 2} 24`} aria-hidden="true">${values.map((v, i) => { const h = v === null ? 0 : Math.max(1, (Math.max(0, v) / hi) * 23); const open = going && i === n - 1; return v === null ? html`<rect class="twelve__none" x=${i * 7} y="23" width="5" height="1" />` : html`<rect class=${cx(open && 'twelve__open', i === at && 'twelve__at')} x=${i * 7 + (open ? 0.5 : 0)} y=${24 - h + (open ? 0.5 : 0)} width=${open ? 4 : 5} height=${Math.max(0.5, h - (open ? 1 : 0))} />`; })}</svg>`;
}

/** A figure that stands for a section: what it is, how much, how that
 *  compares in words, and its shape. Pressing it goes to the section. */
export const Tile = ({ label, icon, value, unit, change, good, spark, href, on }) => html`<a class=${cx('tile', on && 'tile--on')} href=${href}>${icon}<span class="tile__label">${label}</span><span class="tile__value">${value}${unit && html`<small> ${unit}</small>`}</span>${change && html`<span class=${cx('tile__change', good === true && 't-ok', good === false && 't-warn')}>${change}</span>`}${spark}</a>`;

/** What it went on, most first. rows: [{ key, name, tint, value, was,
 *  href }]. `change(now, was)` puts the difference in words. */
export function Ranks({ rows, figure = num, change, label, on, onPick }) {
  const hi = Math.max(...rows.map((r) => Math.max(r.value, 0)), 0.0001);
  return html`<div class="ranks" role="list" aria-label=${label}>${rows.map((r) => { const inside = html`<span class="rank__name">${r.name}</span><span class="rank__fig">${figure(r.value)}</span><span class=${`rank__bar ${tone({ tint: r.tint ?? 0 })}`} aria-hidden="true"><i style=${{ '--v': Math.max(0, r.value) / hi }}></i>${r.was > 0 && html`<b style=${{ '--v': Math.min(1, r.was / hi) }}></b>`}</span>${change && html`<span class="rank__was">${change(r.value, r.was, r)}</span>`}`; const c = cx('rank', on === r.key && 'rank--on');
    return html`<div role="listitem" key=${r.key ?? r.name}>${onPick ? html`<button type="button" class=${c} aria-pressed=${on === r.key ? 'true' : 'false'} onClick=${() => onPick(r.key)}>${inside}</button>` : r.href ? html`<a class=${c} href=${r.href}>${inside}</a>` : html`<div class=${c}>${inside}</div>`}</div>`; })}</div>`;
}

/**
 * Cells darker for more: the hours of a week, or the days of a year.
 * rows: [{ key, label, cells: [value | null | undefined] }]. Null was not
 * measured; undefined is no such day.
 */
export function Grid({ rows, heads, tint, figure = num, label, name, every = 1, at }) {
  const box = useRef(null); const across = heads.length; const flat = rows.flatMap((r, y) => r.cells.map((v, x) => ({ v, x, y }))); const got = flat.filter((c) => Number.isFinite(c.v)); if (!got.length) return html`<p class="t-2">No record yet.</p>`;
  // The top twentieth share the deepest shade, so one odd day does not
  // wash out the rest.
  const list = got.map((c) => c.v).sort((a, b) => a - b); const hi = list[Math.floor((list.length - 1) * 0.95)] || 1; const lo = Math.min(0, list[0]); const top = got.reduce((a, c) => (c.v > a.v ? c : a)); const words = (i) => { const c = flat[i]; return `${name(rows[c.y], c.x)}: ${c.v === undefined ? 'no such day' : c.v === null ? 'not known' : figure(c.v)}`; };
  const place = (e) => { const r = box.current.getBoundingClientRect(); const x = Math.floor(((e.clientX - r.left) / r.width) * across); const y = Math.floor(((e.clientY - r.top) / r.height) * rows.length); const i = flat.findIndex((c) => c.x === x && c.y === y); return i < 0 || flat[i].v === undefined ? null : i; };
  const { now, props } = useScrub({ n: flat.length, at: at ?? flat.indexOf(top), place, name: label, words }); const c = flat[now];
  return html`<figure class=${`plot heat ${tone({ tint })}`} style=${{ '--n': across }}><${Said} name=${name(rows[c.y], c.x)} value=${c.v === undefined ? '-' : c.v === null ? 'Not known' : figure(c.v)}>${c === top && 'The most'}<//>
    <div class="heat__in"><div class="heat__side" aria-hidden="true">${rows.map((r) => html`<span key=${r.key}>${r.label}</span>`)}</div><div class="heat__cells" ref=${box} ...${props}>${flat.map((k, i) => html`<i key=${i} class=${cx(k.v === undefined && 'heat__none', k.v === null && 'heat__gap', i === now && 'heat__on')} style=${Number.isFinite(k.v) ? { '--v': Math.min(1, Math.max(0, (k.v - lo) / (hi - lo || 1))).toFixed(3) } : null}></i>`)}</div>
    <div></div><div class="heat__foot" aria-hidden="true">${heads.map((h, i) => html`<span key=${i}>${i % every === 0 ? h : ''}</span>`)}</div></div>
    <p class="heat__key t-s t-2"><span>Less</span><i style="--v:0.05"></i><i style="--v:0.35"></i><i style="--v:0.65"></i><i style="--v:1"></i><span>More</span></p></figure>`;
}

/** One thing against another, with the line they follow. points: [{ x, y,
 *  now, full }]; the ones of this period stand out. */
export function Against({ points, line, x, y, label, height = 230, tint, nowName, wasName }) {
  const box = useRef(null); const w = useWidth(box); const [on, setOn] = useState(null); const hx = nice(Math.max(...points.map((p) => p.x), 1)); const hy = nice(Math.max(...points.map((p) => p.y), 1)); const pad = { l: room(tick(hy)), r: 8, t: 10, b: 22 }; const X = (v) => pad.l + (v / hx) * (w - pad.l - pad.r); const Y = (v) => pad.t + (1 - v / hy) * (height - pad.t - pad.b);
  const near = (e) => { const r = box.current.getBoundingClientRect(); const mx = e.clientX - r.left; const my = e.clientY - r.top; let b = null; for (const p of points) { const d = (X(p.x) - mx) ** 2 + (Y(p.y) - my) ** 2; if (d < 900 && (!b || d < b.d)) b = { p, d }; } setOn(b?.p ?? null); };
  return html`<figure class=${`chart plot ${tone({ tint })}`}><${Said} name=${on ? on.full : line ? 'The line they follow' : 'Each day'} value=${on ? `${num(on.y, y.digits)} ${y.unit}` : line ? line.words : `${points.length} days`}>${on && `${num(on.x, x.digits)} ${x.unit}`}<//>
    <div class="plot__box" ref=${box}>${w > 0 && html`<svg viewBox=${`0 0 ${w} ${height}`} height=${height} role="img" aria-label=${label} onPointerMove=${near} onPointerDown=${near} onPointerLeave=${(e) => e.pointerType === 'mouse' && setOn(null)}>
      ${[0, hy / 2, hy].map((v, i) => html`<line class=${i ? 'grid' : 'base'} x1=${pad.l} x2=${w - pad.r} y1=${Y(v)} y2=${Y(v)} /><text x=${pad.l - 6} y=${Y(v) + 4} text-anchor="end">${tick(v)}</text>`)}${[0, hx / 2, hx].map((v, i) => html`<text x=${X(v)} y=${height - 5} text-anchor=${i === 2 ? 'end' : i ? 'middle' : 'start'}>${tick(v)}</text>`)}
      ${points.filter((p) => !p.now).map((p) => html`<circle class="plot__was" cx=${X(p.x)} cy=${Y(p.y)} r="3" />`)}${line && html`<line class="base dash" x1=${X(0)} y1=${Y(line.base)} x2=${X(hx)} y2=${Y(Math.min(hy, line.base + line.slope * hx))} />`}${points.filter((p) => p.now).map((p) => html`<circle class="dot" cx=${X(p.x)} cy=${Y(p.y)} r="4.5" />`)}${on && html`<circle class="plot__ring" cx=${X(on.x)} cy=${Y(on.y)} r="8" />`}</svg>`}</div>
    <p class="t-s t-2">Up the side, ${y.name}. Along the bottom, ${x.name}.</p>${nowName && html`<ul class="legend"><li class=${tone({ tint })}><i class="round"></i>${nowName}</li><li class="s-usual"><i class="round"></i>${wasName}</li></ul>`}</figure>`;
}
