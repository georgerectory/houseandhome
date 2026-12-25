# The plan: a home operating system we own

25 December 2026. This replaces the August design record and the
November overhaul plan, both kept in `docs/archive/`. `docs/STATE.md`
says what is in flight; this says what is being built, why, and how we
will know each part works.

## What it is for

One place that finds a house, plans and costs its renovation, and then
runs the home for two people for years. It is ours: our code, our
database, our own box in the cupboard when there is a house. Outside
services are used only to reach a device or a meter that offers no other
way in. Running cost: nothing beyond electricity.

Two ways in, and the split is the point:

- **Conversation with Claude** does the thinking and the filing: plans,
  scope, figures, research, new automations, tidying the data.
- **The app** is for living with it: see the house, switch things, tick
  a chore, flick through recipes, drag what we want into the basket,
  order. Nobody has to feed it.

## Decisions, and why

| # | Decision | Because |
|---|---|---|
| 1 | One app shell with hash routes, no build step, one 10 KB UI library vendored | 12 near-identical pages repeated each other; a build chain is one more thing to maintain for ten years |
| 2 | The kernel (`app/kernel/`) is the only path to a device: check, adapter, state, event, rules, record | "Who turned that on, and why?" must always have an answer |
| 3 | The simulator is an adapter behind that same kernel, not mock data in screens | Real devices replace simulated ones singly, and no screen changes |
| 4 | Our own hub (one Node process, no dependencies, SQLite) runs the house and serves the app at home | Safari will not let a public page call a box on the home network, and a house must work with the internet down |
| 5 | The public site never controls locks, gates or cameras | The public web is the wrong place for a front door |
| 6 | Household tables take writes from the app; planning and money tables lose theirs | Today the browser can write to every table. "Planning stays in conversation" should be enforced by the database, not by manners |
| 7 | Every app write is recorded with old and new, and can be undone | Nobody trusts a system that cannot take it back |
| 8 | Real locks, floor plans, device lists and occupancy never enter the public repository | A floor plan with the alarm drawn on it is a burglar's briefing |
| 9 | Automations are data, read as sentences, few by default, and can never unlock, open a gate or disarm | People keep simple automations and switch off clever ones |
| 10 | Need beats dates: chores rank by how overdue they are for what they are | A missed week should not become a wall of red |
| 11 | No automatic checkout. One press fills the shop's own basket; a person pays | Shops block bots, and an order nobody saw is a mistake waiting |
| 12 | No home-made password manager. The app records where a login lives, never the login | Getting this wrong costs everything; good free ones exist |
| 13 | Figures carry their trust. Simulated and example data say so wherever shown | Carried over from the first system, where it proved its worth |
| 14 | The existing engines (budget, priority, roadmap, shopping, Road Ahead, Marketplace, building model) are kept and reused | They are right, tested, and the part that would be expensive to lose |

## The shape of it

Five places, the same on a phone, an iPad on the wall and a laptop:

| Place | Holds |
|---|---|
| **Today** | The house, drawn and slowly turning, with what is on lit up. What needs one of us. Who is in, the weather, dinner, today's jobs, scenes |
| **House** | The same drawing full screen: layers, floors, any room, any device. Replay a day. The cleaning route walked through it. Wi-Fi and warmth painted on it |
| **Household** | Shopping, recipes, chores, calendar, occasions (birthdays, cards, presents), people, goals, records (manuals, warranties, where logins live) |
| **Systems** | Warmth and air, lights and blinds, energy and water, appliances, network, security, sound, automations, health of the system itself |
| **Plans** | Projects and roadmap, buying for the work, money and bills, finding a house, second-hand hunting, materials, the drawings, the handbook |

Every module answers one question in one line before it is opened, and
is always in one of four states, shown the same way everywhere: **live**,
**simulated** (or example), **not fitted** (greyed, tap to see what
fitting it takes), **needs attention**.

## Layers

    app/kernel/   the house: vocabulary, commands, rules, history, places
    app/sim/      an invented household living in a drawn house
    app/engine/   the tested engines carried over
    app/data/     where rows come from: example, Supabase, or the hub
    app/ui/       the design system: tokens, components, charts
    app/scene/    the drawn house
    app/modules/  one folder per module: what it knows, what it shows
    hub/          the box in the cupboard: serves the app, talks to devices
    supabase/     the schema, one file per domain
    tests/ tools/ what proves it

A layer may use those above it in this list, never those below, and the
kernel uses nothing. Tests enforce it.

## Data

- Supabase stays the record. New tables for household, home and devices
  follow the existing rules: household scoped, row-level security forced,
  nothing deleted, tested in the same change.
- Two finer rules are new: **private to me** (goals and their logs) and
  **hidden from the recipient** (presents). Both are database policies,
  not screens that choose not to show something.
- Device readings live on the hub, a minute at a time, and only daily
  totals go to Supabase. That keeps the free tier free and the detail at
  home.
- Example people and data are invented. The public repository holds
  nothing about who we are.

## Stages, and how we know each is done

| Stage | Done when |
|---|---|
| 1. Kernel and simulator | A simulated week uses believable power, gas and water; every reading adds up to its meter; a rule cannot unlock a door |
| 2. Design system and shell | Every screen works at phone, iPad and laptop size, light and dark, by keyboard, with nothing under 24px and no console error |
| 3. The drawn house | Turns slowly, stops when touched, shows every device in place, long press switches it, and a list does the same without the drawing |
| 4. Household modules | Each works with example data today, writes and undoes, and searches |
| 5. System modules | Each reads the kernel only, and shows cost or comfort in plain words |
| 6. Plans modules | All 70 things the old site did are still there or were retired on purpose, listed |
| 7. Schema | Applies clean to a real Postgres; isolation, private and hidden rules proven; live digests match |
| 8. Hub | Runs the same kernel; serves the app; adapters for Shelly, MQTT, Hue, Octopus, ping; survives a restart |
| 9. Instructions | CLAUDE.md under 150 lines, the rest as rules and skills, a gate that fails when a document names something that does not exist |
| 10. Release | Version, changelog, every gate green, reviewed by independent readers |

## After this release

1. Wake the database, apply the schema, load the private lists.
2. The owner decides when it goes live (the site publishes from `main`).
3. When there is a house: draw it, confirm the fit-out, buy the box.
   Then one device type at a time, in this order: meters, leak and smoke
   sensors, heating, lights, doorbell, locks.

What to buy, what to avoid, and what each costs is in `docs/DEVICES.md`.
