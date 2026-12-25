// store.js - where the household's rows live, and how they change.
//
// Two sources, one shape. LIVE rows are in Supabase, behind row-level
// security; EXAMPLE rows are invented and change only in this browser.
// A screen reads `rows('chores')` and calls `add`, `patch` or `close`,
// and never knows which.
//
// Every change shows at once, is sent, and is put back if the sending
// fails. `undo` puts back only what nobody has changed since.
import { signal } from '../vendor/ui.js';
import { example } from './example.js';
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
/** When these rows were last read, so a screen can say how old they are. */
export const readAt = signal(null);
let backend = null; let edits = {};

export const rows = (table) => data[table].value;
export const byId = (table, id) => rows(table).find((r) => r.id === id) ?? null;
export const today = () => dateKey(now());
export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `x${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`);

const box = { read() { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } }, write() { try { localStorage.setItem(KEY, JSON.stringify(edits)); } catch { /* private browsing: it lasts as long as the page */ } } };

export function openExample() {
  edits = box.read(); const base = example(today()); source.value = 'example'; backend = null; missing.value = {}; readAt.value = now();
  for (const t of Object.keys(TABLES)) { const mine = edits[t] ?? {}; const have = new Set((base[t] ?? []).map((r) => r.id)); data[t].value = [...(base[t] ?? []).map((r) => (mine[r.id] ? { ...r, ...mine[r.id] } : r)), ...Object.values(mine).filter((r) => !have.has(r.id) && r.id)]; }
}
export function resetExample() { edits = {}; box.write(); openExample(); }

/** Read every collection. One that fails is named, never shown as empty. */
export async function openLive(db) {
  backend = db; const failed = {}; const names = Object.keys(TABLES);
  const got = await Promise.all(names.map(async (t) => { try { return await db.read(t); } catch (e) { failed[t] = e.message; return null; } }));
  names.forEach((t, i) => { data[t].value = got[i] ?? []; }); missing.value = failed; source.value = 'live'; readAt.value = now();
  return failed;
}

const set = (table, id, next) => { const list = data[table].value; const i = list.findIndex((r) => r.id === id); data[table].value = next === null ? list.filter((r) => r.id !== id) : i < 0 ? [...list, next] : list.map((r) => (r.id === id ? next : r)); };
async function send(table, row, was, changes) {
  if (!backend) { (edits[table] ??= {})[row.id] = was ? { ...(edits[table][row.id] ?? {}), ...changes, id: row.id } : row; box.write(); return true; }
  pendingWrites.value += 1;
  try { if (was) await backend.update(table, row.id, changes); else await backend.insert(table, row); return true; } catch (e) { const now = byId(table, row.id); if (now === row) set(table, row.id, was); onFail(e); return false; } finally { pendingWrites.value -= 1; }
}
let onFail = () => {}; export const whenWriteFails = (fn) => { onFail = fn; };

/** Add a row. Returns { row, undo, sent }: `sent` settles true once it is
 *  saved, for a second row that must point at this one. */
export function add(table, values) {
  const row = { id: uuid(), ...TABLES[table].defaults?.(), ...values }; set(table, row.id, row); const sent = send(table, row, null);
  return { row, sent, undo: () => close(table, row.id) };
}
/** Change some fields. Undo leaves alone anything changed since. */
export function patch(table, id, changes) {
  const was = byId(table, id); if (!was) return { undo() {} };
  const next = { ...was, ...changes }; set(table, id, next); send(table, next, was, changes);
  return { row: next, undo() { const now = byId(table, id); if (!now) return; const back = {}; for (const k of Object.keys(changes)) if (now[k] === changes[k]) back[k] = was[k] ?? null; if (Object.keys(back).length) patch(table, id, back); } };
}
/** Nothing is deleted: a row is closed, and stops being shown. */
export const close = (table, id) => patch(table, id, TABLES[table].closed);
/** Change several things as one, so one press of Undo takes it all back. */
export const together = (...done) => ({ undo: () => done.flat().reverse().forEach((d) => d?.undo?.()) });
export const everything = () => Object.fromEntries(Object.keys(TABLES).map((t) => [t, rows(t)]));
