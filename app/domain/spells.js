// spells.js - when something was on, from the changes written down.

/**
 * The stretches a device was active in [from, to], oldest first:
 * [{ from, to, now, cut, who, rule }]. `cut` began before `from`, `now`
 * has not ended. `active` is what it is at `to`, for a device with no
 * change on record. Before a device first spoke it counts as not on.
 */
export function spells(events, device, from, to, active = false) {
  const all = events.filter((e) => (e.type === 'change' || e.type === 'first') && e.device === device && e.at <= to); const mine = all.filter((e) => e.at >= from); const before = all.findLast((e) => e.at < from);
  const out = []; let on = before ? before.active : mine.length ? mine[0].type !== 'first' && !mine[0].active : active; let start = on ? { from, cut: true, since: before?.at ?? null, who: before?.who ?? null, rule: before?.rule ?? null } : null;
  for (const e of mine) { if (e.active === on) continue; if (on) out.push({ ...start, to: e.at, now: false }); else start = { from: e.at, cut: e.type === 'first', since: e.type === 'first' ? null : e.at, who: e.who ?? null, rule: e.rule ?? null }; on = e.active; }
  if (on) out.push({ ...start, to, now: true });
  return out;
}
/** Several devices' stretches as one: any of them on. */
export function together(list) { const out = []; for (const s of [...list].sort((a, b) => a.from - b.from)) { const last = out.at(-1); if (last && s.from <= last.to) { last.to = Math.max(last.to, s.to); last.now ||= s.now; } else out.push({ ...s }); } return out; }
export const lasted = (list) => list.reduce((a, s) => a + s.to - s.from, 0);
