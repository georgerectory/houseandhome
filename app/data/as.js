// as.js - trying the app as it would be on some other day.
//
// ?as=new is a household that moved in this morning: two people and
// nothing else, through the same code a real one goes through, with a
// pretend database that forgets when the page closes. ?as=keys is the
// same household a little later: their house has been drawn, and nothing
// in it is linked to anything. What the other words do to the example house is in home/situations.js. Nothing here is
// reachable by a household that is signed in.
const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('as');
export const AS = /^[a-z-]{2,20}$/.test(asked ?? '') ? asked : null;
export const KEYS = AS === 'keys';
export const BLANK = AS === 'new' || KEYS;

/** The day somebody moves in: who they are, and not one thing more. */
const FIRST = { people: [['alex', 'Alex'], ['sam', 'Sam']].map(([id, name]) => ({ id, name, initials: name[0], kind: 'member', birthday: null, phone: null, email: null, address: null, looks_after: [], notes: null, status: 'active' })) };

/** Answers as the real one does, and keeps nothing. */
export function blankDatabase() {
  const kept = new Map(Object.entries(FIRST).map(([t, list]) => [t, new Map(list.map((r) => [r.id, r]))])); const of = (t) => { if (!kept.has(t)) kept.set(t, new Map()); return kept.get(t); };
  return {
    async read(t, id) { return [...of(t).values()].filter((r) => !id || r.id === id); },
    async insert(t, row) { of(t).set(row.id, { ...row }); },
    async update(t, id, changes) { const r = of(t).get(id); if (!r) throw new Error('That was not saved: it is not there any more.'); of(t).set(id, { ...r, ...changes }); },
    async changed() { return { at: null, tables: [] }; },
  };
}

/** One of the plans' sets as it is before anything is in it: every list
 *  empty, and nothing in particular chosen. */
export const emptied = (set) => Object.fromEntries(Object.entries(set).map(([k, v]) => [k, k === 'meta' ? v : k === 'allocation_settings' ? v : k === 'house_state' ? 'none' : Array.isArray(v) ? [] : null]));
