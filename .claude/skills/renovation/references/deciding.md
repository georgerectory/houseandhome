# How the system decides

**Priority is computed, never typed.** `recompute_priorities()` scores
each item as room weight x theme weight x benefit weight, plus a bonus
for unblocking other work, plus decay pressure on preservation work,
minus a penalty when it is itself blocked. The three axes multiply so a
low score on any one holds the item down. Every row stores
`priority_explain`, so the order can always explain itself.

**Money follows priority, not cost.** One pot funds one list; jobs and
purchases are the same table. Every open costed item gets a share of
every deposit: geometric by rank, plus an equal floor share so nothing
ever reaches zero. Nothing is given more than it still needs, so what a
cheap thing at the top cannot use goes to the rest. Settled in integer
micro-pounds by largest remainder, so the shares sum to the deposit
exactly; only when everything is paid for is any left in the pot.

**The roadmap is one set of rows read four ways**: a timeline, by when,
by trade and by room. Grouping is by the axes a house has, never
anything resembling a department. Where a job sits comes from its own
`horizon`, `end_horizon` and `status` (`app/engine/roadmap-model.js`),
so moving work is a data edit. A trade filter matches the owning trade
or an associated one; a count goes under the owning trade alone, or the
totals lie.

**When the money would be there** is a separate question, answered in
Money under "Over time" by `app/engine/cash-plan.js`: when each room
could be paid for out of what is left each month. While any cost is
unconfirmed it gives years, not months, and says so.

**A thing is on the shopping list because a live job needs it.** Not
because somebody thought of it. A renovation list written in one sitting
contains a mini digger on the day the keys are collected, and the total
at the bottom is therefore wrong by thousands in the direction that
makes the whole plan look unaffordable. So the list is DERIVED: a
`requires_material` link runs from the job to the purchase, and
`shopping_list.demand_state` computes what that means right now -

| State | Means |
|---|---|
| `live` | A job that requires it is ready, in progress, or planned in the `now`/`next` horizon. It costs money this round. |
| `dormant` | It is required, but only by work nobody has started. Cost excluded from the total and reported separately, never hidden. |
| `standalone` | Nothing requires it; it is its own reason. A bed. A fridge. |
| `closed` | Done or dropped. |

Move the foundations job from `idea` to `planned`/`next` and the digger,
the muck away, the breaker and the compactor all appear together. Drop
it and they all go. **That is the whole mechanism for "the list adapts
when the plans change", and it only works because nothing is stored.**
So when a plan moves, move the JOB and let the list follow; never
hand-edit a total. `shopping_totals` splits buy from hire (hire is never
owned), reports `dormant_cost` so parked money is visible, and reports
`unconfirmed_cost` so a total made of drafted estimates says so on its
own face.

**Quantities come from `npm run takeoff`, never from a cell.** The
geometry is the authority; a number in `stock_targets.quantity_needed`
is only its shadow, and a shadow goes stale the moment a wall moves. So
whenever the extension, the garden or the room plan changes: re-run the
takeoff, diff it against the stored targets, and reconcile the
difference DELIBERATELY - with the basis rewritten to match. Every
takeoff line carries its own working in words and is `drafted` however
precise the geometry underneath it, because the rates are trade
convention and nobody measured them at this house.

**A stockpile is a spec, a count and a reason - in that order.**
`stock_targets` exists because four thousand reclaimed bricks is not a
purchase: it is a quantity you count toward over two years, acquired
many times at different prices, and the running total is the sum of
`stock_acquisitions` and is NEVER stored on the target. Four rules:

- **A spec you cannot hold a listing up against is not a spec.**
  "Reclaimed brick" fails. "Imperial 9 x 4 3/8 x 2 5/8in, soft red,
  sand-struck, circa 1880" passes. `reject_if` does the other half of
  the job. Without both, a stockpile becomes a pile of things that
  nearly match, and you cannot build a wall out of nearly.
- **Breakage is a negative haul, not a deletion.** "Twelve turned out to
  be wirecut" is a fact worth keeping.
- **Collecting against an unidentified spec is the expensive mistake.**
  A target whose material has not been seen in the flesh stays `idea`,
  not `collecting`, however confident the quantity is.
- **Some things get worse by being bought early.** A sanitaryware set
  bought before the bathroom is designed is a set that may not fit.
  Where that is true, say so in `notes` and leave the status at `idea`.

**Relationships are rows in `knowledge_links`, never a new column.**
Typed kinds. `requires_material` is what turns a job into a
shopping list; `matches_style` is what keeps fittings consistent across
rooms. Links close (`valid_to`), never delete. A link you write is
`proposed` until the owner confirms it.

**Second hand: the band and the grade are computed; the verdict is typed
and guarded.** A find stores what was asked and what was SEEN. Where the
price sits on the profile's ladder is derived, and so is the quality
grade - from the answers to the profile's checks and from the maker,
each answer carrying its evidence. The verdict stays typed, with its
reason, because a thing can be cheap and wrong; but a trigger refuses a
`buy` the grade and the style fit do not support. Quality and fit are
two tests and a refusal says which failed. Three more rules follow from
the same idea:

- **Bought is derived.** Outstanding, spent and saved come from the
  finds; a placeholder is counted apart and fills nothing.
- **Thresholds are earned, not typed.** Eight or more dated sold prices set a
  ladder, with the reason logged. An asking price is evidence of hope and drives
  nothing.
- **A purchase never closes a shopping line.** A line can be wider than
  the profiles that fill it, so the function reports and the owner
  decides.

The `second-hand` skill is the reference.
