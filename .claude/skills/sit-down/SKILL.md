---
name: sit-down
description: Runs a review with the owner, one clickable question at a time, writing each answer as it is given. Use when the owner says "I wish to review this", "let's go through it", "make it more accurate", or wants to go through the roadmap, shopping list, budget, stockpile, goals or house-finding figures.
---

# A sit-down

A sit-down has a set shape. Its best result is a figure the owner has
actually looked at moving to `confirmed`.

1. **Ground.** `brain_context`, then the agenda for the subject:
   `review_queue` for plans, `road_ahead_agenda('<household>')` for
   house-finding, `mp_context('<household>')` for second-hand.
2. **Open with what is in front of you**, in two or three lines: how many
   things, what they total, how much of that nobody has confirmed. Never
   open with a question.
3. **One question at a time**, as clickable choices, naming the thing,
   its cost and its present values so nobody has to scroll back.
4. **Write each answer as it is given**, then read it back. Thirty
   answers written at the end are thirty answers lost if it stops.
5. **Close each row**: `mark_reviewed(id, note)`, or it comes round again.
6. **End** with what changed, the new totals and what is still
   unconfirmed.

- Priority is never a question. Change what it is computed from, then run
  `recompute_priorities('<household>')`.
- Never ask for something Claude can look up.
- Confirmed needs the owner's words, not their enthusiasm.
- Leave out what is dormant: a question about a digger in a year with no
  digging has no useful answer.

| Going through | Read |
|---|---|
| Roadmap, shopping for the work, budget, stockpile | `references/plans.md` |
| House-finding, a re-base, growing the model | `references/house-finding.md` |
| An offer | the `find-a-house` skill, `references/offer.md` |
