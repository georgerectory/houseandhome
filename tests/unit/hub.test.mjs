// The hub, end to end: a broker, devices that answer, a browser that
// signs in, and somebody who should not get in.
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import http from 'node:http';
import { cpSync, mkdirSync, mkdtempSync, rmSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startHub } from '../../hub/index.js';
import { unpack, packet, topicMatches } from '../../hub/mqtt.js';
import { PROFILES } from '../../hub/profiles.js';
import { createDoor } from '../../hub/door.js';
import { openKeep, restoreKeep } from '../../hub/keep.js';
import { ourName } from '../../hub/serve.js';
import { createCloud } from '../../hub/cloud.js';
import { checkConfig, realHouse } from '../../hub/live.js';
import { createHistory } from '../../app/kernel/history.js';
import { dateKey } from '../../app/kernel/time.js';

const until = async (fn, what, ms = 20_000) => { const t0 = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t0 > ms) assert.fail(`never happened: ${what}`); await new Promise((f) => { setTimeout(f, 15); }); } };
const folder = () => mkdtempSync(join(tmpdir(), 'hub-'));
const str = (s) => { const b = Buffer.from(s); const l = Buffer.alloc(2); l.writeUInt16BE(b.length); return Buffer.concat([l, b]); };

/** A broker small enough to read: one client, no quality of service. */
async function broker(answer = () => {}) {
  const socks = new Set(); const heard = []; const subs = []; const say = (topic, body) => { for (const s of socks) s.write(packet(0x30, str(topic), Buffer.from(typeof body === 'string' ? body : JSON.stringify(body)))); };
  const server = net.createServer((s) => { socks.add(s); let rest = Buffer.alloc(0); s.on('close', () => socks.delete(s)); s.on('error', () => {}); s.on('data', (d) => { const got = unpack(Buffer.concat([rest, d])); rest = Buffer.from(got.rest); for (const { head, body } of got.out) { const k = head >> 4; if (k === 1) s.write(Buffer.from([0x20, 2, 0, 0])); if (k === 8) { let i = 2; while (i < body.length) { const l = body.readUInt16BE(i); subs.push(body.toString('utf8', i + 2, i + 2 + l)); i += 3 + l; } s.write(packet(0x90, body.subarray(0, 2), Buffer.from([0]))); } if (k === 3) { const l = body.readUInt16BE(0); const topic = body.toString('utf8', 2, 2 + l); const text = body.toString('utf8', 2 + l); heard.push([topic, text]); answer(topic, text, say); } } }); });
  await new Promise((f) => { server.listen(0, '127.0.0.1', f); }); return { port: server.address().port, say, heard, subs, drop: () => { for (const s of socks) s.destroy(); }, close: () => { for (const s of socks) s.destroy(); server.close(); } };
}

const HOUSE = (port) => ({
  port: 0, host: '127.0.0.1', tariff: { electricity: { unit: 0.25, standing: 0.5 } }, mqtt: { host: '127.0.0.1', port }, place: { lat: 51, lon: -1 }, people: [{ id: 'alex', name: 'Alex' }, { id: 'sam', name: 'Sam' }], building: { rooms: [{ id: 'hall', name: 'Hall', level: 'g', rect: [0, 0, 2, 4] }], levels: [], walls: [] },
  devices: [
    { id: 'hall-lamp', kind: 'lamp', name: 'Hall lamp', room: 'hall', status: 'in_use', source: 'mqtt', mqtt: { as: 'zigbee', topic: 'z/hall-lamp' } },
    { id: 'hall-sensor', kind: 'motion', name: 'Hall sensor', room: 'hall', status: 'in_use', source: 'mqtt', mqtt: { as: 'zigbee', topic: 'z/hall-sensor' } },
    { id: 'front-door', kind: 'lock', name: 'Front door', room: 'hall', status: 'in_use', source: 'mqtt', mqtt: { as: 'zigbee', topic: 'z/front-door' } },
    { id: 'meter', kind: 'elec_meter', name: 'Electricity', room: 'hall', status: 'in_use', source: 'mqtt', mqtt: { as: 'meter', topic: 'glow/x/SENSOR/electricitymeter' } },
    { id: 'silent', kind: 'lamp', name: 'Silent lamp', room: 'hall', status: 'in_use', source: 'mqtt', mqtt: { as: 'shelly', topic: 'silent' } },
  ],
  rules: [{ id: 'hall-on', name: 'Hall light', enabled: true, when: [{ type: 'state', target: { id: 'hall-sensor' }, key: 'motion', op: 'is', value: true }], then: [{ type: 'set', target: { id: 'hall-lamp' }, set: { on: true } }] }], scenes: [],
});
const answers = (topic, text, say) => { const m = /^z\/(.+)\/set$/.exec(topic); if (!m) return; const j = JSON.parse(text); say(`z/${m[1]}`, 'state' in j && ['LOCK', 'UNLOCK'].includes(j.state) ? { lock_state: j.state === 'LOCK' ? 'locked' : 'unlocked' } : j); };
function client(port) {
  let cookie = ''; const origin = `http://127.0.0.1:${port}`;
  const call = async (path, body, extra = {}) => { const go = () => fetch(origin + path, { method: body ? 'POST' : 'GET', headers: { ...(cookie ? { cookie } : {}), ...(body ? { 'content-type': 'application/json', origin } : {}), ...extra }, body: body ? JSON.stringify(body) : undefined }); // a kept connection may belong to the hub that just stopped
    const r = await go().catch(go); const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0]; return { code: r.status, body: await r.json().catch(() => null), set }; };
  return { call, get cookie() { return cookie; } };
}

test('a hub: devices answer, rules run, and only the right people get in', async (t) => {
  const b = await broker(answers); const dir = folder(); let hub = await startHub({ folder: dir, config: HOUSE(b.port), every: 20 });
  t.after(async () => { await hub.stop(); b.close(); rmSync(dir, { recursive: true, force: true }); });
  hub.door.setPassphrase('alex', 'a long enough phrase'); hub.door.setPin('alex', '246810'); const alex = client(hub.port);

  await t.test('nothing without signing in', async () => {
    for (const p of ['/api/house', '/api/history', '/api/log', '/api/stream', '/api/sessions']) assert.equal((await alex.call(p)).code, 401, p);
    assert.equal((await alex.call('/api/command', { id: 'hall-lamp', settings: { on: true } })).code, 401); assert.deepEqual((await alex.call('/api/hello')).body.you, null);
    assert.equal((await alex.call('/api/sign-in', { name: 'alex', passphrase: 'wrong' })).code, 401);
    const r = await alex.call('/api/sign-in', { name: 'Alex', passphrase: 'a long enough phrase', label: 'Phone' }); assert.equal(r.code, 200); assert.match(r.set, /HttpOnly; SameSite=Strict/);
  });
  await t.test('files: the app and the drawings, and nothing else in the folder', async () => {
    assert.equal((await fetch(`http://127.0.0.1:${hub.port}/`)).status, 200); assert.equal((await fetch(`http://127.0.0.1:${hub.port}/app/ui/tokens.css`)).status, 200);
    for (const p of ['/package.json', '/hub/index.js', '/.git/config', '/docs/STATE.md', '/app/../package.json', '/app/%2e%2e/package.json', '/app/..%2fpackage.json', '/supabase/schema/99_access.sql', '/CLAUDE.md']) assert.equal((await fetch(`http://127.0.0.1:${hub.port}${p}`)).status, 404, p);
  });
  await t.test('a lamp is on when the lamp says so', async () => {
    await until(() => b.subs.includes('z/hall-lamp'), 'subscribed'); b.say('z/hall-lamp', { state: 'OFF', brightness: 100 }); await until(() => hub.house.state('hall-lamp').heard, 'first word');
    const r = await alex.call('/api/command', { id: 'hall-lamp', settings: { on: true, level: 33, kelvin: 2700 } }); assert.equal(r.code, 200); assert.equal(r.body.stage, 'accepted');
    const s = await until(() => hub.house.state('hall-lamp').on && hub.house.state('hall-lamp'), 'lamp on'); assert.equal(s.level, 33); assert.equal(s.kelvin, 2700, 'rounding on the way is still what was asked');
    assert.equal(hub.house.commands.find((c) => c.id === r.body.id).stage, 'applied'); assert.equal(hub.house.commands.at(-1).who, 'Alex');
  });
  await t.test('a rule runs on what a sensor says', async () => { await alex.call('/api/command', { id: 'hall-lamp', settings: { on: false } }); await until(() => !hub.house.state('hall-lamp').on, 'lamp off'); b.say('z/hall-sensor', { occupancy: false, temperature: 18.4, humidity: 51 }); await until(() => hub.house.state('hall-sensor').heard, 'sensor'); await new Promise((f) => { setTimeout(f, 60); }); b.say('z/hall-sensor', { occupancy: true }); await until(() => hub.house.state('hall-lamp').on, 'the rule'); assert.equal(hub.house.commands.at(-1).by, 'rule'); });
  await t.test('unlocking takes a hold, and on a panel a PIN', async () => {
    b.say('z/front-door', { lock_state: 'locked' }); await until(() => hub.house.state('front-door').heard, 'lock');
    assert.match((await alex.call('/api/command', { id: 'front-door', settings: { locked: false } })).body.reason, /Hold/);
    const panel = client(hub.port); await panel.call('/api/sign-in', { name: 'alex', passphrase: 'a long enough phrase', panel: true, label: 'Hall iPad' });
    assert.equal((await panel.call('/api/command', { id: 'front-door', settings: { locked: false }, confirmed: true })).body.pin, true);
    assert.equal((await panel.call('/api/command', { id: 'front-door', settings: { locked: false }, confirmed: true, person: 'alex', pin: '000000' })).code, 409); assert.equal(hub.house.state('front-door').locked, true);
    assert.equal((await panel.call('/api/command', { id: 'front-door', settings: { locked: false }, confirmed: true, person: 'alex', pin: '246810' })).code, 200); await until(() => !hub.house.state('front-door').locked, 'unlocked');
    assert.equal((await panel.call('/api/command', { id: 'front-door', settings: { locked: true }, confirmed: true })).code, 200, 'locking needs no PIN'); await until(() => hub.house.state('front-door').locked, 'locked');
    assert.deepEqual((await panel.call('/api/log')).body, [], 'a panel has no log'); assert.equal((await panel.call('/api/rule', { id: 'hall-on', enabled: false })).code, 409);
  });
  await t.test('another site, another name and another kind of body are turned away', async () => {
    assert.equal((await alex.call('/api/command', { id: 'hall-lamp', settings: { on: false } }, { origin: 'https://elsewhere.example' })).code, 403); assert.equal((await alex.call('/api/command', { id: 'hall-lamp', settings: { on: false } }, { origin: 'null' })).code, 403);
    assert.equal((await alex.call('/api/command', { id: 'hall-lamp' }, { 'content-type': 'text/plain' })).code, 415); assert.equal(ourName('evil.example'), false); assert.equal(ourName('house.local:8080'), true); assert.equal(ourName('192.168.1.9'), true); assert.equal(ourName('home.example', ['home.example']), true);
    assert.equal((await alex.call('/api/command', { id: 'hall-lamp', settings: { on: 'x'.repeat(20_000) } }).catch(() => ({ code: 413 }))).code, 413);
  });
  await t.test('the page is told as it happens', async () => {
    const c = new AbortController(); const r = await fetch(`http://127.0.0.1:${hub.port}/api/stream`, { headers: { cookie: alex.cookie }, signal: c.signal }); const reader = r.body.getReader(); let text = ''; (async () => { try { for (;;) { const { value, done } = await reader.read(); if (done) break; text += Buffer.from(value).toString(); } } catch { /* closed below */ } })();
    b.say('glow/x/SENSOR/electricitymeter', { electricitymeter: { power: { value: 0.427 }, energy: { import: { day: 6.2, cumulative: 9001 } } } }); await until(() => /"id":"meter".*"watts":427/.test(text), 'a reading on the stream'); c.abort();
  });
  await t.test('a phone can say it is home, and nothing else', async () => {
    const token = hub.door.hereToken('sam'); assert.equal((await alex.call('/api/here', { person: 'sam', token: 'x', home: false })).code, 403); assert.equal((await alex.call('/api/here', { person: 'alex', token, home: false })).code, 403);
    assert.equal((await client(hub.port).call('/api/here', { person: 'sam', token, home: false, miles: 6 })).code, 200); await alex.call('/api/here', { person: 'sam', token, miles: 2 }); const sam = hub.house.people().find((p) => p.id === 'sam'); assert.deepEqual([sam.home, sam.approaching, sam.miles], [false, true, 2]);
  });
  await t.test('it all survives a restart', async () => {
    await alex.call('/api/rule', { id: 'hall-on', enabled: false }); await hub.stop(); hub = await startHub({ folder: dir, config: { ...HOUSE(b.port), port: hub.port }, every: 20 });
    assert.equal((await alex.call('/api/hello')).body.you.person, 'alex', 'still signed in'); assert.equal(hub.house.rules[0].enabled, false); assert.equal(hub.house.state('meter').watts, 427); assert.equal(hub.house.people().find((p) => p.id === 'sam').home, false); assert.ok((await alex.call('/api/log')).body.some((l) => l.device === 'front-door' && l.who === 'Alex' && l.stage === 'applied'));
    assert.ok(hub.house.events.some((e) => e.type === 'change' && e.device === 'front-door' && e.who === 'Alex'), 'a restart is not a quiet week'); assert.equal(new Set(hub.house.events.map((e) => e.id)).size, hub.house.events.length);
    b.drop(); await until(() => b.subs.filter((s) => s === 'z/hall-lamp').length >= 3, 'back in touch after the broker dropped it');
    assert.equal(statSync(join(dir, 'hub.db')).mode & 0o077, 0, 'nobody else on the box can read it'); hub.keep.backup('2027-01-14'); assert.ok(readdirSync(join(dir, 'backups')).includes('hub-2027-01-14.db')); await until(() => readdirSync(join(dir, 'backups')).length === 2, 'and it made its own for today');
  });
});

test('five wrong guesses and the name waits, longer each time', () => {
  const dir = folder(); const keep = openKeep(dir); let t = 1e12; const door = createDoor(keep, () => t); door.setPassphrase('alex', 'a long enough phrase');
  for (let i = 0; i < 4; i++) assert.equal(door.signIn('alex', 'no').wait, undefined); assert.equal(door.signIn('alex', 'no').wait, 1); assert.equal(door.signIn('alex', 'a long enough phrase').ok, false, 'even the right one waits'); t += 61_000; assert.equal(door.signIn('alex', 'no').wait, 2); t += 121_000; assert.equal(door.signIn('alex', 'a long enough phrase').ok, true);
  assert.equal(door.signIn('nobody', 'x').ok, false); door.setPin('alex', '123456'); assert.equal(door.signIn('alex#pin', '123456').ok, false, 'a PIN never signs anybody in'); assert.throws(() => door.setPin('alex', '1234')); assert.throws(() => door.setPassphrase('alex', 'short'));
  const s = door.signIn('alex', 'a long enough phrase'); assert.ok(!JSON.stringify(keep.db.prepare('select * from sessions').all()).includes(s.token)); t += 181 * 864e5; assert.equal(door.who(s.token), null); keep.close(); rmSync(dir, { recursive: true, force: true });
});

test('a house.json that would mislead is refused, with reasons', () => {
  const good = HOUSE(1); assert.deepEqual(checkConfig(good), []); const bad = checkConfig({ ...good, tariff: null, place: null, devices: [...good.devices, { id: 'meter', kind: 'toaster', room: 'attic', status: 'in_use' }, { id: 'x', kind: 'lamp', source: 'simulated', status: 'planned' }] });
  for (const w of ['tariff', 'sunrise', 'twice', 'toaster', 'attic', 'no way to reach', 'pretend']) assert.ok(bad.some((b) => b.includes(w)), w);
});

test('makes speak our words', () => {
  const z = PROFILES.zigbee; const c = { topic: 'z/a' };
  assert.deepEqual(z.read(c, 'z/a', '{"contact":false,"battery":88}'), { battery: 88, open: true }); assert.deepEqual(z.read(c, 'z/a', '{"water_leak":true}'), { alert: true }); assert.deepEqual(z.read(c, 'z/a/availability', '{"state":"offline"}'), { online: false }); assert.equal(z.read(c, 'z/a', 'not json'), null); assert.deepEqual(z.write(c, { target: 19.5 }), [['z/a/set', { occupied_heating_setpoint: 19.5 }]]);
  const s = PROFILES.shelly; assert.deepEqual(s.read({ topic: 's' }, 's/status/switch:0', '{"output":true,"apower":41.2,"aenergy":{"total":1500}}'), { on: true, watts: 41.2, kwhTotal: 1.5 }); assert.deepEqual(s.write({ topic: 's', part: 'cover:0' }, { position: 40 })[0][1].params, { id: 0, pos: 40 }); assert.equal(s.write({ topic: 's' }, { level: 4 }), null);
  assert.deepEqual(PROFILES.plain.read({ map: { temp: 'a.b', humidity: 'nope.c' } }, 't', '{"a":{"b":7}}'), { temp: 7 }); assert.ok(topicMatches('a/+/c', 'a/b/c') && topicMatches('a/#', 'a/b/c') && !topicMatches('a/+', 'a/b/c'));
});

test('MQTT in pieces: a message cut anywhere still arrives whole', () => { const p = packet(0x30, str('a/b'), Buffer.from('x'.repeat(300))); for (const cut of [1, 2, 3, 150, p.length - 1]) { const a = unpack(p.subarray(0, cut)); assert.equal(a.out.length, 0); assert.equal(unpack(Buffer.concat([a.rest, p.subarray(cut)])).out.length, 1); } assert.throws(() => unpack(Buffer.from([0x30, 255, 255, 255, 255, 1]))); });

test('history crosses the wire and comes out the same', () => { const a = createHistory(); const t0 = Date.UTC(2027, 0, 14, 12); for (let i = 0; i < 300; i++) if (i % 50) a.add('watts', t0 + i * 60_000, 100 + i); a.addDaily('kwh', t0, 7.5); const b = createHistory(); b.load(JSON.parse(JSON.stringify(a.dump()))); assert.deepEqual(b.range('watts', t0, t0 + 300 * 60_000), a.range('watts', t0, t0 + 300 * 60_000)); assert.deepEqual([...b.daily('kwh')], [...a.daily('kwh')]); });

test('the errand outside: signs in, reads offers, leaves one line a day', async () => {
  const seen = []; const reply = (body, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status }); const get = async (url, o) => { seen.push([o.method, new URL(url).pathname, o.headers.authorization, o.body]); if (url.includes('/auth/')) return reply({ access_token: 'tok', expires_in: 3600 }); if (o.method === 'GET') return reply([{ id: '1', key: 'a', kind: 'rule', name: 'A', body: {} }]); return o.method === 'PATCH' ? reply([]) : reply(null, 201); };
  const c = createCloud({ url: 'https://db.example', key: 'pub', email: 'hub@x', password: 'p', household: 'h', property: 'p' }, { get }); assert.equal((await c.offers()).length, 1); await c.leave('2027-01-13', { electricity_kwh: 7.5, gas_kwh: undefined }); assert.deepEqual(seen.map((s) => s[0]), ['POST', 'GET', 'PATCH', 'POST']); assert.equal(seen[1][2], 'Bearer tok'); assert.deepEqual(JSON.parse(seen[3][3]), { household_id: 'h', property_id: 'p', on_date: '2027-01-13', electricity_kwh: 7.5 });
});

test('an offered rule: a person accepts or declines it, and what was answered never comes back', async (t) => {
  const lamp = (on) => [{ type: 'set', target: { id: 'hall-lamp' }, set: { on } }]; const at7 = [{ type: 'time', at: '07:00' }]; const offer = (id, key, then) => ({ id, key, kind: 'rule', name: key, why: 'asked for', body: { when: at7, then } });
  // The database goes on offering all of them, whatever was answered.
  let list = [offer('o1', 'lamp-seven', lamp(true)), offer('o2', 'lamp-off', lamp(false)), offer('o3', 'door-seven', [{ type: 'set', target: { id: 'front-door' }, set: { locked: false } }])]; let asks = 0;
  const cloud = http.createServer((q, r) => { r.setHeader('content-type', 'application/json'); if (q.url.startsWith('/auth/')) { r.end('{"access_token":"x","expires_in":3600}'); return; } const mine = q.url.startsWith('/rest/v1/home_rules'); r.end(JSON.stringify(mine ? list : [])); if (mine) asks += 1; }); await new Promise((f) => { cloud.listen(0, '127.0.0.1', f); });
  const dir = folder(); let clock = Date.now(); const start = () => startHub({ folder: dir, now: () => clock, every: 1e6, config: { ...HOUSE(1), mqtt: undefined, cloud: { url: `http://127.0.0.1:${cloud.address().port}`, household: 'h', property: 'p' } } }); let hub = await start();
  t.after(async () => { await hub.stop(); cloud.close(); rmSync(dir, { recursive: true, force: true }); }); hub.door.setPassphrase('alex', 'a long enough phrase');
  const anHour = async () => { const n = asks; clock += 61 * 60_000; await hub.step(); assert.ok(asks > n, 'the hub asked'); };
  const sign = async (panel) => { const c = client(hub.port); await c.call('/api/sign-in', { name: 'alex', passphrase: 'a long enough phrase', panel, label: 'x' }); return c; }; let alex = await sign(false); const panel = await sign(true); const offered = async (c) => (await c.call('/api/house')).body.offers.map((o) => o.id); const rule = (id) => hub.house.rules.filter((r) => r.id === id);

  await anHour(); assert.deepEqual(await offered(alex), ['o1', 'o2', 'o3']); assert.deepEqual(await offered(panel), [], 'a wall panel is offered nothing'); assert.equal((await panel.call('/api/offer', { id: 'o1', accept: true })).code, 409); assert.equal(rule('lamp-seven').length, 0);
  assert.equal((await alex.call('/api/offer', { id: 'o1', accept: true })).code, 200); assert.equal(rule('lamp-seven')[0].enabled, true); assert.equal((await alex.call('/api/offer', { id: 'o2', accept: false })).code, 200); assert.equal(rule('lamp-off').length, 0);
  const no = await alex.call('/api/offer', { id: 'o3', accept: true }); assert.equal(no.code, 409); assert.match(no.body.reason, /a person has to do that/); assert.equal(rule('door-seven').length, 0, 'accepting does not make an unlock safe'); await alex.call('/api/offer', { id: 'o3', accept: false });
  await anHour(); assert.deepEqual(await offered(alex), []); assert.match((await alex.call('/api/offer', { id: 'o2', accept: true })).body.reason, /no longer/);
  await hub.stop(); hub = await start(); alex = await sign(false); await anHour(); assert.deepEqual(await offered(alex), [], 'nor after a restart'); assert.equal(rule('lamp-seven').length, 1, 'what was accepted is still there'); assert.equal(rule('lamp-off').length, 0);
  list = [offer('o4', 'lamp-seven', lamp(false))]; await anHour(); await alex.call('/api/offer', { id: 'o4', accept: true }); assert.equal(rule('lamp-seven').length, 1, 'a new wording takes the place of the old'); assert.equal(rule('lamp-seven')[0].then[0].set.on, false); await hub.stop(); hub = await start(); assert.deepEqual(rule('lamp-seven').map((r) => r.then[0].set.on), [false]);
});

test('every finished day is left in the record once, and days without the internet are caught up', async (t) => {
  const left = []; let down = false;
  const cloud = http.createServer((q, r) => { r.setHeader('content-type', 'application/json'); if (q.url.startsWith('/auth/')) { r.end('{"access_token":"x","expires_in":3600}'); return; } if (!q.url.startsWith('/rest/v1/home_days')) { r.end('[]'); return; } if (down) { r.statusCode = 503; r.end('{}'); return; } let body = ''; q.on('data', (c) => { body += c; }); q.on('end', () => { if (q.method === 'POST') left.push(JSON.parse(body)); r.end('[]'); }); }); await new Promise((f) => { cloud.listen(0, '127.0.0.1', f); });
  const dir = folder(); let clock = Date.parse('2027-01-12T12:00'); const DAYS = 864e5; const hub = await startHub({ folder: dir, now: () => clock, every: 1e6, config: { ...HOUSE(1), mqtt: undefined, cloud: { url: `http://127.0.0.1:${cloud.address().port}`, household: 'h', property: 'p' } } });
  t.after(async () => { await hub.stop(); cloud.close(); rmSync(dir, { recursive: true, force: true }); });
  const day = (kwh) => { const k = dateKey(clock); hub.house.history.setDaily('kwh', k, kwh); hub.house.history.setDaily('gas', k, 31.25); };
  day(7.123456); clock += DAYS; day(8); await hub.step(); assert.equal(left.length, 1); assert.deepEqual([left[0].on_date, left[0].electricity_kwh, left[0].gas_kwh, 'water_l' in left[0]], ['2027-01-12', 7.123, 31.25, false], 'what was not measured is not sent');
  clock += 2 * 3600e3; await hub.step(); assert.equal(left.length, 1, 'once');
  down = true; for (const v of [9, 10, 11]) { clock += DAYS; day(v); await hub.step(); } assert.equal(left.length, 1); down = false; clock += 2 * 3600e3; await hub.step(); assert.deepEqual(left.map((x) => x.on_date), ['2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15']); assert.deepEqual(left.map((x) => x.electricity_kwh), [7.123, 8, 9, 10]);
});

test('a house that has said nothing puts nothing on the charts, and half a reading only its half', () => {
  let t = Date.UTC(2027, 0, 14, 12); const kinds = { r: 'router', e: 'elec_meter', g: 'gas_meter', w: 'water_meter', s: 'motion', l: 'lamp' }; const rooms = [{ id: 'hall', name: 'Hall', level: 'g', rect: [0, 0, 2, 4] }];
  const live = realHouse({ building: { rooms, levels: [], walls: [] }, place: { lat: 51, lon: -1 }, people: [{ id: 'alex', name: 'Alex' }], devices: Object.entries(kinds).map(([id, kind]) => ({ id, kind, name: id, room: 'hall', status: 'in_use', source: 'mqtt' })) }, { now: () => t }); const h = live.house.history; const go = () => { t += 10_000; live.tick(); };
  go(); go(); assert.deepEqual([h.keys(), h.dailyKeys()], [[], []]); for (const id of Object.keys(kinds)) live.heard(id, {}); go(); assert.deepEqual([h.keys(), h.dailyKeys()], [[], []], 'answering is not measuring');
  assert.equal(live.house.people()[0].home, null, 'nobody is in until a phone says so');
  live.heard('r', { online: true, latency: 9 }); live.heard('s', { temp: 19 }); live.heard('e', { watts: 400 }); go(); assert.deepEqual(h.keys().sort(), ['temp:hall', 'watts'], 'a router that answers has not said the internet is up'); assert.deepEqual(h.dailyKeys().sort(), ['device:other', 'kwh']);
  live.heard('r', { up: false }); go(); assert.equal(h.range('capDown', t - 60_000, t + 60_000).findLast((p) => p[1] !== null)[1], 0, 'but one that says it is down is believed'); live.arrive('alex', { home: false, miles: 4 }); assert.equal(live.house.events.filter((e) => e.type === 'presence').length, 0, 'where a phone was all along is not a journey'); live.arrive('alex', { home: true }); assert.equal(live.house.events.at(-1).text, 'Alex home');
});

// --- Found by the review of 26 December 2026, each reproduced first ---

test('an alarm that reports smoke, gas and carbon monoxide sounds for any of them', () => {
  const read = (said) => PROFILES.zigbee.read({ topic: 'z/a' }, 'z/a', JSON.stringify(said)).alert; assert.equal(read({ smoke: false, carbon_monoxide: true }), true); assert.equal(read({ smoke: false, gas: true }), true); assert.equal(read({ water_leak: false, smoke: false }), false); assert.equal(read({ battery: 80 }), undefined);
});
test('a copy goes back whole, even after a power cut, and what was there is put aside', () => {
  const dir = folder(); const keep = openKeep(dir); keep.set('who', 'before'); keep.backup('2027-01-13'); keep.set('who', 'after');
  // The plug is pulled: the companion files are left beside it.
  const cut = folder(); for (const f of readdirSync(dir)) cpSync(join(dir, f), join(cut, f), { recursive: true }); keep.close(); assert.ok(readdirSync(cut).includes('hub.db-wal'));
  const aside = restoreKeep(cut, 'hub-2027-01-13.db', 'now'); const back = openKeep(cut); assert.equal(back.get('who'), 'before'); assert.equal(back.db.prepare('pragma integrity_check').get().integrity_check, 'ok'); back.close(); assert.ok(readdirSync(aside).includes('hub.db'));
  assert.throws(() => restoreKeep(cut, '../hub.db', 'x'), /no copy of that name/); writeFileSync(join(cut, 'backups', 'hub-2027-01-12.db'), 'half a copy'); assert.throws(() => restoreKeep(cut, 'hub-2027-01-12.db', 'x'), /damaged/); for (const d of [dir, cut]) rmSync(d, { recursive: true, force: true });
});
test('a copy that could not be made leaves nothing that looks like one', () => {
  const dir = folder(); const keep = openKeep(dir); mkdirSync(join(dir, 'backups')); writeFileSync(join(dir, 'backups', 'hub-2027-01-12.db'), ''); assert.equal(keep.saved(), null, 'an empty file is no copy'); const exec = keep.db.exec.bind(keep.db); keep.db.exec = (sql) => { if (/vacuum/.test(sql)) { writeFileSync(/'(.+)'/.exec(sql)[1], 'part'); throw new Error('database or disk is full'); } return exec(sql); };
  assert.throws(() => keep.backup('2027-01-13'), /full/); assert.deepEqual(readdirSync(join(dir, 'backups')), ['hub-2027-01-12.db']); keep.db.exec = exec; keep.backup('2027-01-13'); assert.ok(keep.saved() > 0); keep.close(); rmSync(dir, { recursive: true, force: true });
});
test('a new passphrase signs that person out everywhere, and nobody else', () => {
  const dir = folder(); const keep = openKeep(dir); const door = createDoor(keep, () => 1e12); door.setPassphrase('alex', 'a long enough phrase'); door.setPassphrase('sam', 'another long phrase'); const a = door.signIn('alex', 'a long enough phrase'); const s = door.signIn('sam', 'another long phrase'); door.setPassphrase('alex', 'a different long phrase'); assert.equal(door.who(a.token), null); assert.equal(door.who(s.token).person, 'sam'); keep.close(); rmSync(dir, { recursive: true, force: true });
});
test('a flood of made-up names is turned away without the work, and one minute later it is over', () => {
  const dir = folder(); const keep = openKeep(dir); let t = 1e12; const door = createDoor(keep, () => t); door.setPassphrase('alex', 'a long enough phrase'); for (let i = 0; i < 20; i++) assert.equal(door.signIn(`x${i}`, 'guess').wait, undefined); const began = performance.now(); for (let i = 0; i < 200; i++) assert.equal(door.signIn(`y${i}`, 'guess').quiet, true); assert.ok(performance.now() - began < 200, 'and costs next to nothing');
  t += 61_000; assert.equal(door.signIn('alex', 'a long enough phrase').ok, true); keep.close(); rmSync(dir, { recursive: true, force: true });
});
test('a rule accepted at home replaces the one written in house.json', () => {
  const dir = folder(); const keep = openKeep(dir); const c = HOUSE(1); const id = c.rules[0].id; keep.set('accepted', [{ kind: 'rule', body: { ...c.rules[0], name: 'The new wording' } }]); const live = realHouse(c, { now: () => 1e12, keep }); const same = live.house.rules.filter((r) => r.id === id); assert.equal(same.length, 1); assert.equal(same[0].name, 'The new wording'); keep.close(); rmSync(dir, { recursive: true, force: true });
});
test('a password with no name is refused before the hub starts', () => { assert.ok(checkConfig({ ...HOUSE(1), mqtt: { host: 'x', port: 1, user: 'hub', password: 'y' } }).some((w) => w.includes('no username'))); });
