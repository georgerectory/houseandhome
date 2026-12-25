// private.js - what one person must not see. The database never sends
// these rows; this is the same rule for example data, and for a screen
// anybody can walk past. `who` is the person looking, or null when it
// could be anyone.
const open = (r) => r.status !== 'closed';
export const giftSeen = (g, who) => (who ? g.hidden_from !== who && g.person_id !== who : !g.hidden_from);
/** Their own, and the ones that belong to both. Never somebody else's. */
export const goalSeen = (g, who) => !g.owner || g.owner === who;
export const giftsFor = (gifts, who) => gifts.filter((g) => open(g) && giftSeen(g, who));
export const goalsFor = (goals, who) => goals.filter((g) => open(g) && goalSeen(g, who));
/** What one person may carry away. It never says that anything was left out. */
export function takeaway(all, who) {
  const goals = all.goals.filter((g) => goalSeen(g, who)); const mine = new Set(goals.map((g) => g.id));
  const people = all.people.map((p) => { const { present_budget: aside, ...rest } = p; return aside !== undefined && (who ? p.id === who : p.kind === 'member') ? rest : p; });
  return { ...all, people, goals, goal_logs: all.goal_logs.filter((l) => mine.has(l.goal_id)), gifts: all.gifts.filter((g) => giftSeen(g, who)) };
}
