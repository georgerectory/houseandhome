// help.js - what a copy of everything is called, and what it holds.

/** The file a copy is saved as, and what is in it. */
export const copyName = (today, source) => `house-and-home-${today}${source === 'example' ? '-example' : ''}.json`;
export const copyOf = (lists, { at, version, source, missing = {}, waiting = 0 }) => ({ whole: !Object.keys(missing).length, ...(Object.keys(missing).length ? { missing } : {}), ...(waiting ? { waiting } : {}), made: new Date(at).toISOString(), version, source, note: 'Presents and goals that are private to somebody else are never in a copy.', counts: Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.length])), lists });
/** A copy older than this is worth making again. */
export const OLD_COPY = 60;
