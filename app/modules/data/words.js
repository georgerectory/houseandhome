// words.js - how the figures on the Data screen are said.
import { say } from '../../shell/words.js';
import { beside, brief, called, yearBefore } from '../../domain/period.js';
import { today } from '../../data/store.js';

const whole = (v, d = 0) => v.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
/** Pounds where pence would claim too much: a difference, an average. */
const round = (v) => `\u00a3${whole(Math.round(Math.abs(v)))}`;
/** A figure alone, for beside its unit. */
export const bare = (m, v) => (v === null || v === undefined ? 'Not known' : m.money ? (v === 0 ? '\u00a30' : say.pounds(v)) : m.unit === 'degrees' ? whole(v, 1) : m.unit === 'kWh' && Math.abs(v) < 10 ? whole(v, 1) : whole(Math.round(v)));
const ONE = { jobs: 'job', dinners: 'dinner', litres: 'litre' };
export const unitOf = (m, v) => (m.money || v === null || v === undefined ? '' : Math.round(v) === 1 && ONE[m.unit] ? ONE[m.unit] : m.unit);
/** A figure and its unit in one. */
export const amountOf = (m) => (v) => (v === null || v === undefined ? 'Not known' : m.money ? bare(m, v) : m.unit === '%' ? `${whole(v)}%` : `${bare(m, v)} ${unitOf(m, v)}`);
/** The short figure up the side of a chart. */
export const axis = (m) => (v) => (m.money ? `\u00a3${whole(v, v % 1 ? 1 : 0)}` : whole(v, v % 1 ? 1 : 0));

const THIS = { week: 'this week', month: 'this month', year: 'this year' };
export const span = (p) => (p.going ? `so far ${THIS[p.unit]}` : p.unit === 'week' ? `from ${called(p, today())}` : `in ${called(p, today())}`);
/** What it was set against, to go after "than" or "as". */
export function them(which, p) {
  const t = today(); if (which === 'usual') return 'usual'; const o = which === 'year' ? yearBefore(p, t) : beside(p, -1, t);
  if (p.unit === 'week') return which === 'year' ? (p.going ? 'the same week last year' : 'the same week a year before') : p.going ? 'last week' : 'the week before'; if (p.unit === 'year') return o.name;
  const name = called(o, `${p.name}-28`); return which === 'year' && p.going ? `last ${name.split(' ')[0]}` : name;
}
const SOON = { early: 'Too early to say', gaps: 'Too many days not recorded to compare', none: '', soon: 'Too soon to say what is usual' };
/** A comparison in words: "12% less than last January". */
export function said(m, c, p) {
  if (!c.which) return SOON[c.why] ?? ''; const o = them(c.which, p); const as = o === 'usual' ? 'as usual' : `as ${o}`;
  if (m.id === 'warmth') return Math.abs(c.by) < 0.3 ? `About the same ${as}` : `${whole(Math.abs(c.by), 1)} degrees ${c.by > 0 ? 'warmer' : 'cooler'} than ${o}`;
  if (m.id === 'damp') return Math.abs(c.by) < 2 ? `About the same ${as}` : `${whole(Math.abs(c.by))} points ${c.by > 0 ? 'damper' : 'drier'} than ${o}`;
  const more = c.by > 0 ? 'more' : 'less'; if (!m.unit || m.money) return Math.abs(c.by) < 1 || Math.abs(c.share ?? 1) < 0.02 ? `About the same ${as}` : `${round(c.by)} ${more} than ${o}`;
  if (m.group === 'everyday') { const n = Math.round(Math.abs(c.by)); return n === 0 ? `The same ${as}` : `${n} ${c.by > 0 ? 'more' : 'fewer'} than ${o}`; }
  if (c.share === null) return ''; const pc = Math.round(Math.abs(c.share) * 100); return pc < 3 ? `About the same ${as}` : `${pc}% ${more} than ${o}`;
}
/** The same where what it is set against is named beside it already. */
export const plainly = (m, c, p) => said(m, c, p).replace(/ (than|as) .*$/, '');
/** Good, bad or neither, for the colour of the words beside it: only
 *  where one way is plainly better, and only when it is a real change. A
 *  sort of spending is neither: a holiday not taken is no triumph. */
export const good = (m, c) => (!c.which || !m.better || m.kind || Math.abs(c.share ?? 0) < 0.1 ? null : (c.by < 0) === (m.better === 'less'));

/** What a line says when there is nothing to set it against: over a year,
 *  what it comes to a month. */
export const each = (m, r, p) => { if (r.value === null || p.unit !== 'year' || m.mode !== 'sum') return ''; const n = r.n / 30.4; return n < 2 ? '' : `About ${amountOf(m)(r.value / n)} a month`; };
export const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
/** Why something moved, in one plain sentence. */
export function reason(x, p) {
  const b = x.because; const more = x.by > 0; const usually = x.c.which === 'usual' ? 'usually' : `${them(x.c.which, p)}:`;
  if (b.is === 'one') return `Mostly ${b.of.shop || b.of.what}, ${say.pounds(b.of.amount)} on ${say.date(b.of.on)}`;
  if (b.is === 'count') return `Paid for ${times(b.now)}, ${usually} ${times(b.was)}`.replace('Paid for 0 times', 'Nothing paid');
  if (b.is === 'size') return `${round(b.now)} each time, ${usually} ${round(b.was)}`;
  const part = [['price', Math.abs(b.price), more ? 'the price went up' : 'the price came down'], ['weather', Math.abs(b.weather), b.colder ? 'it was colder' : 'it was milder'], ['use', Math.abs(b.use), b.use > 0 ? 'more was used' : 'less was used']].filter(([k]) => Math.sign(b[k]) === Math.sign(b.by)).sort((a, z) => z[1] - a[1]); if (!part.length) return '';
  return part[0][1] > Math.abs(b.by) * 0.75 || part.length < 2 ? `Because ${part[0][2]}` : `Mostly because ${part[0][2]}; ${part[1][2]} too`;
}
export { brief, called, round };
