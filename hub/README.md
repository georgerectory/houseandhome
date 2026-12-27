# The house's computer

One program on one small computer at home. It runs the house, keeps its
readings, and serves the app to every phone and wall screen, with or
without the internet. It needs Node 22.13 or newer and nothing else.

## Try it anywhere

    npm start

That is the example house on port 8080. Add yourself, then open the page:

    node hub/index.js person alex

## Put it in a real house

1. A small computer with Debian, on a network cable. `docs/DEVICES.md`
   says which.
2. Node 26, the current long-term version, then the app and the service:

       sudo useradd --system --home /var/lib/houseandhome house
       sudo git clone https://github.com/georgerectory/houseandhome /opt/houseandhome
       sudo cp /opt/houseandhome/hub/houseandhome.service /etc/systemd/system/
       sudo systemctl enable --now houseandhome

3. `house.json`, in its folder (`HUB_HOME`, which the service sets to
   `/var/lib/houseandhome`). `hub/house.example.json` is the pattern: the
   drawing, where the house is, the tariff, the people, and each device
   with its room, its place on the drawing and how to reach it. The hub
   refuses to start on one that would mislead, and says why.
4. Each person, as the same user the service runs as:

       sudo -u house HUB_HOME=/var/lib/houseandhome node /opt/houseandhome/hub/index.js person alex

5. A name and a certificate for it, if there is a domain: put the paths in
   `tls`, and the name in `names`. Without one, open it by its address.

**That folder holds the plan of the house, its devices, their passwords
and who is in.** It is readable by the service alone, it is never in this
repository, and its backups deserve the same care.

## What it does by itself

- Every minute it keeps a reading; after fifteen days only the daily
  totals. What was switched, by whom or by which rule, is kept two years.
- Every night it copies its records into `backups/`, checks the copy, and
  keeps fourteen. One that fails is tried again every hour, and said.
- Once an hour it looks for automations written in conversation. They wait
  on the Automations screen until somebody at home accepts one.
- Once a day it leaves one line in the database: meter totals, how warm
  and damp the rooms were on average, and what the electricity went on.
  Days without the internet are caught up, a fortnight at most. Nothing
  about locks, cameras or who is in ever leaves the house.

## Devices

Zigbee devices arrive through Zigbee2MQTT and Shelly devices directly,
both by way of Mosquitto on the same computer. `hub/profiles.js` has a
profile for each make; `plain` covers anything that speaks simple JSON.

A phone says "home" or "away" by a shortcut that posts to `/api/here` with
its own secret, made by `node hub/index.js phone alex`. That secret can do
nothing else.

## Looking after it

`hub` below is short for
`sudo -u house HUB_HOME=/var/lib/houseandhome node /opt/houseandhome/hub/index.js`.

| To | Do |
|---|---|
| See what it is doing | `journalctl -u houseandhome -f` |
| Update | `sudo git -C /opt/houseandhome fetch --tags && sudo git -C /opt/houseandhome checkout <version>`, then `sudo systemctl restart houseandhome` |
| Go back | The same, with the version before |
| Change a passphrase, which also signs them out everywhere | `hub person alex` |
| Sign somebody out everywhere | `hub out alex` |
| Restore | `sudo systemctl stop houseandhome`, then `hub restore hub-2027-01-14.db`, then `sudo systemctl start houseandhome`. It checks the copy, and puts what was there aside. Never copy a file over `hub.db` by hand |

The wall switches, the boiler's own controls, the smoke alarms and the
door keys all work with this computer switched off. Keep it that way.
