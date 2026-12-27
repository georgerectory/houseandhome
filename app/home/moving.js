// moving.js - what there is to find out about a new home, joined to what
// the household's own lists already say. The list itself, and how a fact
// is found, are in domain/moving.js.
import { rows, today, add, patch } from '../data/store.js';
import { bills, payments, shared } from '../data/mine.js';
import { members, me } from '../data/session.js';
import { home, pretend, unlinked } from './runtime.js';
import { say } from '../shell/words.js';
import { sayEvery } from '../domain/chores.js';
import { everyThing, groups, nowGroup, keysDay, noDay, KEYS_DAY, whenItGoesWrong, said } from '../domain/moving.js';
import { daysBetween } from '../kernel/time.js';

const LISTS = ['records', 'readings', 'logins', 'people', 'chores', 'events', 'products', 'recipes', 'rates', 'setup'];
/** What the house itself can say. An invented one says nothing. */
function house() {
  const h = home.value; if (!h || pretend.value) return { drawn: false, hub: false, kinds: new Set() };
  return { drawn: true, hub: !unlinked.value, kinds: new Set(unlinked.value ? [] : h.house.devices.filter((d) => d.status === 'in_use').map((d) => d.kind)) };
}
let had = { on: [] };
/** Everything known, and how each thing stands. Worked out again only when
 *  a list it reads has changed, or the day has: Today asks at every draw. */
export function moving() {
  const list = LISTS.map(rows); const logs = rows('chore_logs'); const b = rows('bills'); const p = rows('spend'); const t = today(); const h = home.value; const on = [...list, logs, b, p, t, h?.house, pretend.value, unlinked.value, members.value, me.value, shared()];
  if (on.length === had.on.length && on.every((x, i) => x === had.on[i])) return had.out;
  const a = { ...Object.fromEntries(LISTS.map((k, i) => [k, list[i]])), logs, bills: bills(), spend: payments(), members: members.value, house: house(), today: t }; if (shared()) a.logins = [];
  const all = everyThing(a); const out = { a, all, groups: groups(all), now: nowGroup(all, a), keys: keysDay(a), noDay: noDay(a) }; had = { on, out }; return out;
}
export const isOpen = (t) => t.is === 'open';

const DAYS = 45;
/** What matters next, for Today: { known, of, next, href, group }, or null
 *  on a shared screen, when nothing is left, and once the first weeks are
 *  over. `next` is a few words that begin with a verb. */
export function movingIn() {
  if (shared()) return null; const m = moving(); if (m.noDay || (m.keys && daysBetween(m.keys, m.a.today) > DAYS)) return null;
  const begun = m.a.setup.some((s) => s.state !== 'open') || m.now.known > 0; if (!m.keys && !begun) return { known: 0, of: m.now.of, next: 'Say which day you get the keys', href: `#/moving?open=${KEYS_DAY}`, group: m.now.title };
  const left = m.now.list.filter(isOpen); if (!left.length || ['half', 'round', 'app'].includes(m.now.id)) return null;
  const due = left.filter((t) => t.last && daysBetween(m.a.today, t.last) <= 7).sort((x, y) => (x.last < y.last ? -1 : 1))[0]; const next = due ?? left[0];
  return { known: m.now.known, of: m.now.of, next: next.title, href: `#/moving?open=${next.key}`, group: m.now.title };
}

/** Settle something, or take that back. One row for each key, changed and
 *  never added twice. */
export function mark(key, state = 'done', on = today()) {
  const r = rows('setup').find((s) => s.key === key); const c = { state, on_date: on, by: me.value?.id ?? null };
  return r ? patch('setup', r.id, c) : add('setup', { key, ...c });
}

const METER = { kwh: 'kWh', m3: 'm³', ft3: 'ft³', l: 'litres' };
/** What is known of it, in a few words. */
export function tell(r) {
  if (!r) return null; if (r.linked) return 'Linked'; if ('meter' in r) return `${r.value.toLocaleString('en-GB')} ${METER[r.unit] ?? r.unit}, ${say.nearby(r.on_date)}`;
  if (r.where_kept) return r.where_kept; if (r.every_days) return `In Jobs, ${sayEvery(r.every_days)}`;
  if (r.title) return said(r.title).answer ?? (r.ends_on ? `Until ${say.date(r.ends_on)}` : r.notes ?? 'In Records');
  return r.provider ?? r.name ?? r.what ?? 'Written down';
}
const sayAll = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]);
/** The answer to one thing, or null when nothing is written down. */
export function answer(t) {
  if (t.is === 'known' && t.tells) return t.tells(moving().a); if (t.parts) { const got = t.parts.filter((p) => p.row); return got.length ? `${sayAll(got.map((p, i) => (i ? p.name.toLowerCase() : p.name)))}, ${say.nearby(got[0].row.on_date)}` : null; } if (t.row) return tell(t.row);
  if (t.people) { const yet = t.people.filter((p) => !p.by); return yet.length && yet.length < t.people.length ? `Not yet: ${yet.map((p) => p.member.name).join(', ')}` : null; } return null;
}
export const emergencies = () => whenItGoesWrong(moving().a);
