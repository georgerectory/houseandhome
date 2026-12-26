// The pattern somebody copies on the day the hub goes in has to work.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkConfig, realHouse } from '../../hub/live.js';

const c = JSON.parse(readFileSync('hub/house.example.json', 'utf8'));
test('house.example.json needs a drawing and nothing else', () => assert.deepEqual(checkConfig(c), ['There is no drawing of the house.']));
test('it starts, listens for every device it names, and claims nothing yet', () => {
  const live = realHouse({ ...c, building: { rooms: [], levels: [{ id: 'ground', elevation: 0 }], walls: [] } }, { now: () => Date.UTC(2026, 0, 14, 18) });
  assert.ok(live.topics.length >= 4); for (const d of c.devices.filter((x) => x.mqtt)) assert.ok(live.topics.some((t) => t.startsWith(d.mqtt.topic)), d.id); assert.equal(live.house.devices.length, c.devices.length);
});
test('the service file keeps the hub to its own folder', () => { const s = readFileSync('hub/houseandhome.service', 'utf8'); for (const w of ['User=house', 'ProtectSystem=strict', 'NoNewPrivileges=yes', 'StateDirectoryMode=0700', 'Restart=always']) assert.ok(s.includes(w), w); assert.doesNotMatch(s, /User=root/); });
