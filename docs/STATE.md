# STATE

What is in flight. Rewritten in place, 40 lines at most.

## Version 1.0

One app (`app/`), the house's own computer (`hub/`), household tables and
one list of checks. It is on `claude/house-system-overhaul-bokwwt` and
goes live when that merges to `main`, on the owner's word.

## The live database is part way through

- Done on 26 Dec 2026: a copy of every table in the schema
  `backup_20261226`, every count matching, and the household tables from
  `98_household.sql`, empty and closed to every browser.
- Still to apply, in this order: the rest of `98` (present budgets in
  their own table, `home_changed()` naming the plans that moved), then
  `99` (who may read and write), then the functions and views changed in
  `80` and `85` and the trust rule in the files that share it. Rehearsed
  on a copy of the live state; the fingerprint then matches.
- It replaces policies, so the connector asks the owner to approve it.
  The site on `main` cannot write once `99` is in: merge the same day.
- Then: compare the fingerprint, run the advisor, and load the private
  notes set aside for it. In the same load `building_key` changes on
  P-001 and P-003, and P-003 gets its pin.

## House-finding

No active house. P-003 archived (R-24); P-004 a candidate. Leads: L55,
then L65. For the owner: close L62 and L64? Drop L56 and L66? Nine
`w3-` contradictions, C-30 still drafted, eight open plan decisions.

## Second-hand

45 profiles, 27 ladders from sold prices. Four offers were live in
November: ask how they went.

## Known and left

- Nothing has met a real device, a wall panel, a real house or its map.
