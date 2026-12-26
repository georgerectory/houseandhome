---
name: find-a-house
description: Assesses a house listing, link, floor plan or auction lot; works out what to offer; loads research replies; changes the house-finding rules, roads, scenarios or variables. Use when the owner sends a property link or address, asks which house next, what to bid, or anything about Road Ahead, routes, mortgages or auctions.
---

# Finding a house

House-finding has its own data (the `ra_` tables), its own engine
(`app/engine/road-ahead/`) and one screen (Plans, Finding a house).

1. **Ground.** `select brain_context('<household>')`, then
   `select road_ahead_context('<household>')`. `brain_about(household,
   'L55')` returns one house with its facts and their sources.
2. **Search before adding**, by postcode, address and link. A house
   already known gets a new appraisal, not a second listing.
3. **Read the one page the owner sent**, portals included, and its
   brochure or plan. Never crawl. Note the address and date of every fact.
4. **Work it out**, then write it, then read it back.
5. **One bottom line**, consistent with the numbers above it.

## What binds every answer

- Fit and money are two answers and are never blended into one.
- Unknown lowers coverage. It is not a fail, and it is never guessed.
- A hard rule that is broken ends it: record it, say which rule.
- STATED (the owner said it), VERIFIED (a dated source), ESTIMATE
  (worked out), CHECK (needs a professional). Label every figure.
- A comparable is a real sale or listing with a date and a source.
- The owner's judgement sits beside the maths, never over it.
- An appraisal is never edited. A new one is a new row.
- A fact about one house is a `listing_facts` row; a number about a place
  is a `market_stats` row; each points at its `sources` row. No house,
  place or lender goes in a variable's key.
- Never "you can afford this".

## Which reference

| The work | Read |
|---|---|
| A listing, link or lot | `references/assessing.md` |
| What to offer | `references/offer.md` |
| Loading a research reply; month-by-month routes | `references/research.md` |
| Changing a rule, or what a verdict means | `references/rules.md` |
| Tables, tools, the boundary with projects | `references/road-ahead.md` |
| How a figure is worked out | `docs/road-ahead/FORMULAS.md`, `docs/road-ahead/VARIABLES.md` |
| Going through it together, or re-basing | the `sit-down` skill |

A house becomes a property to plan with `ra_promote_listing()`, and "the
house" with `make_active()`: the second only on the owner's word.
