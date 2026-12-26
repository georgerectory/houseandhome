// read.js - turning a document's plain text back into something to read.
// Pure. The body came out of a printed plan with a table laid one cell to
// a line, so a table is put back only where the lines prove there is one;
// anything else stays the words that were written, in order.
import { TRUSTED } from '../../engine/format.js';
import { isOpen, jobsOf, nice } from '../../home/plans/plan.js';
import { roomsNamed } from '../../home/plans/ties.js';

const caps = (s) => s.length < 40 && /[A-Z]/.test(s) && s === s.toUpperCase() && !/[.!?]$/.test(s); const figure = (s) => /^[\u00a3\d+\-\u2212(][\d,.\u00a3km%+\-\u2013\u2212 ()to]*$/i.test(s) || /^(-|n\/a|none|nil|tbc)$/i.test(s);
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

/** Headings, bullets, tables and paragraphs. A line that was only broken
 *  to fit a page is joined back to the one it belongs to. */
export function parse(body) {
  const lines = String(body ?? '').split('\n').map((l) => l.trim()).filter(Boolean); if (!lines.length) return []; const whole = tableOf(lines); if (whole) return [whole];
  const out = []; for (const l of lines) { const last = out.at(-1); const dot = /^[-\u2022*]\s+(.+)$/.exec(l);
    if (dot) { if (last?.kind === 'list') last.items.push(dot[1]); else out.push({ kind: 'list', items: [dot[1]] }); } else if (caps(l)) out.push({ kind: 'head', text: sentence(l) });
    else if (last?.kind === 'text' && !/[.!?:;]$/.test(last.text) && /^[a-z(]/.test(l)) last.text += ` ${l}`; else out.push({ kind: 'text', text: l }); }
  return out;
}

const partOf = (s) => sentence(String(s.part ?? '').split('\u00b7')[0].trim()) || 'The rest';
/** Sections in the order they were written, under their parts. */
export function contents(sections) { const out = []; for (const s of [...sections].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))) { const label = partOf(s); const g = out.find((x) => x.label === label); if (g) g.items.push(s); else out.push({ label, items: [s] }); } return out; }
/** Reading order, which is the contents order and not just the numbers. */
export const inOrder = (sections) => contents(sections).flatMap((g) => g.items);
/** The sections that hold every word, titles first, with the line that
 *  matched so somebody can tell which they wanted. */
export function find(sections, q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return []; const has = (t, w) => String(t ?? '').toLowerCase().includes(w);
  return sections.filter((s) => words.every((w) => has(s.title, w) || has(s.lede, w) || has(s.body, w))).map((s) => ({ s, first: words.every((w) => has(s.title, w)), line: [s.lede, ...String(s.body ?? '').split('\n')].find((l) => l && !caps(l) && words.some((w) => has(l, w))) ?? s.lede })).sort((a, b) => Number(b.first) - Number(a.first) || (a.s.sort_order ?? 0) - (b.s.sort_order ?? 0));
}
/** Text cut where the words searched for are, to mark them. */
export function marked(text, q) { const words = q.split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); if (!words.length) return [{ t: text }]; return String(text).split(new RegExp(`(${words.join('|')})`, 'ig')).filter(Boolean).map((t, i, l) => ({ t, on: new RegExp(`^(${words.join('|')})$`, 'i').test(t) })); }

/** Every state a figure can be in. Whether it counts is asked of the one
 *  list the sums use, so this page cannot say otherwise. */
export const SURE = [['confirmed', 'Confirmed', 'One of you said so'], ['actual', 'Paid', 'A receipt, or a measurement'], ['quoted', 'Quoted', 'A price in writing from somebody named'], ['researched', 'Looked up', 'Found somewhere, with a date'], ['drafted', 'A guess', 'Claude wrote it'], ['carried_over', 'From before', 'Brought from the old system, never checked']];

/** What this system is and how it decides, kept with the code because it
 *  is about the code. */
export const SYSTEM = [
  { id: 'how-changes', title: 'How anything changes', lede: 'Say it to Claude. There is no form to fill in.', body: 'Everything about the work is added, changed and decided in conversation, and written straight to the database. These pages show the result.\nThe parts of the app that run the house, such as lights, shopping and jobs, are changed by pressing them.', to: [['#/house', 'House'], ['#/shopping', 'Shopping'], ['#/chores', 'Jobs']] },
  { id: 'how-order', title: 'How the work is put in order', lede: 'Worked out, never typed.', body: 'MARK\nOUT OF\nWHAT IT SAYS\nThe room\n5\nHow much this room matters now\nWhat it is for\n5\nSafe comes before pretty\nWhat it buys\n5\nWhat the house gets out of it' , more: 'The three are multiplied, so one low mark holds a job down: a cosmetic job in the best room does not beat a safety job in the worst.\nA job that frees others moves up. One that waits moves down. Work that stops the house getting worse climbs as it ages. Every job shows its own sum.', to: [['#/projects?tab=all', 'All the work, in order'], ['#/drawings?view=register', 'How much each room matters']] },
  { id: 'how-money', title: 'How money is shared out', lede: 'One pot, one list.', body: 'Jobs and things to buy are one list and share one pot, so the two never drift apart.\nEach deposit goes mostly to the top of the list, less to each one down, and a small equal share to everything so that nothing stands still.\nWhen something is paid for it leaves the list and the rest move faster.', to: [['#/money', 'The pot'], ['#/buying', 'Things to buy']] },
  { id: 'how-sure', title: 'How sure a figure is', lede: 'A figure nobody stands behind says so, and decides nothing.', body: ['STATE', 'COUNTED', 'MEANS', ...SURE.flatMap(([key, name, means]) => [name, TRUSTED.has(key) ? 'Yes' : 'No', means])].join('\n'), more: 'A price shown as about is one that does not count yet.', to: [['#/money?tab=costs', 'What the work costs', 'And how much of it is a guess'], ['#/drawings?view=check', 'How far to trust the drawings']] },
].map((s, i) => ({ ...s, part: 'How this works', sort_order: 9000 + i, confidence: null }));

// --- What is here now, read from the plans ------------------------------
const and = (l) => l.join(', ');
/** Where things are, a room to a line. The squares are the register's. */
function whereabouts(d) {
  const things = (d.assets ?? []).filter((a) => a.status !== 'retired'); const stores = d.storage ?? []; if (!things.length && !stores.length) return null; const keys = new Set((d.rooms ?? []).map((r) => r.key)); const rooms = [...(d.rooms ?? []), { key: null, name: 'No room recorded' }];
  const rows = rooms.map((r) => { const mine = (x) => (r.key === null ? !keys.has(x.room_key) : x.room_key === r.key); const have = things.filter(mine); return [r.name, and([...have.filter((a) => a.status !== 'wanted').map((a) => a.name), ...stores.filter(mine).map((s) => (s.label_code ? `${s.name} (label ${s.label_code})` : s.name))]), and(have.filter((a) => a.status === 'wanted').map((a) => a.name))]; }).filter((r) => r[1] || r[2]);
  return { id: 'where-things-are', title: 'Where things are', lede: `${things.length} things and ${stores.length} stores, room by room.`, body: rows.map(([a, ...b]) => `${a}: ${and(b.filter(Boolean))}`).join('\n'), table: { kind: 'table', head: ['Room', 'Here', 'Not bought yet'], rows, figures: false }, to: [['#/drawings?view=register', 'The register', 'Each one with its square, its state and how sure the record is'], ['#/drawings', 'The plan', 'Every one as a pin']] };
}
/** Open work by kind. Counted the way Projects counts it, so that the two
 *  pages never give different numbers. */
function onTheList(d) {
  const { live, parked } = jobsOf(d.items ?? []); const buys = (d.items ?? []).filter((i) => i.kind === 'purchase' && isOpen(i)); if (!live.length && !parked.length && !buys.length) return null; const by = new Map(); for (const i of live) by.set(i.kind, (by.get(i.kind) ?? 0) + 1);
  const counts = [...[...by].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k, n]) => [nice(k), n, `#/projects?tab=all&kind=${encodeURIComponent(k)}`]), ...(parked.length ? [['Parked', parked.length, '#/projects?tab=all']] : []), ...(buys.length ? [['Things to buy', buys.length, '#/buying']] : [])];
  const open = [...live, ...parked, ...buys]; const priced = open.filter((i) => i.cost_expected != null); const sure = priced.filter((i) => TRUSTED.has(i.cost_confidence)).length;
  return { id: 'on-the-list', title: 'What is on the list', lede: `${live.length} jobs to do, ${parked.length ? `${parked.length} parked, ` : ''}and ${buys.length} on the buying list.`, body: counts.map(([k, n]) => `${k}: ${n}`).join('\n'), counts, more: `${sure} of the ${open.length} have a price that counts. The other ${priced.length - sure} are a guess, or were only looked up.${open.length > priced.length ? ` ${open.length - priced.length} have none at all.` : ''}`, to: [['#/handbook/how-sure', 'How sure a figure is']] };
}
export const here = (d) => [whereabouts(d), onTheList(d)].filter(Boolean).map((s, i) => ({ ...s, part: 'This house', sort_order: i, confidence: null }));

/** Where to go for what a section is about: what it says itself, then
 *  the rooms, jobs, equipment and materials it names. */
export function leadsTo(s, d) {
  const out = (s.to ?? []).map(([href, title, sub]) => ({ href, title, sub: sub ?? null })); if (s.table || s.counts || s.to) return out; const text = [s.title, s.lede, s.body, ...(s.facts ?? []).map((f) => `${f.fact} ${f.detail ?? ''}`)].filter(Boolean).join('\n'); const has = (list, name) => roomsNamed(text, list.filter((x) => String(x[name] ?? '').length > 3).map((x) => ({ ...x, name: x[name] })));
  for (const i of has((d.items ?? []).filter((x) => x.kind !== 'purchase' && isOpen(x)), 'title')) out.push({ href: `#/projects/${encodeURIComponent(i.id)}`, title: i.title, sub: 'The job' });
  for (const r of has((d.rooms ?? []).filter((x) => (d.items ?? []).some((i) => i.room_name === x.name)), 'name')) out.push({ href: `#/projects?tab=all&room=${encodeURIComponent(r.name)}`, title: r.name, sub: 'The work there' });
  for (const m of has(d.theme_book ?? [], 'name')) out.push({ href: `#/materials/${encodeURIComponent(m.id)}`, title: m.name, sub: 'What to ask for' });
  const kit = has(d.assets ?? [], 'name'); if (kit.length) out.push({ href: '#/drawings?view=register', title: and(kit.map((a) => a.name)), sub: 'In the register' });
  return out.slice(0, 6);
}
