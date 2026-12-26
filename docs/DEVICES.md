# Devices: what to buy, what to avoid

Researched 25 December 2026. Prices are indicative and need checking on
the day. The test for everything here is one question: **does it still
work, from our own computer, when the maker's servers do not?**

"Read" means the interface was read in source code or the maker's
documents. "Reported" means it was seen only in a summary. Nothing has
been tried on a real device yet.

## Buy, and in this order

| # | What | Why | About |
|---|---|---|---|
| 1 | Network cable to every room, and a router that lists what is on it | Everything else stands on it | - |
| 2 | A small quiet computer (Intel N150, 16 GB, SSD), with Zigbee and Thread sticks on extension leads | The hub | £250 to £330, sticks £20 to £40 each |
| 3 | A small battery backup for the hub, router and switch | The house keeps working in a power cut | £60 to £120 |
| 4 | A smart meter display that speaks MQTT, or the supplier's mini | Live electricity and gas | - |
| 5 | Zigbee or Matter leak, door and temperature sensors | Cheap, and they work with anything | £5 to £10 each |
| 6 | Drayton Wiser heating, or an OpenTherm controller | A local interface (read) | - |
| 7 | Shelly relays behind the existing switches | The switch on the wall still works; needs no cloud (read) | £21 to £29 each |
| 8 | Reolink wired doorbell and cameras | Video stays in the house (read) | £70 to £106 |
| 9 | Nuki lock | MQTT and Matter (reported) | £239 to £329 |
| 10 | IKEA STARKVIND purifier; Bosch or Siemens kitchen appliances if replacing one anyway | Local control | - |

An electrician fits relays, clamps and anything in the consumer unit. A
relay that needs a neutral wire will not work where the switch has none:
the dimmer model does without.

## Avoid

| What | Why |
|---|---|
| Ring | Cloud only, and no way to read its video ourselves |
| Hive, Tado | Cloud only, or rationed. Tado X only through Matter |
| Wi-Fi switches that need the maker's app | They stop when the maker does |
| Wi-Fi-only cameras | They drop when they matter |
| Philips purifiers | Newer firmware can shut local control |
| Paying more for "smart" on an appliance | LG, Samsung and Miele are cloud only |
| Any portable heater that starts by itself | A fire risk. The app will not do it |

## Things the hub listens to but never controls

Smoke and heat alarms stay a mains, interlinked, certified set that works
with no computer at all. The same goes for the boiler's own safety.

## At home, away, and the wall

- An iPad cannot call a box on the home network from a public web page,
  so at home the hub serves the app itself.
- Best: `https://hub.` on a domain we own, pointing at its address at
  home, with a free certificate renewed by itself. Nothing to install on
  the wall iPads.
- Away: a private network app (Tailscale's free plan) reaches the same
  address. Locks, gates and cameras are only ever reached this way.
- Knowing who is home: two phones' own Arrive and Leave shortcuts, backed
  up by the Wi-Fi list. A phone sleeps, so wait ten minutes before
  believing it has gone. Nothing unlocks on presence.

## Warming the house for coming home

At about a degree an hour, twenty minutes' notice gains a third of a
degree. So the useful moment is leaving work, not nearly home, and the
house is set back rather than switched off. The hub learns the real rate.

## Outside services, all free

| For | Service |
|---|---|
| Half-hourly prices and use | The supplier's own interface, with our key kept on the hub |
| How clean the grid is | National Grid's carbon intensity service, no key |
| Broadband by satellite | The dish answers on the home network, no sign-in |
| Weather | A free forecast, no key |

## Not yet proven

- An iPad on the wall for weeks at a time.
- How reliable Apple's Arrive and Leave shortcuts are.
- Whether current UK air-conditioning adapters keep a local interface.
- Every price above.
