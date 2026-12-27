// stage.js - where the household is with a house, so that a screen can
// say what is true of it: none, some to choose from, one being thought
// about, one with an offer accepted, or their own. Pure.

const SETTLED = ['active', 'committed', 'owned'];
export function stage(d) {
  const p = d?.property; if (!p) return (d?.properties ?? []).length ? 'choose' : 'none';
  if (d.propertyIsDefault === false || p.status === 'candidate') return 'considered';
  return p.status === 'owned' ? 'ours' : p.status === 'committed' ? 'agreed' : 'favourite';
}
/** Nobody lifts a carpet in a house they have no keys to. */
export const haveKeys = (d) => !['favourite', 'agreed'].includes(stage(d));
/** The houses a press could go to from here: the one being worked on
 *  when another is being looked at, or the few there are to choose from. */
export function waysOn(d) {
  const s = stage(d); const all = d?.properties ?? [];
  if (s === 'choose') return all.slice(0, 3).map((p) => ({ ref: p.ref, says: `Look at ${p.name ?? p.ref}` }));
  if (s === 'considered') return all.filter((p) => SETTLED.includes(p.status)).slice(0, 1).map((p) => ({ ref: p.ref, says: `Back to ${p.name ?? p.ref}` }));
  return [];
}
