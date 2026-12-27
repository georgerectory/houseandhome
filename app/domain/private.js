// private.js - what one person must not see. The database never sends
// these rows; this is the same rule for example data, and for a screen
// anybody can walk past. `who` is the person looking, or null when it
// could be anyone.
const open = (r) => r.status !== 'closed';
export const giftSeen = (g, who) => (who ? g.hidden_from !== who && g.person_id !== who : !g.hidden_from);
/** Their own, and the ones that belong to both. Never somebody else's. */
export const goalSeen = (g, who) => !g.owner || g.owner === who;
export const giftsFor = (gifts, who) => gifts.filter((g) => open(g) && giftSeen(g, who));
/** A payment that would give a present away is left out for them, and out
 *  of every total they see. A screen anybody can pass shows none of those. */
export const paymentSeen = (s, who) => (who ? s.hidden_from !== who : !s.hidden_from);
/** What is set aside for somebody, unless the person looking is them. */
export const budgetSeen = (b, who, members) => (who ? b.person_id !== who : !members.includes(b.person_id));
export const goalsFor = (goals, who) => goals.filter((g) => open(g) && goalSeen(g, who));
/** What one person may carry away. It never says that anything was left out. */
export function takeaway(all, who) {
  const goals = all.goals.filter((g) => goalSeen(g, who)); const mine = new Set(goals.map((g) => g.id));
  const members = all.people.filter((p) => p.kind === 'member').map((p) => p.id);
  return { ...all, goals, budgets: all.budgets.filter((b) => budgetSeen(b, who, members)), goal_logs: all.goal_logs.filter((l) => mine.has(l.goal_id)), gifts: all.gifts.filter((g) => giftSeen(g, who)), spend: (all.spend ?? []).filter((s) => paymentSeen(s, who)) };
}
