# Architecture

The shape of the whole thing. Why it is this shape is in `docs/PLAN.md`;
what is in flight is `docs/STATE.md`.

## The parts

| Part | Is | Runs |
|---|---|---|
| `app/` | Everything anybody sees. No build step; layers and contract in `app/README.md` | In the browser |
| `app/kernel/` | The house: what a device is, commands, rules, history | In the browser and on the hub, the same files |
| `hub/` | The house's own computer: serves the app at home, talks to devices, keeps readings | One Node process, no dependencies |
| `supabase/schema/` | The record: household, plans, money, house-finding | Postgres, row-level security forced |
| `tools/`, `tests/` | What makes and proves it | Here, and on GitHub |

Three places the app gets its house and its rows from, chosen by itself:

| | The house | The rows |
|---|---|---|
| **Example** (nobody signed in) | Played by the simulator | `data/fixtures/`, invented |
| **Signed in** | The simulator, marked as such, until there is a hub | Supabase |
| **Served by the hub** | The hub's | Supabase, or the example |

## Who may write what

| Rows | The app | Claude, in conversation |
|---|---|---|
| Household: shopping, jobs, meals, dates, people, presents, goals, records, inbox | Yes: added, changed and closed, recorded with old and new, and undone from the message that says it happened | Yes |
| Devices, rules and scenes | Asks the hub | Writes an offer; somebody at home accepts it |
| Planning, money, house-finding, second-hand | No: the database refuses | Yes |

`supabase/schema/98_household.sql` has the household tables and their
rules: a goal is seen by its owner, a present is not seen by the person it
is for. `99_access.sql` runs last and has the final word on every grant.

## What is joined to what

Every screen reads the same rows from one store in the page
(`app/data/store.js`, `app/data/plans.js`), so a change made on one shows
on all of them at once, and on every other signed-in screen within
moments: `home_changed()` says which rows and which plans moved. Nothing
that can be worked out is stored a second time.

| Thing | Leads to, and is shown with |
|---|---|
| Room | Its devices, jobs, planned work, papers, equipment, stores; its floor on the drawing |
| Device | Its room, the automations that listen to it or move it, its papers |
| Job at home | Its rooms, whose turn it is, the round on Today, the days it can move to |
| Dinner | Its recipe, who cooks, the shopping it needs; an item says which night it is for |
| Person | Their birthday, presents, cards, jobs, bills and dates |
| Day | Dates, birthdays, bills, jobs, deliveries, papers ending, dinner; whether it is clear |
| Goal | The dates that go towards it, and the screen that helps |
| House looked at | Its drawings and map pin, its sale, what was said and decided about it |
| Planned job | What it waits for, what it needs bought, its room, its materials, its share of the pot |
| Bill | The meter it pays for, the date it leaves, the diary entry it belongs to |
| Anything found out | Where it came from, what it is evidence for, what it replaced, all in What we know |
| Anything | Find or add |

What belongs with what is worked out in `app/domain/joined.js` and, for
plans, `app/home/plans/ties.js`; `node tools/check-app.mjs joined` changes
a thing in one place, looks for it in the others, and follows the links.

With no connection the app still opens (`sw.js`), shows the lists as last
read and keeps what is changed until it can be sent. A list that belongs
to the household and not to one house is shown whether or not a house is
chosen.

## Three modes

| Mode | When | What the system is about |
|---|---|---|
| SEARCH | No active property (now) | Listings, places, the market, money, the preference matrix |
| FOCUS | A house is chosen and made active | That one house: building model, takeoff, works, shopping, offer, Handbook |
| OWN | After completion | The home, permanently |

## How Claude reaches it

Four calls, all SECURITY INVOKER (they read through the caller's own
row-level security), defined in `supabase/schema/92_brain.sql`:

| Call | Returns |
|---|---|
| `brain_context(household)` | The start of every session: mode, active house and candidates, lead listings, next dated actions, recent decisions and signals, open contradictions, the preference matrix summary, counts |
| `brain_about(household, ref)` | Everything about one thing, by the ref a person would use: `L55`, `P-004`, `R-22`, `S-107`, `E140`, `C-01`, a place key or name, a variable key. A listing comes back with its facts and their sources, comparables strongest first, evidence, appraisals, signals, contradictions and events |
| `home_context(household)` | The everyday side: the inbox, what is low, what is due, what is ending |
| `brain_search(household, words)` | Ranked search over every entity: full text plus trigram similarity, the thing itself ranked above what is said about it |

A fifth scores a house: `brain_score(household, listing,
'house1' | 'forever')` (`supabase/schema/93_scoring.sql`) returns fit and
money against the preference matrix, side by side and never blended,
the value band, the working for every criterion and a one-line verdict.

`brain_entities` (a view) is the index under all of them: one row per thing
the brain holds, with a type, a ref and the text search reads.
`refresh_brain_links(household)` re-derives the engine-set links.

## The entity model

| Entity | Table | Notes |
|---|---|---|
| Listing | `ra_listings` | Every house ever seen; L and G codes |
| Listing fact | `listing_facts` | One current fact per listing and attribute (EPC, heating, drainage, flood band, covenants...); a newer value supersedes, a confirmed one is never replaced |
| Property | `properties` | A house modelled in depth (P codes); linked from its listing |
| Place | `places` | Villages, towns, wards, postcode sectors and districts, counties |
| Market statistic | `market_stats` | A number about a place: metric, segment, period. Per-m2 quartiles are `median_price_m2` with segment `p25`/`p50`/`p75` |
| Comparable | `ra_comparables` | A real sale or listing used to value a listing, with beds and floor area |
| Lender product | `lending_products` | One row per product, dated |
| Forecast | `forecasts` | One row per forecaster, area, vintage and year |
| Source | `sources` | Where a fact came from: a page, an email, a research reply, the owner |
| Evidence | `ra_evidence` | A sourced claim, with a topic from `topics` and a STATED/VERIFIED/ESTIMATE/CHECK label |
| Assumption | `ra_variables` | A model input, keyed `<namespace>.<thing>`; never a computed answer, never a house or place name in the key |
| Signal | `ra_signals` | The owner's words (S codes) |
| Decision | `decisions` | The owner's choices (R, RA, G, P codes) |
| Contradiction | `contradictions` | Two sources that disagree, open until the owner rules |
| Criterion | `criteria` + `criterion_history` | The preference matrix (below) |
| Link | `knowledge_links` | Any entity to any other, with a kind, a strength 0-1 and the basis it was set on |

Rooms, work items, money, stock and the building model are described in
the `renovation` skill.

Buying second hand has its own small model beside these - profiles,
checks, makers, finds, price observations, searches and grounds, the
`mp_` tables - with its own grounding call, `mp_context(household)`. It
belongs to the household, not to a house, and points at `sources` for
its price evidence. The `second-hand` skill is the reference.

## The preference matrix

One row per criterion (`C-01`...). Each has:
- **scope:** `all`, `house1` (judged on numbers) or `forever` (judged on
  feel);
- **axis:** `fit` or `money`. R-22 keeps the two apart and never blends
  them;
- **attribute:** the listing fact or column it reads;
- **ranges:** an ideal range and an acceptable range (or ideal,
  acceptable and never value sets);
- **weight:** 0-10;
- **flexibility:** `none`, `low`, `medium` or `high`;
- **confidence:** it starts `drafted`; only the owner's word confirms it.

A value outside "acceptable" is a deal-breaker unless the flexibility lets
it be flexed: a flexed value passes, scores nothing on that criterion and
is flagged, so it only wins on exceptional numbers. A value in "never" is
absolute and is never flexed, whatever the flexibility (the hard rules, `ra_rules`). Where a
criterion came from is a `drives` link from the signal, decision or rule
that set it. Every change is written to
`criterion_history` by trigger, with its reason; a change without
`house.change_why` is refused, and history is never edited.

## Scoring

- **Value per criterion:** the listing row (beds, floor area, plot, drive
  time, type, condition, price), else its current listing fact. Free text
  goes through `brain_norm_value`, a short list of readable patterns
  ("oil-fired radiators" is oil central heating; "unknown..." stays
  unknown). The working shows the original text beside the mapped value.
- **Numeric:** ideal scores 1; acceptable falls from 1 at the ideal edge
  to 0.6 at the acceptable edge.
- **Category:** a whole-phrase match ("detached" is not in
  "semi-detached"). "Never" fails; ideal scores 1; acceptable 0.6.
- **Outside acceptable:** fail at flexibility none or low; flexed (0,
  flagged) at medium or high.
- **Unknown:** excluded and counted against coverage, never a fail.
- **Score:** sum(weight x s) / sum(weight) over the known criteria, 0-100,
  per axis.
- **Value band:** per m2 from the listing's comparables with a floor area
  and a strength of 0.3 or more (p25/p50/p75) x the listing's floor area;
  three or fewer fall back to the postcode district's quartiles; no floor
  area means no band, said plainly.

Every rule is proved on invented data in `tests/sql/scoring.test.sql`,
with each expected figure worked by hand in the comments.

## Links and strength

Engine-set links carry a strength and say which rule set it:
- `comparable_for` (`engine:comparable_v1`): kind (sold 1, guide 0.7,
  asking 0.6, estimate 0.3) x recency (falling to 0.3 over four years) x
  size match x bedroom match.
- `evidence_for` (`engine:evidence_v1`): label weight (VERIFIED or STATED
  1, ESTIMATE 0.5, CHECK 0.3, unlabelled 0.6), for every listing, property
  or decision the evidence names.
- `drives` (`claude:seed_matrix_v1`): owner's words to a criterion.

Links written by the owner or Claude are never touched by a refresh.

## Intake

Research replies load through `tools/ingest-research.mjs`. Its blocks map
to tables: the `find-a-house` skill, `references/research.md`. A fact about one house is a
`LISTING_FACTS` row and a number about a place is a `MARKET_STATS` row. A
confirmed figure is never overwritten; a disagreement becomes a
contradiction. A link the owner sends is read once, on request (R-23).

## Naming

- Tables are plural domain nouns. The `ra_` prefix is history: decision
  R-25 renames the core tables later, with views keeping the old names
  working for one stage.
- Codes: `L`/`G` listings, `P` properties, `S` signals,
  `R`/`RA`/`G`/`P` decisions, `E` evidence, `C` criteria.
- Assumption namespaces: `me`, `lending`, `tax`, `fees`, `costs`,
  `market`, `model`.
- The connector stops to ask about any statement containing the words
  DROP or DELETE, comments and data included.
