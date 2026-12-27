---
name: household
description: Adds and tidies the household's everyday data - people, birthdays, presents, jobs, meals and recipes, shopping, calendar, bills, records and goals - and works through the inbox. Use when the owner mentions somebody's birthday, a recipe, a chore, a bill, a warranty, a resolution or habit, or asks to add, change or find something at home.
---

# The household

Everyday things can be added and put right in the app as well as here:
read the row as it is now before changing it. A long list, a photograph
or anything about money is quicker in conversation.

1. `select id from households`, then `select home_context('<household>')`.
   Read `home_inbox` where `status = 'open'`: things jotted down in the
   app. File each, close it, and say in `outcome` what it became.
2. Search before adding. One person, one row.
3. Write, read back, say what was added in a line.

| Thing | Table | Remember |
|---|---|---|
| A date in the diary | `scheduled_events` | Who it is for |
| Someone | `home_people` | `trade` for a plumber and the like; `have_back` if they were good |
| Birthdays, anniversaries | `home_occasions` | The year only when known |
| A present or an idea | `home_gifts` | `hidden_from` is whoever must not see it |
| A job that comes round | `home_chores` | How often it needs doing, not a date |
| A recipe | `recipes`, `recipe_ingredients` | Quantities per serving, steps with minutes; the minutes add up |
| Something bought again and again | `consumables`, `home_prices` | Shop, pack size, what was paid and when |
| A bill | `bills` | `drafted` until the owner confirms it |
| Something paid for | `home_spend` | One row a payment. A bank statement goes in through Data, which finds the ones already there |
| A meter reading | `home_readings` | The number on the dial, the day it was read |
| What a unit costs | `home_tariffs` | From the bill, with the day it starts. A new price is a new row |
| A manual or warranty | `home_records` | When it ends |
| Where a login lives | `home_logins` | Never the login itself |
| A goal | `home_goals` | Private to its owner unless they share it |

- **Goals are private by default**, above all anything about a body or a
  habit. They go to the database and nowhere else: not a file, a commit,
  a memory or a web search.
- `giftSeen` and `goalSeen` in `app/domain/private.js` are the rule in
  code, and `98_household.sql` is the same rule in the database.
- Ordering is the owner's press. Claude may fill a basket and never pays.
- A recipe from a website is rewritten in our own words, with its source.
