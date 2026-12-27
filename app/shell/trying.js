// trying.js - the made-up house on another day: which days there are, and
// which one is on now.
import { AS } from '../data/as.js';
import { mode, household } from '../data/session.js';
import { SITUATIONS, stepInto } from '../home/situations.js';

/** Only somebody looking at a made-up household can be put through one. */
export const canTry = () => mode.value === 'example' || !!household.value?.trying;
/** The first two are a household of their own with nothing in it yet, so
 *  they are not days in the life of the example. */
export const DAYS = [
  { id: 'new', title: 'The day you move in', says: 'Two people, and nothing written down yet.', href: '?as=new#/today' },
  { id: 'keys', title: 'Your house, just drawn', says: 'The real rooms, and nothing in them linked.', href: '?as=keys#/today' },
  ...SITUATIONS.map((s) => ({ ...s, href: stepInto(s) })),
];
export const trying = () => (canTry() ? DAYS.find((d) => d.id === AS) ?? null : null);
export const wayBack = () => stepInto(null);
