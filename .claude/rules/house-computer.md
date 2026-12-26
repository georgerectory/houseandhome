---
paths:
  - "app/kernel/**"
  - "app/sim/**"
  - "app/home/**"
  - "hub/**"
---

# The house and its computer

- `house.command` is the only way to change a device: check, adapter,
  state, event, rules, record. "Who turned that on, and why?" always has
  an answer.
- The kernel and the simulator are pure: no DOM, no fetch, no clock of
  their own. The same kernel runs in the page and on the hub.
- The simulator is one more adapter. A screen never knows the difference;
  it shows the mark that says so.
- A reading nobody has reported is null, and reads "Not known". Only a
  report from the device counts as done. An expired command is dropped,
  never replayed.
- A rule cannot unlock, open a gate or disarm: `ruleMay` in
  `app/kernel/capabilities.js`, checked again by the hub.
- The hub has no dependencies. Passphrases and PINs are stored hashed,
  attempts are limited, and a change must come from our own page.
- Rules and scenes written in conversation reach the hub as offers and
  take effect when somebody at home accepts them.
- `house.json`, the database, device secrets, the real plan and the
  camera addresses live in `HUB_HOME`, never in this repository.
- Test with `node tools/gates.mjs unit hub`, including a house where
  nothing has reported yet.
