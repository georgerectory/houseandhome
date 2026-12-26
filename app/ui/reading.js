// reading.js - words written elsewhere, set to be read. A printed plan
// arrives with its tables laid one cell to a line; notes kept beside the
// code arrive with hashes for headings and bars for tables. Both come out
// as headings, lists, tables and paragraphs, with no word lost.
import { html } from '../vendor/ui.js';
import { styles } from './kit.js';

/** Loaded once, by whoever shows a page of text. */
export const readingStyles = () => styles(import.meta.url, './reading.css');

export const caps = (s) => s.length < 40 && /[A-Z]/.test(s) && s === s.toUpperCase() && !/[.!?]$/.test(s); const figure = (s) => /^[\u00a3\d+\-\u2212(][\d,.\u00a3km%+\-\u2013\u2212 ()to]*$/i.test(s) || /^(-|n\/a|none|nil|tbc)$/i.test(s);
export const sentence = (s) => { const t = String(s ?? '').trim(); return t && t === t.toUpperCase() ? (t[0] + t.slice(1).toLowerCase()).replace(/^(Part|Stage|Room) ([a-z])$/, (_, w, l) => `${w} ${l.toUpperCase()}`) : t; };

/** A table is certain when its headings are in capitals and the cells
 *  come out even, or when every cell past the first in a row is a figure. */
export function tableOf(lines) {
  let n = 0; while (n < lines.length && caps(lines[n])) n += 1;
  if (n >= 2 && n <= 6 && lines.length > n && (lines.length - n) % n === 0 && !lines.slice(n).some(caps)) return grid(lines, n);
  for (let k = 2; k <= 6; k += 1) { if (lines.length % k || lines.length / k < 3) continue; const head = lines.slice(0, k); const rest = lines.slice(k); if (!head.some(figure) && rest.every((c, i) => (i % k === 0 ? !figure(c) : figure(c)))) return grid(lines, k); }
  return null;
}
const grid = (lines, n) => { const rows = []; for (let i = n; i < lines.length; i += n) rows.push(lines.slice(i, i + n)); return { kind: 'table', head: lines.slice(0, n).map(sentence), rows, figures: rows.every((r) => r.slice(1).every(figure)) }; };

const cellsOf = (l) => l.replace(/^\|/, '').replace(/\|$/, '').split('|').map((x) => plain(x.trim()));
/** Marks meant for a machine to set, taken off: the words stay. */
const plain = (s) => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/^>\s+/, '').replace(/\[( |x)\]\s/g, (_, x) => (x === 'x' ? 'Done: ' : 'To do: ')).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '$1 ($2)');

/** Headings, bullets, tables and paragraphs. A line that was only broken
 *  to fit a page is joined back to the one it belongs to. */
export function parse(body) {
  const lines = String(body ?? '').split('\n').map((l) => l.trim()).filter((l) => l && !/^(-{3,}|\*{3,}|```.*)$/.test(l)); if (!lines.length) return []; const whole = tableOf(lines); if (whole) return [whole];
  const out = []; for (const raw of lines) {
    const last = out.at(-1);
    if (raw.startsWith('|')) { const cells = cellsOf(raw); if (cells.every((x) => /^:?-+:?$/.test(x))) continue; if (last?.kind === 'table') last.rows.push(last.head.map((_, i) => (i === last.head.length - 1 ? cells.slice(i).join(' | ') : cells[i]) ?? '')); else out.push({ kind: 'table', head: cells, rows: [], figures: false }); continue; }
    const l = plain(raw); const head = /^#{1,6}\s+(.+)$/.exec(l); const step = /^(\d+)[.)]\s+(.+)$/.exec(l); const dot = /^[-\u2022*]\s+(.+)$/.exec(l);
    if (head) out.push({ kind: 'head', text: head[1] }); else if (step && (last?.kind === 'steps' || lines.some((x) => new RegExp(`^${Number(step[1]) + 1}[.)]\\s`).test(x)))) { if (last?.kind === 'steps') last.items.push(step[2]); else out.push({ kind: 'steps', from: Number(step[1]), items: [step[2]] }); }
    else if (dot) { if (last?.kind === 'list') last.items.push(dot[1]); else out.push({ kind: 'list', items: [dot[1]] }); } else if (caps(l)) out.push({ kind: 'head', text: sentence(l) });
    else if (last?.kind === 'text' && !/[.!?:;]$/.test(last.text) && /^[a-z(]/.test(l)) last.text += ` ${l}`; else out.push({ kind: 'text', text: l }); }
  return out;
}

/** Text cut where the words searched for are, to mark them. */
export function marked(text, q) { const words = q.split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); if (!words.length) return [{ t: text }]; return String(text).split(new RegExp(`(${words.join('|')})`, 'ig')).filter(Boolean).map((t, i, l) => ({ t, on: new RegExp(`^(${words.join('|')})$`, 'i').test(t) })); }

const Table = ({ b }) => html`<div class=${b.figures ? 'scroll-x' : ''}><table class=${`reading-table${b.figures ? ' reading-table--figures' : ''}`}><thead><tr>${b.head.map((h, i) => html`<th scope="col" key=${i}>${h}</th>`)}</tr></thead><tbody>${b.rows.map((r, i) => html`<tr key=${i}>${r.map((x, k) => (k ? html`<td key=${k} data-head=${b.head[k]}>${x}</td>` : html`<th scope="row" key=${k}>${x}</th>`))}</tr>`)}</tbody></table></div>`;
/** On a phone each row of a table stands on its own, its cells named; with
 *  room to spare it is a table. Rows of figures are always a table. */
export const Block = ({ b }) => (b.kind === 'head' ? html`<h3>${b.text}</h3>` : b.kind === 'list' ? html`<ul>${b.items.map((x, i) => html`<li key=${i}>${x}</li>`)}</ul>` : b.kind === 'steps' ? html`<ol start=${b.from}>${b.items.map((x, i) => html`<li key=${i}>${x}</li>`)}</ol>` : b.kind === 'table' ? html`<${Table} b=${b} />` : html`<p>${b.text}</p>`);
export const Words = ({ of }) => html`<div class="reading">${parse(of).map((b, i) => html`<${Block} key=${i} b=${b} />`)}</div>`;
