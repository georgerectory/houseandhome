#!/usr/bin/env node
// The hub: the box in the cupboard. One process, nothing to install but
// Node. It runs the house, keeps its readings, and serves the app to
// everything in the building, with or without the internet.
//
//   node hub/index.js                     run
//   node hub/index.js person alex         let somebody in (asks for a passphrase and a PIN)
//   node hub/index.js phone alex          a secret for their phone to say "home" with
//   node hub/index.js out alex            sign them out everywhere
//   node hub/index.js restore hub-2027-01-14.db   go back to a nightly copy
//
// Its own folder, HUB_HOME (or ~/.houseandhome), holds house.json, the
// database and its backups. None of that is ever in this repository.
import { readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { composeBuilding } from '../app/engine/building.js';
import { KEPT } from '../app/kernel/house.js';
import { checkRule } from '../app/kernel/rules.js';
import { MIN, dateKey, addDays } from '../app/kernel/time.js';
import { connect } from 'node:net';
import { openKeep, restoreKeep } from './keep.js';
import { createDoor } from './door.js';
import { connectMqtt } from './mqtt.js';
import { exampleHouse, realHouse, checkConfig } from './live.js';
import { createDesk } from './serve.js';
import { createCloud } from './cloud.js';
import { dayLine } from '../app/domain/energy.js';
import { watch } from './ping.js';

const root = fileURLToPath(new URL('..', import.meta.url)); const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const say = (...a) => console.log(new Date().toISOString().slice(0, 19), ...a);
export const VERSION = json(join(root, 'package.json')).version;

/** house.json, with the drawing composed; or the example, when there is
 *  no house yet. */
export function readConfig(folder) {
  const f = join(folder, 'house.json'); const c = existsSync(f) ? json(f) : { example: true };
  if (c.example) { const k = join(root, 'data/buildings/larch-house'); return { port: 8080, people: [], ...c, building: composeBuilding(json(join(k, 'building.json')), json(join(k, 'stages/post-extension.json')), json(join(k, 'variants/post-extension--lived-in.json'))) }; }
  if (c.drawing) c.building = composeBuilding(c.drawing.property, c.drawing.stage, c.drawing.variant); return { port: 8080, people: [], ...c };
}

export async function startHub({ folder, config = readConfig(folder), now = () => Date.now(), page = 'index.html', every = 1000 }) {
  if (!config.example) { const wrong = checkConfig(config); if (wrong.length) throw new Error(`house.json will not do:\n- ${wrong.join('\n- ')}`); }
  const keep = openKeep(folder); const door = createDoor(keep, now); const live = config.example ? exampleHouse(config.building, { now }) : realHouse(config, { now, keep, onError: (e) => say('house:', e.message) }); const { house } = live;
  if (!live.example) { const series = new Map(); for (const r of keep.readings(now() - 15 * 864e5)) { if (!series.has(r.key)) series.set(r.key, true); house.history.add(r.key, r.at, r.value); } for (const d of keep.days()) house.history.setDaily(d.key, d.day, d.value);
    // Without last week's events a restart would read as a quiet week.
    house.events.push(...keep.notes(now() - 8 * 864e5, 4 * KEPT).filter((e) => e.type === e.kind).slice(0, KEPT).map(({ kind, ...e }, i) => ({ ...e, id: -1 - i })).reverse()); }

  let offered = keep.get('offers', []);
  // One offered again under the same key is a new wording of the old one.
  const put = (list, x) => { const i = list.findIndex((y) => y.id === x.id); if (i < 0) list.push(x); else list[i] = x; };
  const takeOffer = (o, accept, who) => {
    if (accept) { const body = { ...o.body, id: o.key, name: o.name }; if (o.kind === 'rule') { const bad = checkRule(body, house); if (bad.length) return { ok: false, reason: bad[0] }; put(house.rules, { ...body, enabled: true }); keep.set('rules', { ...keep.get('rules', {}), [body.id]: true }); } else put(house.scenes, body); if (!live.example) keep.set('accepted', [...keep.get('accepted', []).filter((a) => a.kind !== o.kind || a.body.id !== body.id), { kind: o.kind, body }]); }
    keep.set('dealt', [...keep.get('dealt', []), o.id].slice(-500)); offered = offered.filter((x) => x.id !== o.id); keep.set('offers', offered); keep.note(now(), 'offer', { name: o.name, accepted: accept, who }); return { ok: true };
  };
  const tls = config.tls ? { key: readFileSync(config.tls.key), cert: readFileSync(config.tls.cert) } : null;
  const desk = createDesk({ root, live, door, keep, version: VERSION, names: config.names ?? [], tls, page, now, offers: () => offered, onRules: takeOffer });

  // What happened, for two years: every command, refusals included, and
  // everything that changed. Readings go to the charts instead.
  const dirty = new Map();
  house.subscribe((m) => { if (m.topic === 'state') dirty.set(m.id, m.state); else if (m.topic === 'event') keep.note(m.event.at, m.event.type, m.event); else if (m.topic === 'command' && ['refused', 'failed', 'applied'].includes(m.command.stage)) keep.note(m.command.at, 'command', m.command); });

  let mqtt = null; let unwatch = () => {};
  if (config.mqtt && live.topics.length) { mqtt = connectMqtt({ ...config.mqtt, onMessage: live.hear, onState: (up, why) => { say(up ? 'devices: connected' : `devices: ${why ?? 'connection lost'}`); if (!up) house.emit({ type: 'notice', level: 'warn', text: 'The hub lost touch with its devices' }); } }); mqtt.subscribe(live.topics); live.speakWith(mqtt.publish); }
  if (!live.example) unwatch = watch((config.devices ?? []).filter((d) => d.ping).map((d) => ({ id: d.id, host: d.ping.host, port: d.ping.port })), live.heard);
  const cloud = config.cloud ? createCloud(config.cloud) : null;

  /** A line for every finished day not yet left, oldest first, so a week
   *  without the internet is not a week missing from the record. */
  const leave = async (t) => {
    if (live.example) return; const y = addDays(dateKey(t), -1); const last = keep.get('left'); let d = last && last < y ? [addDays(last, 1), addDays(y, -13)].sort().at(-1) : last ? null : y;
    for (; d && d <= y; d = addDays(d, 1)) { const { on_date, ...sums } = dayLine(house, house.rooms.map((r) => r.id).filter((r) => r !== 'outside'), d); if (Object.values(sums).some((v) => v !== null)) await cloud.leave(on_date, sums); keep.set('left', d); }
  };

  let minute = Math.floor(now() / MIN); let day = dateKey(now()); let asked = 0; let copied = null; let tried = -Infinity;
  /** Today's copy, made at midnight or as soon as the hub is next on.
   *  Tried again every hour until it works, and said out loud when it does not. */
  const copy = (t, d) => { if (copied === d || t - tried < 60 * MIN) return; const first = tried === -Infinity; tried = t; try { keep.backup(d); copied = d; tried = -Infinity; } catch (e) { say('backup:', e.message); if (first) house.emit({ type: 'notice', level: 'warn', text: 'Last night\'s copy of the records could not be made. The disk may be full.' }); } };
  const flush = (t) => { if (dirty.size) { keep.saveStates([...dirty]); dirty.clear(); } const from = (minute - 1) * MIN; const h = house.history; const rows = h.keys().flatMap((k) => { const v = h.range(k, from, from + MIN)[0]?.[1]; return v === null || v === undefined ? [] : [[k, from, v]]; }); const k = dateKey(t); if (!live.example) keep.saveReadings(rows, h.dailyKeys().flatMap((x) => { const v = h.daily(x).get(k); return v === undefined ? [] : [[x, k, v]]; })); desk.tell({ topic: 'minute', at: from, people: house.people(), weather: live.weather(), rows: rows.map(([a, , v]) => [a, v]), days: Object.fromEntries(h.dailyKeys().filter((x) => h.daily(x).has(k)).map((x) => [x, h.daily(x).get(k)])), day: k }); };
  const errands = async (t) => {
    if (!cloud || t - asked < 60 * MIN) return; asked = t; const dealt = new Set(keep.get('dealt', []));
    try { offered = (await cloud.offers()).filter((o) => !dealt.has(o.id)); keep.set('offers', offered); desk.tell({ topic: 'rules', rules: house.rules, scenes: house.scenes, offers: offered }); await leave(t); } catch (e) { say('cloud:', e.message); }
  };
  /** Once a minute's worth. What it gives back is done when any errand is. */
  const step = () => { const t = now(); let gone = null; try { live.tick(); const m = Math.floor(t / MIN); if (m !== minute) { minute = m; flush(t); gone = errands(t); } const d = dateKey(t); if (d !== day) { day = d; keep.tidy(t); } copy(t, d); } catch (e) { say('tick:', e.message); } return gone; };
  const timer = setInterval(step, every); await new Promise((ok, no) => { desk.server.once('error', no); desk.server.listen(config.port, config.host ?? '0.0.0.0', ok); });
  return { house, live, door, keep, desk, step, port: desk.server.address().port, async stop() { clearInterval(timer); unwatch(); mqtt?.close(); if (dirty.size) keep.saveStates([...dirty]); desk.close(); desk.server.closeAllConnections?.(); keep.close(); } };
}

async function ask(question, hide = true) { const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY }); if (hide && process.stdin.isTTY) { const write = rl._writeToOutput.bind(rl); rl._writeToOutput = (s) => { if (s.includes(question)) write(s); }; } const a = await new Promise((ok) => { rl.question(question, ok); }); rl.close(); if (hide) process.stdout.write('\n'); return a; }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = process.env.HUB_HOME ?? join(homedir(), '.houseandhome'); const [what, name] = process.argv.slice(2);
  if (!what) {
    const hub = await startHub({ folder }).catch((e) => { console.error(e.message); process.exit(1); }); say(`${hub.live.example ? 'The example house' : 'The house'} is running on port ${hub.port}. Folder: ${folder}`); if (!hub.door.sessions().length && !hub.keep.db.prepare('select 1 from secrets').get()) say('Nobody can sign in yet: node hub/index.js person <name>');
    for (const s of ['SIGINT', 'SIGTERM']) process.once(s, async () => { say('stopping'); await hub.stop(); process.exit(0); });
  } else if (what === 'restore') {
    const { port } = readConfig(folder); const busy = await new Promise((ok) => { const s = connect(port, '127.0.0.1'); s.once('connect', () => { s.destroy(); ok(true); }); s.once('error', () => ok(false)); });
    if (busy) { console.error('The hub is still running. Stop it first: sudo systemctl stop houseandhome'); process.exit(1); }
    try { console.log(`Restored. What was there before is in ${restoreKeep(folder, name, new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-'))}\nStart it again: sudo systemctl start houseandhome`); } catch (e) { console.error(e.message); process.exit(1); }
  } else {
    const keep = openKeep(folder); const door = createDoor(keep); if (!/^[a-z][a-z0-9-]{1,30}$/.test(name ?? '')) { console.error('Give a name in small letters, for example: person alex'); process.exit(1); }
    if (what === 'person') { door.setPassphrase(name, await ask(`Passphrase for ${name} (10 characters or more): `)); const pin = await ask('PIN for unlocking from a wall panel (6 digits or more, or leave empty): '); if (pin) door.setPin(name, pin); console.log(`${name} can sign in, and has been signed out everywhere else.`); } else if (what === 'phone') console.log(`For ${name}'s phone only. It is shown once:\n${door.hereToken(name)}`); else if (what === 'out') console.log(`Signed out of ${door.signOutAll(name)} places.`); else { console.error('person, phone, out or restore.'); process.exit(1); }
    keep.close();
  }
}
