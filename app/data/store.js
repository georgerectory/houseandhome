// store.js - where the household's rows live, and how they change.
//
// Two sources, one shape. LIVE rows are in Supabase, behind row-level
// security; EXAMPLE rows are invented and change only in this browser.
// A screen reads `rows('chores')` and calls `add`, `patch` or `close`,
// and never knows which.
//
// Every change shows at once and is sent. What is on the screen is what
// the database last said plus whatever has not been answered for yet, so
// one it refuses takes only itself away. One it never answers is kept on
// this device, through a closed page as well, and sent when there is a
// connection. A row's changes go one at a time, in the order made.
import { signal } from '../vendor/ui.js';
import { example } from './example.js';
import { onSuchADay } from './example-day.js';
import { AS } from './as.js';
import { TABLES } from './tables.js';
import { dateKey } from '../kernel/time.js';
import { now } from './now.js';

const KEY = 'hh-example-2';
const data = Object.fromEntries(Object.keys(TABLES).map((t) => [t, signal([])]));
/** 'example' until rows really came from the database. */
export const source = signal('example');
/** Collections the database could not give us, by name, with why. */
export const missing = signal({});
export const pendingWrites = signal(0);
/** Which parts of Plans the database says have moved, for plans.js. */
export const plansMoved = signal([]);
/** When these rows were last read, so a screen can say how old they are. */
export const readAt = signal(null);
/** True once the database has been asked and has not answered. */
export const unheard = signal(false);
/** How many changes are kept here until it does. */
export const held = signal(0);
let backend = null; let edits = {}; let whose = null;

export const rows = (table) => data[table].value;
export const byId = (table, id) => rows(table).find((r) => r.id === id) ?? null;
export const today = () => dateKey(now());
export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `x${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`);

const box = { read() { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } }, write() { try { localStorage.setItem(KEY, JSON.stringify(edits)); } catch { /* private browsing: it lasts as long as the page */ } } };

export function openExample() {
  edits = box.read(); const base = onSuchADay(AS, example(today()), today()); source.value = 'example'; backend = null; missing.value = {}; readAt.value = now();
  for (const t of Object.keys(TABLES)) { const mine = edits[t] ?? {}; const have = new Set((base[t] ?? []).map((r) => r.id)); data[t].value = [...(base[t] ?? []).map((r) => (mine[r.id] ? { ...r, ...mine[r.id] } : r)), ...Object.values(mine).filter((r) => !have.has(r.id) && r.id)]; }
}
export function resetExample() { edits = {}; box.write(); openExample(); }

/** Rows with something on its way: what the database last said, and the
 *  changes made here since, oldest first. */
const lines = new Map(); const wrote = {}; let since = null;
const shown = (line) => (line.said || line.todo.length ? line.todo.reduce((r, c) => ({ ...r, ...c.changes }), { ...line.said }) : null);
/** What the database says, with what it has not heard yet on top. */
function take(table, list) {
  const got = new Map(list.map((r) => [r.id, r]));
  for (const line of lines.values()) if (line.table === table) { line.said = got.get(line.id) ?? null; const next = shown(line); if (next) got.set(line.id, next); }
  data[table].value = [...got.values()];
}
/** Read every collection. One that fails is named, never shown as empty. */
export async function openLive(db, who = null) {
  // The clock is read before the lists, so nothing falls between the two.
  backend = db; whose = who; lines.clear(); pendingWrites.value = 0; since = await db.changed?.(null).then((r) => r.at, () => null) ?? null; await reread(Object.keys(TABLES), true); source.value = 'live';
  resume(); return missing.value;
}
/** No answer at all: the lists as this device last read them, and every
 *  change made to them kept until there is one. */
export function openKept(db, who, kept) {
  backend = db; whose = who; lines.clear(); pendingWrites.value = 0; since = kept.since; readAt.value = kept.at; missing.value = kept.missing ?? {}; unheard.value = true;
  for (const t of Object.keys(TABLES)) data[t].value = kept.lists[t] ?? []; source.value = 'live'; resume();
}
/** What to keep: only what the database itself has said. */
export const toKeep = () => ({ at: readAt.value, since, missing: missing.value, lists: Object.fromEntries(Object.keys(TABLES).map((t) => { const mine = new Map([...lines.values()].filter((l) => l.table === t).map((l) => [l.id, l.said])); return [t, rows(t).flatMap((r) => (mine.has(r.id) ? mine.get(r.id) ?? [] : r))]; })) });
/** Changes that were waiting when the page was last closed. */
function resume() {
  for (const l of shelf.read() ?? []) if (TABLES[l.table] && l.todo.length) { const line = { table: l.table, id: l.id, said: byId(l.table, l.id) ?? l.said, stuck: true, todo: l.todo.map((changes) => ({ changes, tried: true, done() {} })) }; lines.set(`${l.table}/${l.id}`, line); pendingWrites.value += line.todo.length; set(l.table, l.id, shown(line)); }
  count(); sendAgain();
}
async function reread(names, first = false) {
  const failed = Object.fromEntries(Object.entries(missing.value).filter(([t]) => !first && !names.includes(t))); let whole = true;
  await Promise.all(names.map(async (t) => {
    // Read while something here was being saved, it could be either side
    // of it, so it is asked again.
    try { for (let tries = 0; ; tries += 1) { const n = wrote[t]; const list = await backend.read(t); if (wrote[t] === n) { take(t, list); return; } if (tries === 2) { whole = false; return; } } } catch (e) { whole = false; if (first || missing.value[t]) { failed[t] = e.message; if (first) data[t].value = []; } }
  }));
  missing.value = failed; if (whole || first) readAt.value = now(); return whole;
}
let looking = null;
/** See what has changed on other phones, and in conversation. Only the
 *  lists that changed are read, so it can be asked every minute. */
export function catchUp() {
  if (!backend?.changed) return Promise.resolve(false);
  looking ??= (async () => { try { const { at, tables, plans = [] } = await backend.changed(since); if (plans.length) plansMoved.value = plans; const names = Object.keys(TABLES).filter((t) => tables.includes(TABLES[t].table) || missing.value[t]); if (!names.length) readAt.value = now(); if (!names.length || await reread(names)) since = at; unheard.value = false; sendAgain(); return names.length + plans.length > 0; } catch { unheard.value = true; return false; } finally { looking = null; } })();
  return looking;
}

const set = (table, id, next) => { const list = data[table].value; data[table].value = next === null ? list.filter((r) => r.id !== id) : list.some((r) => r.id === id) ? list.map((r) => (r.id === id ? next : r)) : [...list, next]; };
function send(table, id, changes, was) {
  if (!backend) { const mine = (edits[table] ??= {}); mine[id] = was ? { ...(mine[id] ?? {}), ...changes, id } : changes; box.write(); return Promise.resolve(true); }
  const key = `${table}/${id}`; const line = lines.get(key) ?? { table, id, said: was, todo: [] }; lines.set(key, line); pendingWrites.value += 1;
  return new Promise((done) => { line.todo.push({ changes, done }); if (line.todo.length === 1 || line.stuck) work(key, line, backend); if (line.stuck) count(); });
}
async function work(key, line, db) {
  const { table, id } = line; line.stuck = false;
  while (line.todo.length) {
    const [job] = line.todo; let bad = null; wrote[table] = (wrote[table] ?? 0) + 1;
    // A new row with no answer may have been saved all the same: look first.
    try { if (!line.said && job.tried) [line.said = null] = await db.read(table, id); if (line.said) await db.update(table, id, job.changes); else await db.insert(table, { ...job.changes, id }); line.said = { ...line.said, ...job.changes, id }; } catch (e) { bad = e; }
    wrote[table] += 1; if (db !== backend) return;
    if (bad?.unanswered) { job.tried = true; line.stuck = true; unheard.value = true; count(); return; }
    line.todo.shift();
    // A row that was never made takes the changes made to it as well.
    const gone = bad ? [job, ...(line.said ? [] : line.todo.splice(0))] : []; pendingWrites.value -= bad ? gone.length : 1;
    if (bad) { set(table, id, shown(line)); onFail(bad, () => { const all = Object.assign({}, ...gone.map((x) => x.changes)); const is = byId(table, id); set(table, id, { ...is, ...all, id }); send(table, id, is ? all : { ...all, id }, is); }); gone.forEach((x) => x.done(false)); } else job.done(true);
  }
  if (lines.get(key) === line) lines.delete(key); count();
}
/** Send what has had no answer. Safe to ask at any time. */
export function sendAgain() { for (const [key, line] of [...lines]) if (line.stuck) work(key, line, backend); }
/** What is kept, counted, and written down in case the page is closed.
 *  `all` is asked for as the page goes out of sight: whatever is still on
 *  its way is written down too, and crossed off when it lands. */
export function count(all = false) { const stuck = [...lines.values()].filter((l) => l.stuck); held.value = stuck.reduce((n, l) => n + l.todo.length, 0); const kept = all ? [...lines.values()].filter((l) => l.todo.length) : stuck; shelf.write(kept.length ? kept.map((l) => ({ table: l.table, id: l.id, said: l.said, todo: l.todo.map((x) => x.changes) })) : null); }
const shelf = { get key() { return `hh-held/${whose}`; }, read() { try { return JSON.parse(localStorage.getItem(this.key)); } catch { return null; } }, write(v) { try { if (v) localStorage.setItem(this.key, JSON.stringify(v)); else localStorage.removeItem(this.key); } catch { /* private browsing: kept as long as the page is */ } } };
/** Signing out forgets those as well. */
export const forgetHeld = () => shelf.write(null);
let onFail = () => {}; export const whenWriteFails = (fn) => { onFail = fn; };

/** Add a row. Returns { row, undo, sent }: `sent` settles true once it is
 *  saved, for a second row that must point at this one. */
export function add(table, values) {
  const row = { id: uuid(), ...TABLES[table].defaults?.(), ...values }; set(table, row.id, row); const sent = send(table, row.id, row, null);
  return { row, sent, undo: () => close(table, row.id) };
}
/** Add a great many at once, a hundred to a call. If a hundred is refused
 *  or not answered, each of them goes by itself, so one bad row costs only
 *  itself and none is lost. */
export function addMany(table, list) {
  const fresh = list.map((values) => ({ id: uuid(), ...TABLES[table].defaults?.(), ...values })); const ids = fresh.map((r) => r.id); data[table].value = [...data[table].value, ...fresh]; const db = backend;
  if (!db) { const mine = (edits[table] ??= {}); for (const r of fresh) mine[r.id] = r; box.write(); }
  const parts = []; for (let i = 0; i < fresh.length; i += 100) parts.push(fresh.slice(i, i + 100));
  const sent = !db ? Promise.resolve(true) : (async () => { pendingWrites.value += fresh.length; for (const part of parts) { wrote[table] = (wrote[table] ?? 0) + 1; try { await db.insertMany(table, part); wrote[table] += 1; } catch { wrote[table] += 1; if (db === backend) part.forEach((r) => send(table, r.id, r, null)); } pendingWrites.value -= part.length; } return true; })();
  const undo = async () => { const gone = TABLES[table].closed; const set2 = new Set(ids); data[table].value = data[table].value.map((r) => (set2.has(r.id) ? { ...r, ...gone } : r)); if (!db) { for (const id of ids) edits[table][id] = { ...edits[table][id], ...gone }; box.write(); return; } await sent; for (let i = 0; i < ids.length; i += 100) { const some = ids.slice(i, i + 100); try { await db.updateMany(table, some, gone); } catch { some.forEach((id) => close(table, id)); } } };
  return { rows: fresh, sent, undo };
}
/** The same value, though a list read back is another list. */
const same = (a, b) => a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Change some fields. Undo leaves alone anything changed since, here or
 *  on somebody else's phone, so it looks before it puts anything back. */
export function patch(table, id, changes) {
  const was = byId(table, id); if (!was) return { undo() {} };
  const next = { ...was, ...changes }; set(table, id, next); send(table, id, changes, was);
  const back = () => { const is = byId(table, id); if (!is) return; const old = {}; for (const k of Object.keys(changes)) if (same(is[k], changes[k])) old[k] = was[k] ?? null; if (Object.keys(old).length) patch(table, id, old); };
  return { row: next, undo: () => (backend?.changed && !lines.has(`${table}/${id}`) ? backend.read(table, id).then(([r]) => { if (r && !lines.has(`${table}/${id}`)) set(table, id, r); }, () => {}).then(back) : back()) };
}
/** Nothing is deleted: a row is closed, and stops being shown. */
export const close = (table, id) => patch(table, id, TABLES[table].closed);
/** Change several things as one, so one press of Undo takes it all back. */
export const together = (...done) => ({ undo: () => done.flat().reverse().forEach((d) => d?.undo?.()) });
export const everything = () => Object.fromEntries(Object.keys(TABLES).map((t) => [t, rows(t)]));
