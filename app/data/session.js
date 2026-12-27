// session.js - who is here, and which rows they get.
//
// Three modes. NONE: nothing is shown but the way in. EXAMPLE: an
// invented household, for anyone. LIVE: signed in, and the database
// decides what comes back. It fails closed: no session, no live rows.
import { signal, computed } from '../vendor/ui.js';
import { openExample, openLive, catchUp, missing, rows, whenWriteFails, source, sendAgain, held, forgetHeld, count, openKept, toKeep, readAt } from './store.js';
import { keepLists, keptLists, forgetLists, keepHouse, keptHouse } from './kept.js';
import { TABLES } from './tables.js';
import { BLANK, blankDatabase } from './as.js';

const CONFIG = { url: 'https://fggexvcodgmpkxkgpxet.supabase.co', key: 'sb_publishable_8aJevWV59aW0A7KLFM4I8A_5ig6wyiG', ...(globalThis.__HH_CONFIG__ ?? {}) };
const mem = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private browsing */ } } };

export const mode = signal('starting');
export const household = signal(null);
/** Not everything came back: say so rather than show an empty list. */
export const trouble = signal(null);
const meId = signal(mem.get('hh-me'));
export const members = computed(() => rows('people').filter((p) => p.kind === 'member' && p.status !== 'closed'));
/** Who is holding this. For real rows it is never a guess: a wall panel,
 *  or an account nobody has joined to a person, is nobody. */
export const me = computed(() => members.value.find((p) => p.id === meId.value) ?? (mode.value === 'live' ? null : members.value[0]) ?? null);
export const iAm = (id) => { meId.value = id; mem.set('hh-me', id); };
export const person = (id) => rows('people').find((p) => p.id === id) ?? null;

let client = null;
/** The database, or null when this page is not set up to reach one. */
export async function database() { if (!CONFIG.url) return null; if (!client) { const { createClient } = await import('../vendor/supabase.js'); client = createClient(CONFIG.url, CONFIG.key); } return client; }
const email = (username) => `${username.trim().toLowerCase()}@houseandhome.local`;
const within = (p, ms) => Promise.race([p, new Promise((_, no) => { setTimeout(() => no(Object.assign(new Error('No answer from the database.'), { unanswered: true })), ms); })]);
/** Refused, or never answered? Only the first is a reason to take a change
 *  back: no signal, a sleeping database and a stale sign-in all pass. */
export const unanswered = (status, error) => !status || [401, 408, 429, 502, 503, 504].includes(status) || /^PGRST(00|30)/.test(error?.code ?? '');

const toRow = (t, r) => { const out = { ...r }; if (TABLES[t].nested) out[TABLES[t].nested] = (r[TABLES[t].nested] ?? []).filter((x) => x.status !== 'closed').sort((a, b) => a.sort - b.sort).map((x) => ({ ...x, quantity: x.quantity === null ? null : Number(x.quantity) })); for (const k of TABLES[t].times ?? []) if (out[k]) out[k] = Date.parse(out[k]); for (const k of TABLES[t].numbers ?? []) if (out[k] !== null && out[k] !== undefined) out[k] = Number(out[k]); return out; };
const fromRow = (t, r) => { const out = {}; for (const k of TABLES[t].cols) if (k in r) out[k] = (TABLES[t].times ?? []).includes(k) && r[k] ? new Date(r[k]).toISOString() : r[k]; return out; };
function backend(db, householdId, role) {
  const must = ({ data, error, status }) => { if (error) throw Object.assign(new Error(error.message), { unanswered: unanswered(status, error) }); return data; };
  // A row and the list inside it go in one call, so neither lands alone.
  const whole = (t, id, r) => within(db.rpc(TABLES[t].saves, { hh: householdId, recipe: id, fields: fromRow(t, r), goes_in: r[TABLES[t].nested] ?? null }), 12000);
  return {
    async read(t, id) { const spec = TABLES[t]; const out = []; if (role === 'panel' && spec.panel) return must(await within(db.rpc('home_for_panel', { hh: householdId, list: spec.table }), 12000)).filter((r) => !id || r.id === id).map((r) => toRow(t, r)); for (let from = 0; ; from += 1000) { let ask = db.from(spec.from ?? spec.table).select(spec.nestedSelect ? `*, ${spec.nestedSelect}` : '*').eq('household_id', householdId); if (id) ask = ask.eq('id', id); const got = must(await within(ask.order('id').range(from, from + 999), 12000)); out.push(...got); if (got.length < 1000) break; } return out.map((r) => toRow(t, r)); },
    async insert(t, row) { if (TABLES[t].saves) { must(await whole(t, row.id, row)); return; } must(await within(db.from(TABLES[t].table).insert({ id: row.id, household_id: householdId, ...fromRow(t, row) }), 12000)); },
    async update(t, id, changes) { if (TABLES[t].nested in changes) { must(await whole(t, id, changes)); return; } const got = must(await within(db.from(TABLES[t].table).update(fromRow(t, changes)).eq('id', id).select('id'), 12000)); if (!got.length) throw new Error('That was not saved: you may not have the right to change it.'); },
    async insertMany(t, list) { must(await within(db.from(TABLES[t].table).insert(list.map((r) => ({ id: r.id, household_id: householdId, ...fromRow(t, r) }))), 20000)); },
    async updateMany(t, ids, changes) { must(await within(db.from(TABLES[t].table).update(fromRow(t, changes)).in('id', ids), 20000)); },
    /** Which lists have changed since, by the database's own clock. */
    async changed(since) { const got = must(await within(db.rpc('home_changed', { hh: householdId, since }), 12000)); return role === 'panel' && since ? { ...got, tables: [...got.tables, ...Object.values(TABLES).filter((s) => s.panel).map((s) => s.table)] } : got; },
  };
}

async function goLive(db, user) {
  const { data, error, status } = await within(db.from('household_members').select('household_id, person_id, role').eq('user_id', user.id).limit(1), 12000).catch((e) => ({ error: e, status: 0 }));
  if (error && unanswered(status, error) && await goKept(db, user.id)) return;
  if (error || !data?.length) { trouble.value = error ? `The database answered with: ${error.message}` : 'This account belongs to no household.'; mode.value = 'none'; return; }
  household.value = { id: data[0].household_id, role: data[0].role }; if (data[0].person_id) iAm(data[0].person_id);
  await openLive(backend(db, data[0].household_id, data[0].role), `${data[0].household_id}/${user.id}`); lists(); mode.value = 'live'; follow(); keep(user.id);
}
let saved = null; let userId = null;
/** The lists, on this device, whenever they have been read again. */
const keep = (id = userId) => { userId = id; if (!id || readAt.value === saved) return; saved = readAt.value; keepLists({ user: id, household: household.value, ...toKeep() }); };
/** No answer, but this device has been here before: open what it knew. */
async function goKept(db, id = null) {
  const k = await keptLists(); if (!k?.household || (id && k.user !== id)) return false;
  userId = k.user; saved = k.at; household.value = k.household; openKept(backend(db, k.household.id, k.household.role), `${k.household.id}/${k.user}`, k); mode.value = 'live'; follow(); return true;
}
const lists = () => { const n = Object.keys(missing.value).length; trouble.value = n ? `${n} of ${Object.keys(TABLES).length} lists did not load.` : null; };
/** Two phones, one list: look on coming back to the page, and every
 *  minute while it is being looked at. */
let following = false;
function follow() {
  if (following || typeof document === 'undefined') return; following = true; const look = async () => { if (mode.value !== 'live') return; if (document.hidden) { count(true); return; } await catchUp(); lists(); keep(); };
  document.addEventListener('visibilitychange', look); addEventListener('online', look); setInterval(look, 60_000); look();
}
/** Open whatever this device was last allowed to see. */
export async function begin() {
  if (BLANK) { household.value = { id: 'new', role: 'owner', trying: true }; await openLive(blankDatabase()); mode.value = 'live'; return; }
  try { const db = await database(); if (db) { const { data, error } = await db.auth.getSession(); if (data.session) { await goLive(db, data.session.user); return; } if (error && unanswered(error.status, error) && await goKept(db)) return; } } catch (e) { trouble.value = e.message; }
  if (!CONFIG.url || mem.get('hh-mode') === 'example') { openExample(); mode.value = 'example'; } else mode.value = 'none';
}
/** The drawing of this household's own house and what is fitted in it, or
 *  null while there is none. It is private: it comes from the database,
 *  or from this device when the database does not answer. */
export async function ownHouse() {
  if (mode.value !== 'live' || BLANK) return null; const id = household.value?.id;
  try {
    const db = await database(); const ask = async (q) => { const { data, error } = await within(q, 12000); if (error) throw new Error(error.message); return data; };
    const drawn = await ask(db.from('home_drawn').select('property_id, name, drawing, place, updated_at').eq('household_id', id).maybeSingle()); if (!drawn) { keepHouse(null); return null; }
    const devices = await ask(db.from('home_devices').select('key, kind, name, room, level, x, y, h, status, facts').eq('property_id', drawn.property_id).neq('status', 'closed').order('key')); const own = { of: id, ...drawn, devices }; keepHouse(own); return own;
  } catch (e) { const k = await keptHouse(); if (k?.of === id) return k; throw e; }
}
export async function signIn(username, password) {
  const db = await database().catch(() => null); if (!db) return 'There is no database set up for this page.';
  try { const { data, error } = await within(db.auth.signInWithPassword({ email: email(username), password }), 15000); if (error) return /fetch|network|timeout/i.test(error.message) ? 'The database did not answer. It may be asleep: try again in a minute.' : 'That name and password did not match.'; mem.set('hh-mode', null); await goLive(db, data.user); return mode.value === 'live' ? null : trouble.value; } catch { return 'The database did not answer. It may be asleep: try again in a minute.'; }
}
export function lookAround() { mem.set('hh-mode', 'example'); trouble.value = null; openExample(); mode.value = 'example'; }
/** Leaves nothing behind: every list read since, and the house being
 *  simulated, goes with the page. With no internet the database cannot be
 *  told, but this device still forgets. */
export async function signOut() {
  mem.set('hh-mode', null); forgetHeld(); await forgetLists(); const was = mode.value; mode.value = 'none';
  if (was === 'live') { const db = await database(); const gone = await within(db.auth.signOut(), 8000).then((r) => !r.error, () => false); if (!gone) await db.auth.signOut({ scope: 'local' }).catch(() => {}); }
  history.replaceState(null, '', '#/'); location.reload();
}
export { source, whenWriteFails, sendAgain, held };
