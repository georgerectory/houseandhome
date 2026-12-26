---
name: renovation
description: Plans, costs, sequences and records renovation work - jobs, roadmap, budget and deposits, materials and stockpiles, quotes, spending, and a property's life from candidate to owned. Use when adding or changing a job, recording spend, running a deposit, asking what is next or what it costs, or adding, archiving or purging a property.
---

# Renovation

1. **Ground.** `brain_context('<household>')`. With an active house,
   `house_context('<room>')`. With none, say there is none.
2. **Search, then enrich.** A second row for the same job is the usual
   mistake. `distinct_from` records "these are not duplicates".
3. **Write** as `drafted`, with why in `work_notes`.
4. **Read back**, and say how to undo it.

| The work | How |
|---|---|
| Spend | Match an open job, set `spent_actual`, close it, let the learning tables take it |
| A deposit | `run_deposit_allocation('<deposit>')`. It refuses an unconfirmed contribution, on purpose |
| A plan changed | Move the job. The shopping list, the totals and the roadmap follow |
| Geometry changed | `npm run takeoff`, compare with the stored targets, reconcile each difference deliberately |
| A property | `new_property`, `make_active`, `set_property_status`, `finalise_property` |

## The order of work

Safety, water, structure, services, thermal, surfaces, fit-out,
cosmetics. Do not decorate what will be demolished, plaster what will be
rewired, floor under dirty work, or close a wall until it is measured
dry. Where a job breaks this, say so on the row (a `risk` note tagged
`review:scope-conflict`) and let the owner decide.

- Structure, gas, notifiable electrics and licensable asbestos are not
  DIY. A building from before 2000 is surveyed for asbestos before any
  strip-out. Nothing from site is burned.
- Plaster follows the wall: gypsum on a cavity wall, lime on solid brick
  (`walls.construction`).
- The standing scope is a full restoration, back to the brick. A property
  can set its own; read its scope decision first.
- A costed parent and a costed child count the same money twice.
- Prices older than six months are checked again.

| More | Read |
|---|---|
| Priority, the pot, the list, quantities, stockpiles, links | `references/deciding.md` |
| Scopes, the property lifecycle, purge, learning upward | `references/properties.md` |
| Drawings, stages and variants | `docs/BUILDING-MODEL.md` |
