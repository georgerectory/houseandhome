// edit.js - what can be said about each everyday thing, and the one sheet
// that adds it or puts it right. A payment and a meter reading are here,
// being things that happened. What something ought to cost is not: that is
// changed in conversation, where there is a reason to write down.
import { html } from '../vendor/ui.js';
import { Sheet, Button, say as toast } from '../ui/kit.js';
import { Form } from '../ui/form.js';
import { add, close, patch, rows, today } from '../data/store.js';
import { members } from '../data/session.js';
import { goals, shared, viewer } from '../data/mine.js';
import { home, pretend } from './runtime.js';
import { PURPOSES, purpose } from '../kernel/places.js';
import { sayEvery } from '../domain/chores.js';
import { beginsOn } from '../domain/goals.js';
import { AISLES } from '../domain/shopping.js';
import { KINDS_OF_SPEND } from '../domain/spend.js';
import { reads } from '../domain/use.js';
import { MONTHS } from '../shell/words.js';

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const text = (key, label, x = {}) => ({ key, label, ...x });
const initials = (name) => { const w = String(name ?? '').trim().split(/\s+/); return (w.length > 1 ? w[0][0] + w.at(-1)[0] : w[0]?.[0] ?? '?').toUpperCase(); };
/** Choices for a number, with whatever it is now if that is not one of them. */
const some = (list, now, word) => [...new Set([...list, ...(now ? [Number(now)] : [])])].sort((a, b) => a - b).map((n) => ({ id: n, label: word(n) }));

/** The rooms this household has, by what they are for, so a job follows
 *  it to the next house. */
function roomsHere(now = []) { const h = home.value; const has = h && !pretend.value ? new Set(h.building.rooms.map(purpose)) : null; const list = Object.entries(PURPOSES).filter(([id]) => !has || has.has(id) || now.includes(id)).map(([id, label]) => ({ id, label })); return [...list, ...now.filter((id) => !PURPOSES[id]).map((id) => ({ id, label: h?.building.rooms.find((r) => r.id === id)?.name ?? cap(id.replaceAll('_', ' ')) }))]; }
function machines(now) { const all = home.value && !pretend.value ? home.value.house.devices : []; const list = all.map((d) => ({ id: all.filter((x) => x.kind === d.kind).length === 1 ? d.kind : d.id, label: d.name })); return [{ id: null, label: 'Nothing in particular' }, ...list, ...(now && !list.some((x) => x.id === now) ? [{ id: now, label: cap(now.replaceAll('_', ' ')) }] : [])]; }

const TARGET = { weekly: 'Times a week', count: 'How many in the year', measure: 'The figure to reach', avoid: 'Clear days to aim for' };
const KIND = [{ id: 'warranty', label: 'Warranty' }, { id: 'manual', label: 'Manual' }, { id: 'certificate', label: 'Certificate' }, { id: 'insurance', label: 'Insurance' }, { id: 'mot', label: 'MOT' }, { id: 'papers', label: 'Papers' }, { id: 'where', label: 'Where something is' }, { id: 'finish', label: 'Paint or finish' }, { id: 'number', label: 'A number to keep' }, { id: 'other', label: 'Something else' }];

const METER = [{ id: 'electricity', label: 'Electricity' }, { id: 'electricity_night', label: 'Electricity, night rate' }, { id: 'gas', label: 'Gas' }, { id: 'water', label: 'Water' }];

/** { one, name(row), fields(row), start(), away } for each list. */
export const FORMS = {
  people: {
    one: 'person', name: (r) => r.name, away: (r) => r.kind !== 'member',
    fields: (r) => [text('name', 'Name', { must: true, out: (v) => ({ name: v, initials: initials(v) }) }), ...(r?.kind === 'member' ? [] : [text('relation', 'Who they are to you', { like: 'Sister, neighbour, work' }), text('trade', 'Their trade, if that is why', { like: 'Plumber' })]),
      { key: 'birthday', label: 'Birthday', type: 'day', hint: 'The year can be left out' }, text('phone', 'Phone', { type: 'tel' }), text('email', 'Email', { type: 'email' }), text('address', 'Address', { type: 'long', rows: 2 }), text('notes', 'Worth remembering', { type: 'long' }), ...(r ? [] : [{ key: 'card_list', label: 'On the Christmas card list', type: 'yes' }])],
    start: () => ({ kind: 'contact' }),
  },
  occasions: {
    one: 'day', name: (r) => r.title, away: () => true,
    fields: () => [text('title', 'What it is', { must: true, like: 'Anniversary' }), { key: 'day', label: 'When, every year', type: 'day', noYear: true, must: true, get: (r) => (r.month ? `1896-${String(r.month).padStart(2, '0')}-${String(r.day).padStart(2, '0')}` : null), out: (v) => ({ month: +v.slice(5, 7), day: +v.slice(8) }) }, { key: 'presents', label: 'Presents are given', type: 'yes' }, { key: 'cards', label: 'A card is sent', type: 'yes' }],
    start: () => ({ kind: 'other' }),
  },
  chores: {
    one: 'job', name: (r) => r.title, away: () => true,
    fields: (r) => [text('title', 'The job', { must: true, like: 'Clean the bath' }), { key: 'every_days', label: 'How often', type: 'pick', blank: 7, options: some([1, 2, 3, 7, 14, 21, 30, 61, 91, 182, 365], r?.every_days, (n) => cap(sayEvery(n))) }, { key: 'minutes', label: 'About how many minutes', type: 'number', must: true, min: 1, blank: 10 }, { key: 'rooms', label: 'Which rooms', type: 'many', options: roomsHere(r?.rooms) }, { key: 'kind', label: 'What sort of job', type: 'pick', blank: 'clean', options: [{ id: 'clean', label: 'Cleaning' }, { id: 'look after', label: 'Looking after the house' }, { id: 'outside', label: 'Outside' }, { id: 'admin', label: 'Paperwork' }] },
      ...(members.value.length > 1 && !r ? [{ key: 'assigned_to', label: 'Who usually does it', type: 'pick', options: [{ id: null, label: 'Whoever is free' }, ...members.value.map((m) => ({ id: m.id, label: m.name }))] }] : []), { key: 'months', label: 'Only in these months', type: 'many', hint: 'None pressed means all year', options: MONTHS.map((m, i) => ({ id: i + 1, label: m.slice(0, 3) })), out: (v) => ({ months: v.length ? [...v].sort((a, b) => a - b) : null }) }],
    start: () => ({}),
  },
  records: {
    one: 'record', name: (r) => r.title, away: () => false,
    fields: (r) => [text('title', 'What it is', { must: true, like: 'Boiler, or Stopcock: under the sink' }), { key: 'kind', label: 'What sort of thing', type: 'pick', blank: 'papers', options: KIND.some((k) => k.id === r?.kind) || !r?.kind ? KIND : [...KIND, { id: r.kind, label: cap(r.kind) }] }, { key: 'device', label: 'What it is about', type: 'pick', options: machines(r?.device) }, text('starts_on', 'From', { type: 'date' }), text('ends_on', 'Until', { type: 'date' }), text('url', 'A link to it', { type: 'url' }), text('notes', 'Worth remembering', { type: 'long' })],
    start: () => ({}),
  },
  logins: {
    one: 'login', name: (r) => r.service, away: () => false,
    fields: () => [text('service', 'What it is for', { must: true, like: 'Broadband' }), text('category', 'Sort', { like: 'Home, money, files' }), text('notes', 'Signs in as', { hint: 'Which email or username. Never the password' }), text('where_kept', 'Where the password is', { like: 'Password manager', hint: 'Where it is kept, never what it is' }), { key: 'two_step', label: 'A second step when signing in', type: 'pick', options: [{ id: null, label: 'Not known' }, { id: true, label: 'Yes' }, { id: false, label: 'No' }] }],
    start: () => ({ reviewed_on: today() }),
  },
  goals: {
    one: 'goal', name: (r) => r.title, away: () => false,
    fields: () => [text('title', 'The goal', { must: true }), { key: 'kind', label: 'What sort of goal', type: 'pick', blank: 'once', options: [{ id: 'once', label: 'To do once' }, { id: 'weekly', label: 'Every week' }, { id: 'count', label: 'So many in the year' }, { id: 'measure', label: 'A figure to reach' }, { id: 'avoid', label: 'To leave behind' }] },
      { key: 'target', label: (v) => TARGET[v.kind] ?? 'How many', type: 'number', must: true, min: 0, blank: 1, show: (v) => v.kind !== 'once' }, text('unit', 'Counted in', { like: 'miles, books, lbs', show: (v) => ['count', 'measure'].includes(v.kind) }), { key: 'start_value', label: 'Where it starts from', type: 'number', hint: 'Leave it out to start from the first reading', show: (v) => v.kind === 'measure' }, text('starts_on', 'From', { type: 'date', show: (v) => v.kind !== 'once', out: (v) => ({ starts_on: v, ...(v ? { year: +v.slice(0, 4) } : {}) }) }), text('note', 'Why, or how', { type: 'long' }),
      ...(members.value.length > 1 ? [{ key: 'both', label: members.value.length === 2 ? 'For both of us' : 'For all of us', type: 'yes', hint: 'Otherwise nobody else sees it', get: (r) => 'owner' in r && !r.owner, out: (v) => (v ? { owner: null, private: false } : { owner: viewer(), private: true }) }] : [])],
    start: () => ({ owner: viewer(), private: true, year: +beginsOn(today()).slice(0, 4), starts_on: beginsOn(today()), sort: Math.min(9999, goals().length) }),
  },
  events: {
    one: 'date', name: (r) => r.title, away: () => false,
    fields: () => [text('title', 'What it is', { must: true }), text('location', 'Where'), text('notes', 'Worth remembering', { type: 'long' }), { key: 'blocks', label: 'Does it take up the day?', type: 'pick', hint: 'Whether the day still counts as clear for something big', options: [{ id: null, label: 'Go by how long it is' }, { id: true, label: 'Yes, all of it' }, { id: false, label: 'No' }] }],
  },
  products: {
    one: 'thing', name: (r) => r.name, away: () => true,
    fields: (r) => [text('name', 'What it is', { must: true }), { key: 'aisle', label: 'Where in the shop', type: 'pick', blank: 'Other', options: [...AISLES, ...(r?.aisle && !AISLES.includes(r.aisle) ? [r.aisle] : [])].map((a) => ({ id: a, label: a })) }, text('shop', 'Bought from'), { key: 'reorder_interval_days', label: 'How often it is bought', type: 'pick', options: [{ id: null, label: 'Now and then' }, ...some([3, 7, 10, 14, 21, 30, 61, 91, 182, 365], r?.reorder_interval_days, (n) => cap(sayEvery(n)))] }],
    start: () => ({}),
  },
  spend: {
    one: 'payment', name: (r) => r.what, away: () => true,
    fields: (r) => { const them = members.value.filter((m) => m.id !== viewer()); return [{ key: 'amount', label: 'How much, in pounds', type: 'number', must: true, hint: 'A minus is money back', check: (v) => (v === 0 ? 'More than nothing' : Math.abs(v) >= 1e8 ? 'That is too much to be right' : null), out: (v) => ({ amount: Math.round(v * 100) / 100 }) }, text('what', 'Who was paid, or what it was', { must: true, like: 'Bakery' }), { key: 'category', label: 'What sort of thing', type: 'pick', blank: 'groceries', options: KINDS_OF_SPEND.map((k) => ({ id: k.id, label: k.name })) }, text('on_date', 'When', { type: 'date', must: true, blank: today() }),
      ...(members.value.length > 1 ? [{ key: 'paid_by', label: 'Who paid', type: 'pick', options: [{ id: null, label: 'Both, or it does not matter' }, ...members.value.map((m) => ({ id: m.id, label: m.name }))] }] : []),
      ...(viewer() && them.length ? [them.length === 1 ? { key: 'hidden_from', label: `Keep it from ${them[0].name}`, type: 'yes', hint: 'It is left out of what they see, totals too', show: (v) => v.category === 'presents' || !!r?.hidden_from, get: (x) => !!x.hidden_from, out: (v) => ({ hidden_from: v ? them[0].id : null }) } : { key: 'hidden_from', label: 'Keep it from', type: 'pick', show: (v) => v.category === 'presents' || !!r?.hidden_from, options: [{ id: null, label: 'Nobody' }, ...them.map((m) => ({ id: m.id, label: m.name }))] }] : [])]; },
    start: () => ({ source: 'typed' }),
  },
  readings: {
    one: 'meter reading', name: (r) => METER.find((m) => m.id === r.meter)?.label ?? 'Reading', away: () => true,
    fields: (r) => [{ key: 'meter', label: 'Which meter', type: 'pick', blank: 'electricity', options: METER }, { key: 'value', label: 'What it says', type: 'number', must: true, min: 0, hint: 'All the figures before the point, and any after it', check: (v, all) => { const last = reads(rows('readings'), all.meter).findLast((x) => x.id !== r?.id && x.on_date <= (all.on_date || today())); return last && !all.new_meter && v < last.value ? `Less than last time, ${last.value.toLocaleString('en-GB')}. Turn on the last switch if the meter was changed` : null; } },
      { key: 'unit', label: 'Counted in', type: 'pick', blank: 'm3', show: (v) => v.meter === 'gas' || v.meter === 'water', options: [{ id: 'm3', label: 'Cubic metres, m\u00b3' }, { id: 'ft3', label: 'Hundreds of cubic feet, ft\u00b3' }, { id: 'kwh', label: 'kWh' }] }, text('on_date', 'When it was read', { type: 'date', must: true, blank: today() }), { key: 'estimated', label: 'Estimated, not read', type: 'yes' }, { key: 'new_meter', label: 'The first reading of a new meter', type: 'yes' }],
    start: () => ({}),
  },
  inbox: { one: 'note', name: () => 'Note', away: () => true, fields: () => [text('text', 'For Claude', { type: 'long', rows: 5, must: true })], start: () => ({}) },
};
/** May this screen change what is written down? Not one on the wall. */
export const mayEdit = () => !shared();

/** Add one, or put one right. `keep` takes the changes instead of the
 *  store, for a list with a way of its own of being changed. */
export function EditSheet({ list, row = null, with: given = {}, title, keep, onClose, onKept }) {
  const f = FORMS[list]; const fields = f.fields(row);
  const put = (c) => {
    if (keep) { keep(c); onClose(); return; }
    if (row) { if (Object.keys(c).length) { const d = patch(list, row.id, c); toast(`${f.name({ ...row, ...c })}: changed`, { undo: d.undo }); } onClose(); return; }
    const d = add(list, { ...f.start?.(), ...given, ...c }); toast(`${f.name(d.row)}: added`, { undo: d.undo }); onClose(); onKept?.(d.row);
  };
  const away = () => { const d = close(list, row.id); toast(`${f.name(row)}: put away`, { undo: d.undo }); onClose(true); };
  return html`<${Sheet} title=${title ?? (row ? `Change ${f.name(row)}` : `Add a ${f.one}`)} onClose=${() => onClose()}><${Form} fields=${fields} row=${row ?? given} fresh=${!row} word=${row ? 'Save' : 'Add'} onKeep=${put} onCancel=${() => onClose()} />
    ${row && f.away(row) && html`<div class="gap-t"><${Button} kind="quiet" icon="bin" onClick=${away}>Not needed any more<//></div>`}<//>`;
}
