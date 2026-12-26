// goals.js - what this year is for.
//
// "Do more" goals are kept more often than "stop" goals, so a stopping
// goal is counted as clear days and never as failures. Nothing here
// resets to nothing: one missed week is one missed week.
import { addDays, daysBetween, dowOf, fromKey } from '../kernel/time.js';

const monday = (key) => addDays(key, -((dowOf(key) + 6) % 7));
export const logsOf = (g, logs) => logs.filter((l) => l.goal_id === g.id && !l.undone).sort((a, b) => (a.on_date < b.on_date ? -1 : 1));

/** Where a measure set out from: what it was given, or its first reading. */
export const startOf = (goal, mine) => goal.start_value ?? mine[0]?.value ?? null;
/** { done, value 0..1, line, doneToday, weeks: [0..1], soon } */
export function progress(goal, logs, today) {
  const mine = logsOf(goal, logs); const doneToday = mine.some((l) => l.on_date === today);
  const weeks = Array.from({ length: 12 }, (_, i) => { const from = addDays(monday(today), -7 * (11 - i)); const to = addDays(from, 6); return mine.filter((l) => l.on_date >= from && l.on_date <= to); });
  // Resolutions are written in December. Until they begin they ask nothing;
  // a thing to do once, or a first reading, need not wait.
  const soon = goal.starts_on > today && !mine.length ? goal.starts_on : null; if (soon && ['weekly', 'count', 'avoid'].includes(goal.kind)) return { done: false, value: 0, line: 'Not begun', doneToday: false, weeks: weeks.map(() => 0), soon };
  switch (goal.kind) {
    case 'weekly': { const n = weeks.at(-1).length; const t = goal.target || 1; return { done: n >= t, value: Math.min(1, n / t), line: `${n} of ${t} this week`, doneToday, weeks: weeks.map((w) => Math.min(1, w.length / t)) }; }
    case 'count': { const n = mine.filter((l) => l.on_date.slice(0, 4) === String(goal.year ?? today.slice(0, 4))).reduce((a, l) => a + (l.value ?? 1), 0); return { done: n >= goal.target, value: Math.min(1, n / goal.target), line: `${n} of ${goal.target}${goal.unit ? ` ${goal.unit}` : ''}`, doneToday, weeks: weeks.map((w) => Math.min(1, w.length)) }; }
    case 'avoid': { const last = mine.at(-1)?.on_date ?? goal.starts_on ?? today; const n = Math.max(0, daysBetween(last, today)); return { done: n >= (goal.target || 90), value: Math.min(1, n / (goal.target || 90)), line: n === 1 ? '1 clear day' : `${n} clear days`, doneToday, weeks: weeks.map((w) => 1 - Math.min(1, w.length / 3)) }; }
    case 'measure': { const last = mine.at(-1)?.value ?? goal.start_value ?? null; const unit = goal.unit ? ` ${goal.unit}` : ''; if (last === null) return { done: false, value: 0, line: `Not measured yet, aiming for ${goal.target}${unit}`, doneToday, points: [], weeks: null }; const from = startOf(goal, mine); const span = goal.target - from; const v = span ? (last - from) / span : +(last === goal.target); return { done: v >= 1, value: Math.min(1, Math.max(0, v)), line: `${last}${unit}, aiming for ${goal.target}`, doneToday, points: mine.map((l) => [fromKey(l.on_date), l.value]), weeks: null }; }
    default: { const n = mine.length > 0 || goal.status === 'done'; return { done: n, value: n ? 1 : 0, line: n ? 'Done' : 'To do', doneToday: n, weeks: null }; }
  }
}
/** When a list written today begins. In December it is for the new year. */
export const beginsOn = (today) => (today.slice(5, 7) === '12' ? `${+today.slice(0, 4) + 1}-01-01` : today);
/** What to press today, if anything. */
export const wantsToday = (goals, logs, today) => goals.filter((g) => g.status === 'active' && ['weekly'].includes(g.kind)).map((g) => ({ goal: g, p: progress(g, logs, today) })).filter((x) => !x.p.done && !x.p.doneToday && !x.p.soon);
