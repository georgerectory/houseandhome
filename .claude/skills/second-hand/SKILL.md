---
name: second-hand
description: Judges second-hand furniture and fittings from a screenshot, link or description - what it is, whether it is any good, what to offer and where to stop - and researches price ladders, records purchases and runs the saleroom sweep. Use for any marketplace listing, auction lot, "is this a good deal", "what should this cost" or "I bought it".
---

# Buying second hand

1. **Ground.** `select mp_context('<household>')`.
2. **Say what it is** and what the photographs do not show. Match a
   profile and call `mp_profile_brief('<household>', '<key>')`.
3. **Answer every check** `pass`, `fail` or `unseen`, with the evidence.
   The grade and the price band are computed from that.
4. **Give a verdict** with its reason, the opening offer, where to stop,
   and the message to send. The owner sends it.
5. **Write the find** and read the ledger back.
6. **One committed bottom line.**

- Prices, checks and makers are Claude's to research. Taste, spending and
  collecting are the owner's. Never ask the owner to confirm a price.
- Nothing is bought above the good price while nothing is urgent.
- Sold prices are evidence. Asking prices and a seller's words are not.
- Nearly right, cheap, free or nearby is not a reason. Say no in a line.
- Never collect from a site that needs a sign-in or bars robots.
- `mp_record_purchase()` never closes a shopping line. The owner does.
- A scheduled sweep never moves a verdict past `watch`.

`references/guide.md` has all of it: the grades and guards, how prices
are earned, the hunt order, the budget against published figures, the
channels, and the step-by-step for each of the five kinds of session.
