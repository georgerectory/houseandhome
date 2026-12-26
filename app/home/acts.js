// acts.js - the few things done from more than one screen.
import { add, patch, together, rows, today } from '../data/store.js';
import { me } from '../data/session.js';
import { say } from '../ui/kit.js';
import { onList } from '../domain/shopping.js';

/** Tick a job. The log is the record; the job itself never changes. */
export function doneJob(chore, { skipped = false } = {}) { const d = add('chore_logs', { chore_id: chore.id, done_on: today(), done_by: me.value?.id ?? null, ...(skipped ? { skipped: true } : {}) }); say(skipped ? `${chore.title}: another day` : `${chore.title}: done`, { undo: d.undo }); return d; }
export const doneToday = (chore) => rows('chore_logs').find((l) => l.chore_id === chore.id && l.done_on === today() && !l.undone && !l.skipped);
/** Tick a goal for today, or take today's tick back. */
export function tickGoal(goal, value = null) { const mine = rows('goal_logs').find((l) => l.goal_id === goal.id && l.on_date === today() && !l.undone); if (mine && value === null) { const d = patch('goal_logs', mine.id, { undone: true }); say(`${goal.title}: not today`, { undo: d.undo }); return; } const d = add('goal_logs', { goal_id: goal.id, on_date: today(), value: value ?? 1 }); say(`${goal.title}: ${value === null ? 'done' : value}`, { undo: d.undo }); }
/** Put things on the list, skipping what is already there. */
export function want(items) { const have = new Set(rows('basket').filter((b) => onList(b, today())).map((b) => b.product_id ?? b.label)); const fresh = items.filter((i) => !have.has(i.product_id ?? i.label)); const done = fresh.map((i) => add('basket', { quantity: 1, added_by: me.value?.id ?? null, ...i })); say(fresh.length ? `${fresh.length === 1 ? fresh[0].label : `${fresh.length} things`} added to shopping` : 'Already on the list', fresh.length ? together(done) : {}); return fresh.length; }
