// sums.js - what a rule would do if it ran this moment, without running
// it, and what it has done lately.
import { DAY } from '../../kernel/time.js';
import { holds, matches, nextRun, sayAction, sayCondition } from '../../kernel/rules.js';
import { ruleMay } from '../../kernel/capabilities.js';

/** Steps with any scene opened up into its own. */
export const steps = (then, house) => (then ?? []).flatMap((a) => (a.type === 'scene' ? house.scenes.find((s) => s.id === a.scene)?.then ?? [] : [a]));

/**
 * { needs: [{ text, ok }], steps: [{ text, set, changes, same, person, where }] }.
 * `changes` are the devices that would move, with what they are now;
 * `same` counts those already that way; `person` those only a person may
 * change; `where` marks a step that acts in the room that sets it off.
 */
export function dryRun(house, { if: conditions = [], then }, t, state = house.state) {
  const scoped = (a) => a.target?.room === 'same';
  return {
    needs: conditions.map((c) => ({ text: sayCondition(c, house), ok: holds(c, house, t) })),
    steps: steps(then, house).map((a) => {
      const text = sayAction(a, house); if (a.type === 'tell' || !a.target) return { text, changes: [], same: 0, person: 0, where: false, tell: true }; const target = scoped(a) ? { ...a.target, room: undefined } : a.target;
      const hit = house.devices.filter((d) => d.status === 'in_use' && matches(d, target)); const out = { text, set: a.set, changes: [], same: 0, person: 0, where: scoped(a) };
      for (const d of hit) { const s = state(d.id); if (Object.entries(a.set ?? {}).every(([k, v]) => s?.[k] === v)) out.same += 1; else if (!ruleMay(d.kind, a.set, s)) out.person += 1; else out.changes.push({ device: d, was: Object.fromEntries(Object.keys(a.set).map((k) => [k, s?.[k]])) }); }
      return out;
    }),
  };
}
/** Every time a rule ran since `from`, newest first: [{ at, because }]. */
export const ran = (house, id, from) => house.events.filter((e) => e.type === 'rule' && e.rule === id && e.at >= from).map((e) => ({ at: e.at, because: e.because })).reverse();
/** Why it ran, or nothing when it ran because of the hour: the hour is
 *  beside it already. */
export const why = (because) => (!because || /^it was /.test(because) ? null : because === 'you ran it' ? 'run by hand' : because);
/** What the house did by itself since `from`, and what somebody had it do
 *  with one press, newest first: [{ at, rule, scene, because, who, held }].
 *  `held` is what stopped a rule that would have run. */
export function did(house, from) {
  const out = house.events.filter((e) => e.at >= from && (e.type === 'rule' || (e.type === 'scene' && !e.rule))).map((e) => (e.type === 'rule' ? { at: e.at, rule: house.rules.find((r) => r.id === e.rule) ?? { id: null, name: e.text, then: [] }, because: e.because } : { at: e.at, scene: { id: e.scene, name: e.text }, who: e.who }));
  for (const r of house.rules) if (r.lastSkip?.at >= from && !(r.lastRun > r.lastSkip.at)) out.push({ at: r.lastSkip.at, rule: r, held: r.lastSkip.blocked });
  return out.sort((a, b) => b.at - a.at);
}
/** Rules in the order they matter: due by the clock within a day, and
 *  the ones waiting for something nobody can foresee. */
export function ahead(house, t, rules = house.rules) { const on = rules.filter((r) => r.enabled).map((rule) => ({ rule, at: nextRun(rule, t, house.place) })); return { due: on.filter((x) => x.at !== null && x.at - t <= DAY).sort((a, b) => a.at - b.at), later: on.filter((x) => x.at !== null && x.at - t > DAY).sort((a, b) => a.at - b.at), waits: on.filter((x) => x.at === null) }; }

/** Where a distance falls on the way home, 0 to 1: nearer miles are
 *  given more room, because that is where things happen. */
export const along = (miles, far) => Math.sqrt(Math.min(1, Math.max(0, miles) / far));
/** The distances rules wait for: [{ miles, rules }], nearest first. */
export function marks(rules) { const by = new Map(); for (const r of rules) for (const w of r.when ?? []) if (w.type === 'distance') by.set(w.miles, [...(by.get(w.miles) ?? []), r]); return [...by].sort((a, b) => a[0] - b[0]).map(([miles, rules]) => ({ miles, rules })); }
