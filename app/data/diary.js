// diary.js - what is in the diary, with anything that comes round again
// written out on each of its days. Every screen that asks what is on
// reads this; only the calendar's own changes touch the rows behind it.
import { rows, today } from './store.js';
import { roundAgain } from '../domain/when.js';
import { addDays } from '../kernel/time.js';

const BACK = 62; const AHEAD = 400; let had = {};
export function diary() { const all = rows('events'); const k = today(); if (had.all !== all || had.k !== k) had = { all, k, out: roundAgain(all, addDays(k, -BACK), addDays(k, AHEAD)) }; return had.out; }
/** The same for days further off than that, for a month looked up. */
export function diaryFor(from, to) { const k = today(); return from >= addDays(k, -BACK) && to <= addDays(k, AHEAD) ? diary() : roundAgain(rows('events'), from, to); }
