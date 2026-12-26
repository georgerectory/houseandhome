---
name: house-computer
description: Sets up and looks after the house's own computer (the hub) and real devices - lights, heating, meters, sensors, locks, cameras, the network - and writes automations. Use when a real device is bought or misbehaving, when setting up the hub or a wall panel, or when the owner wants something to happen by itself.
---

# The house's computer

`hub/README.md` is how to install and run it. `docs/DEVICES.md` is what to
buy, what to avoid and why.

**A new device**
1. Check `docs/DEVICES.md`: does it work without the maker's cloud?
2. Put it on the drawing: an entry in `house.json` in `HUB_HOME`, with a
   room, a place, `source` and its topic. Never in this repository.
3. A make we do not speak yet is one profile in `hub/profiles.js` and its
   test. Nothing else changes.
4. Watch it report before trusting it. Until it does, it is "Not known".

**An automation**
1. Say it as one sentence first. If it needs two, it is two rules.
2. `checkRule` in `app/kernel/rules.js` refuses what a rule may not do:
   unlock, open a gate, disarm.
3. It goes to the hub as an offer and starts when somebody at home
   accepts it. Few and dull beats many and clever.

**Something is wrong**
Look at This system in the app, then the hub's log. A silent device is a
battery, the network, or the device, in that order.
