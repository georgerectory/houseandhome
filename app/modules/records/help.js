// help.js - what a record is, when it runs out, and finding one.
import { daysBetween } from '../../kernel/time.js';
import { purpose } from '../../kernel/places.js';

export const KIND = { warranty: 'Warranty', manual: 'Manual', certificate: 'Certificate', insurance: 'Insurance', mot: 'MOT', papers: 'Papers', where: 'Where it is', finish: 'Finish', number: 'Number' };
export const kindOf = (r) => KIND[r.kind] ?? (r.kind ? r.kind[0].toUpperCase() + r.kind.slice(1) : 'Record');
export const SOON = 90;
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
/** "Stopcock: under the sink" is a thing and its answer. */
export function split(title) { const i = title.indexOf(': '); return i < 0 ? { name: title, answer: null } : { name: title.slice(0, i), answer: cap(title.slice(i + 2)) }; }

export const left = (r, today) => (r.ends_on ? daysBetween(today, r.ends_on) : null);
/** What has run out or will within `days`, soonest first. */
export const runningOut = (records, today, days = SOON) => records.filter((r) => r.status === 'active' && r.ends_on && left(r, today) <= days).sort((a, b) => (a.ends_on < b.ends_on ? -1 : 1));
/** How much of its life has gone, 0 to 1, or null when its start is not known. */
export const used = (r, today) => { if (!r.starts_on || !r.ends_on) return null; const all = daysBetween(r.starts_on, r.ends_on); return all > 0 ? Math.min(1, Math.max(0, daysBetween(r.starts_on, today) / all)) : null; };
/** Some things are renewed for a year at a time; a warranty is not. */
export const renews = (r) => ['insurance', 'mot', 'certificate'].includes(r.kind) && !!r.ends_on;
/** The same day next year. 29 February becomes the 28th. */
export function aYearOn(key) { const y = +key.slice(0, 4) + 1; const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; return key.slice(5) === '02-29' && !leap ? `${y}-02-28` : `${y}${key.slice(4)}`; }
export const renewal = (r) => ({ starts_on: r.ends_on, ends_on: aYearOn(r.ends_on) });

const GROUPS = [{ id: 'where', title: 'Where and which', icon: 'eye', kinds: ['where', 'finish', 'number'] }, { id: 'papers', title: 'Papers', icon: 'records', kinds: null }, { id: 'cover', title: 'Warranties and manuals', icon: 'handbook', kinds: ['warranty', 'manual'] }];
export const groupOf = (r) => (GROUPS.find((g) => g.kinds?.includes(r.kind)) ?? GROUPS[1]).id;
export const grouped = (records) => GROUPS.map((g) => ({ ...g, list: records.filter((r) => groupOf(r) === g.id).sort((a, b) => a.title.localeCompare(b.title)) })).filter((g) => g.list.length);

/** Every word typed has to be somewhere in what is written down. */
export function find(list, q) { const w = q.toLowerCase().split(/\s+/).filter(Boolean); return list.filter((r) => { const hay = [r.title, r.service, r.kind && kindOf(r), r.category, r.device?.replaceAll('_', ' '), r.notes, r.where_kept].filter(Boolean).join(' ').toLowerCase(); return w.every((k) => hay.includes(k)); }); }

const words = (s) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
const SAID = { kitchen: 'kitchen', hall: 'hall', hallway: 'hall', bathroom: 'bathroom', utility: 'utility', study: 'office', office: 'office', loo: 'wc', lounge: 'living', larder: 'store' };
/** The room a note names: by its own name, longest first, or by what it
 *  is for when there is no doubt which is meant. */
export function roomNamed(text, rooms) {
  const t = words(text); const own = [...rooms].sort((a, b) => b.name.length - a.name.length).find((r) => t.includes(words(r.name))); if (own) return own;
  for (const w of t.trim().split(' ')) { const of = SAID[w] ? rooms.filter((r) => purpose(r) === SAID[w]) : []; const called = of.find((r) => words(r.name).startsWith(` ${w}`) || words(r.name).startsWith(` ${SAID[w]}`)); if (called || of.length === 1) return called ?? of[0]; } return null;
}
