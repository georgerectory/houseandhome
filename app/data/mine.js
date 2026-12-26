// mine.js - rows with a person in mind. Every screen that shows a present,
// a goal or a bill reads it here, so no list, count or total can say too much.
import { rows, everything } from './store.js';
import { household, me, members } from './session.js';
import { budgetSeen, giftsFor, goalsFor, takeaway } from '../domain/private.js';

/** A screen everyone walks past, or one signed in as a machine: no money,
 *  no plans, nobody's logins. Somebody signed in who has not said which
 *  person they are is still somebody signed in. */
export const shared = () => !!document.documentElement.dataset.panel || ['panel', 'hub'].includes(household.value?.role);
/** Who is looking. Nobody in particular, on a screen everyone walks past. */
export const viewer = () => { const id = me.value?.id ?? null; return document.documentElement.dataset.panel ? null : id; };
export const gifts = () => (shared() ? [] : giftsFor(rows('gifts'), viewer()));
export const goals = () => (shared() ? [] : goalsFor(rows('goals'), viewer()));
export const bills = () => (shared() ? [] : rows('bills'));
/** What is set aside for their presents, or null. */
export const budgetFor = (id) => shared() ? null : rows('budgets').find((b) => b.person_id === id && b.status !== 'closed' && budgetSeen(b, viewer(), members.value.map((m) => m.id)))?.amount ?? null;
export const copyOfEverything = () => takeaway(everything(), viewer());
