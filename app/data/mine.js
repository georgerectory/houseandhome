// mine.js - rows with a person in mind. Every screen that shows a present
// or a goal reads it here, so no list, count or total can say too much.
import { rows, everything } from './store.js';
import { me } from './session.js';
import { giftsFor, goalsFor, takeaway } from '../domain/private.js';

/** Who is looking. Nobody in particular, on a screen everyone walks past. */
export const viewer = () => { const id = me.value?.id ?? null; return document.documentElement.dataset.panel ? null : id; };
export const gifts = () => giftsFor(rows('gifts'), viewer());
export const goals = () => goalsFor(rows('goals'), viewer());
export const copyOfEverything = () => takeaway(everything(), viewer());
