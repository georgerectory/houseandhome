// What each thing is joined through, the map made of it, and the lines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { composeBuilding } from '../../app/engine/building.js';
import { WAYS, linkOf, pathOf, standing, stoppedBy } from '../../app/domain/links.js';
import { tree, needs, groups, wayOf, litBy, shortName, seenAs, behindAll } from '../../app/modules/network/sums.js';
import { headline, why, trouble, under } from '../../app/modules/network/words.js';
import { wires } from '../../app/modules/network/wires.js';
import { fitOut } from '../../app/sim/fitout.js';

const d = (id, kind, by, via, extra) => ({ id, kind, name: extra?.name ?? id, status: 'in_use', room: 'hall', ...(by ? { joined: { by, via } } : {}), ...extra });
const HOUSE = () => [d('router', 'router', 'cable'), d('nas', 'nas', 'cable', 'router'), d('ap', 'access_point', 'cable', 'router'), d('hub', 'hub', 'cable', 'router'), d('tv', 'tv', 'wifi', 'ap'), d('oven', 'oven', 'wifi', 'router'), d('lamp', 'lamp', 'zigbee', 'hub'), d('sensor', 'motion', 'zigbee', 'lamp', { battery: true }), d('lock', 'lock', 'thread', 'hub', { battery: true }), d('tap', 'tap', 'none')];
const up = { heard: 100, online: true }; const states = (over = {}) => (id) => (id in over ? over[id] && { ...up, ...over[id] } : { ...up, ...(id === 'router' ? { up: true } : {}) });
const net = (over, devices = HOUSE(), more = {}) => tree({ devices, state: states(over), ...more }); const ids = (w) => w.things.map((t) => t.id).sort();
const say = { past: (t) => `today ${t}`, when: String };

test('a thing says how it is joined, and Wi-Fi goes by the point last heard', () => {
  assert.deepEqual(linkOf(d('tv', 'tv', 'wifi', 'ap'), { via: 'router' }), { by: 'wifi', via: 'router' }); assert.deepEqual(linkOf(d('lamp', 'lamp', 'zigbee', 'hub'), { via: 'router' }), { by: 'zigbee', via: 'hub' });
  assert.equal(linkOf(d('x', 'lamp')), null); assert.equal(linkOf(d('x', 'lamp', 'string')), null, 'a way nobody has heard of is not a way'); assert.deepEqual(linkOf({ id: 'x', wifi: true }), { by: 'wifi', via: null });
});
test('the path runs from a thing to the internet, and says why when it does not', () => {
  const walk = (id, list = HOUSE()) => { const p = pathOf(id, (x) => list.find((y) => y.id === x)); return [p.steps.map((s) => s.id).join(' '), p.ends]; };
  assert.deepEqual(walk('sensor'), ['sensor lamp hub router', 'internet']); assert.deepEqual(walk('router'), ['router', 'internet']); assert.deepEqual(walk('tap'), ['tap', 'none']); assert.deepEqual(walk('nobody'), ['', 'missing']);
  assert.deepEqual(walk('x', [d('x', 'lamp')]), ['x', 'unrecorded']); assert.deepEqual(walk('x', [d('x', 'lamp', 'zigbee', 'gone')]), ['x', 'missing']);
  assert.deepEqual(walk('a', [d('a', 'lamp', 'zigbee', 'b'), d('b', 'lamp', 'zigbee', 'a')]), ['a b', 'loop']); assert.deepEqual(walk('a', [d('a', 'lamp', 'zigbee', 'a')]), ['a', 'loop']);
});
test('never heard is not known, and is not the same as off', () => { assert.deepEqual([null, {}, { online: false }, { heard: 5, online: false }, { heard: 5 }].map(standing), ['unknown', 'unknown', 'unknown', 'off', 'ok']); });
test('what stopped a thing is the furthest out, unless it was heard since', () => {
  const { steps } = pathOf('sensor', (x) => HOUSE().find((y) => y.id === x)); const why = (o) => stoppedBy(steps, states(o))?.id ?? null; const off = { heard: 200, online: false };
  assert.equal(why({}), null); assert.equal(why({ lamp: off }), 'lamp'); assert.equal(why({ lamp: off, hub: off }), 'hub'); assert.equal(why({ lamp: off, sensor: { heard: 300 } }), null, 'it has found another way round');
});

test('the tree hangs each thing from what it is joined through', () => {
  const n = net(); assert.deepEqual(n.posts.map((p) => p.id), ['router', 'hub']); assert.deepEqual(n.posts[0].ways.map((w) => w.id), ['cable', 'router', 'ap']); assert.deepEqual(n.posts[1].ways.map((w) => w.id), ['zigbee', 'thread']);
  assert.deepEqual(n.posts.flatMap((p) => p.ways).map(ids), [['nas'], ['oven'], ['tv'], ['lamp', 'sensor'], ['lock']]); assert.equal(n.n, 8, 'the router is what they are joined to, and the tap is joined to nothing'); assert.deepEqual(n.none.map((x) => x.id), ['tap']); assert.equal(n.up, true); assert.deepEqual(needs(n), []);
});
test('a point that is off is one trouble, with what is behind it counted', () => {
  const n = net({ ap: { heard: 200, online: false } }, [...HOUSE(), ...Array.from({ length: 22 }, (_, i) => d(`w${i}`, 'speaker', 'wifi', 'ap'))]); const l = needs(n); assert.equal(l.length, 1); assert.deepEqual([l[0].id, l[0].kind, l[0].n], ['ap', 'off', 23]);
  assert.equal(why(l[0], say), 'Not answering since 200, and 23 things behind it'); assert.equal(n.things.get('tv').is, 'behind'); assert.equal(n.things.get('oven').is, 'ok'); assert.equal(trouble(n.things.get('tv'), say), 'Behind ap');
});
test('a router that is off is one trouble, and the internet is then not known', () => {
  const off = { heard: 200, online: false }; const n = net({ router: { ...off, up: true }, ap: off }); assert.deepEqual(needs(n).map((x) => [x.id, x.n]), [['router', 8]]); assert.equal(n.up, null); assert.match(headline({ router: n.router, state: 'off', up: n.up, since: 200, n: n.n, look: 1, say })[0], /^Router not answering since 200/);
  assert.deepEqual(under(n.posts[0].ways[1]).bad, ['1 not answering']); assert.deepEqual(under(n.posts[1].ways[0]).bad, ['None answering']);
});
test('a weak signal or a low battery needs a look, and only when it was read', () => {
  const n = net({ tv: { rssi: -80 }, sensor: { battery: 9.6 }, lock: { battery: 40 }, lamp: { lqi: 12 } }, HOUSE(), { signal: () => -85 }); assert.deepEqual(needs(n).map((x) => [x.id, x.kind]), [['tv', 'weak'], ['lamp', 'weak'], ['sensor', 'low']]);
  assert.equal(n.things.get('oven').db, -85); assert.equal(n.things.get('oven').look, false, 'worked out from the drawing is not a fault that was seen'); assert.equal(why(needs(n)[2], say), 'Battery 10%');
});
test('what is not recorded, recorded in a circle or joined to something gone is shown, and apart', () => {
  const n = net({}, [...HOUSE(), d('new', 'lamp'), d('a', 'lamp', 'zigbee', 'b'), d('b', 'lamp', 'zigbee', 'a'), d('old', 'tv', 'wifi', 'gone')]); assert.equal(n.unrecorded, 1); assert.deepEqual(n.lost.map((w) => [w.id, ...ids(w)]).sort(), [['unrecorded', 'new'], ['wifi-lost', 'old'], ['zigbee-lost', 'a', 'b']]);
  assert.equal(n.n, 11, 'not recorded is counted by itself'); assert.equal(groups(wayOf(n, 'a'), ['hall'], String)[0].things.length, 2); assert.equal(trouble(n.things.get('a'), say), 'Recorded in a circle'); assert.ok(litBy(n, 'a').up.has('b'));
  assert.match(headline({ router: n.router, state: 'ok', up: true, n: n.n, left: 1, look: 0, say })[1], /11 things joined, 1 not recorded\./);
});
test('something the house does not know on the router\u2019s list is said', () => {
  const n = net({}, HOUSE(), { seen: [{ device: 'tv' }, { maker: 'Example Ltd', by: 'wifi' }, { by: 'wifi' }] }); assert.deepEqual(n.strangers.map((x) => x.name), ['Something made by Example Ltd', 'Something with no name']); const l = needs(n); assert.deepEqual([l[0].kind, l[0].n], ['stranger', 2]); assert.equal(n.n, 8, 'they are not counted as the house\u2019s own'); assert.deepEqual([...litBy(n, 'seen-0').up], ['seen-0', 'router']);
});
test('phones are guests: there when given, counted, and behind what they are joined to', () => {
  const phone = { id: 'phone-a', name: 'A phone', via: 'ap', room: null, db: -60 }; const n = net({}, HOUSE(), { guests: [phone] }); assert.equal(n.n, 9); assert.equal(wayOf(n, 'phone-a').id, 'ap'); assert.equal(n.things.get('phone-a').device, null);
  assert.equal(net({ ap: { heard: 200, online: false } }, HOUSE(), { guests: [phone] }).things.get('phone-a').is, 'behind'); assert.equal(net({}, HOUSE()).n, 8, 'and a shared screen, which is given none, has no count that hints at them');
});
test('nothing at all, a router alone, and a house with no router', () => {
  const none = net({}, []); assert.deepEqual([none.router, none.n, none.up, needs(none).length, none.posts[0].ways.length], [null, 0, null, 0, 0]); assert.equal(headline({ router: null, n: 0, look: 0, say })[0], 'No router recorded.');
  const one = net({}, [d('router', 'router')]); assert.equal(one.n, 0); assert.equal(one.posts[0].ways.length, 0); const without = net({}, HOUSE().slice(1)); assert.equal(without.router, null); assert.ok(without.n > 0); assert.equal(headline({ router: one.router, state: 'ok', up: null, n: 0, look: 0, say })[0], 'Internet not known.');
  assert.deepEqual(headline({ router: one.router, state: 'ok', up: false, since: 7, n: 1, look: 1, say }), ['Internet down since 7.', 'The house still works. 1 thing joined, 1\u00a0needs a\u00a0look.']);
});
test('a second hub has its own ways in, and two hundred things are still one tree', () => {
  const n = net({}, [...HOUSE(), d('bridge', 'hub', 'cable', 'router'), d('bulb', 'lamp', 'zigbee', 'bridge')]); assert.deepEqual(n.posts.map((p) => p.id), ['router', 'hub', 'bridge']); assert.equal(n.posts[2].ways[0].id, 'zigbee-bridge');
  const many = net({}, [...HOUSE(), ...Array.from({ length: 200 }, (_, i) => d(`l${i}`, 'lamp', 'zigbee', i ? `l${i - 1}` : 'hub'))]); assert.equal(many.n, 208); assert.equal(groups(wayOf(many, 'l0'), ['hall'], String)[0].things.length, 202);
});
test('in a room, what passes others on comes first with them behind it', () => {
  const w = wayOf(net(), 'lamp'); assert.deepEqual(groups(w, ['hall'], String), [{ id: 'hall', name: 'hall', things: groups(w, ['hall'], String)[0].things }]); assert.deepEqual(groups(w, ['hall'], String)[0].things.map((x) => [x.t.id, x.under]), [['lamp', null], ['sensor', 'lamp']]);
  const low = net({ sensor: { battery: 5 } }); assert.deepEqual(groups(wayOf(low, 'lamp'), ['hall'], String, { first: true }).map((g) => g.id), ['look', 'hall']); const off = net({ hub: { heard: 200, online: false } }); const z = wayOf(off, 'lamp'); assert.ok(z.things.every((t) => behindAll(z, t))); assert.deepEqual(groups(z, ['hall'], String, { first: true }).map((g) => g.id), ['hall'], 'the hub says so once for all of them');
});
test('one chosen lights its path in and everything behind it', () => { const n = net(); const lit = litBy(n, 'lamp'); assert.deepEqual([...lit.up], ['lamp', 'hub', 'router']); assert.deepEqual([...lit.down], ['sensor']); assert.equal(litBy(n, 'nobody'), null); });
test('the picture is drawn again only when it would differ', () => { assert.equal(seenAs(net({ lamp: { watts: 4 } })), seenAs(net({ lamp: { watts: 9 } }))); assert.notEqual(seenAs(net()), seenAs(net({ lamp: { heard: 200, online: false } }))); assert.notEqual(seenAs(net()), seenAs(net({ router: { up: false } }))); });
test('under a room\u2019s name a thing is not called by it again', () => {
  for (const [name, room, short] of [['Bedroom 3 light', 'Bedroom 3', 'Light'], ['Air purifier, living room', 'Living room', 'Air purifier'], ['Smoke alarm, hall', 'Hallway', 'Smoke alarm'], ['Camera, front', 'Outside', 'Camera, front'], ['Living room', 'Living room', 'Living room'], ['Lamp', null, 'Lamp'], ['Leak sensor, washing machine', 'Boot room / utility', 'Leak sensor, washing machine']]) assert.equal(shortName(name, room), short);
});

const box = (x, y, w = 28, h = 28) => ({ x, y, w, h }); const way = (id, x, y, things, extra) => ({ id, by: 'wifi', link: 'cable', box: box(x, y), end: x + 120, foot: y + 44, things, ...extra }); const at = (id, x, y, under = null) => ({ id, x, y, under });
const numbers = (s) => s.d.match(/-?\d+(\.\d+)?/g).map(Number);
test('every thing has a line to it, and every way in has one to the router', () => {
  for (const wide of [true, false]) {
    const posts = [{ id: 'internet', box: box(0, 0, 60, 60), ways: [] }, { id: 'router', box: box(100, 0, 60, 60), ways: [way('cable', 220, 16, [at('a', 420, 60), at('b', 420, 90), at('c', 620, 60)]), way('ap', 220, 200, [at('e', 420, 250), at('f', 440, 280, 'e')], { cut: true })] }, { id: 'hub', box: box(210, 400, 64, 64), link: 'cable', ways: [way('zigbee', 340, 418, [])] }];
    const w = wires(posts, wide); assert.deepEqual(Object.keys(w.things).sort(), ['a', 'b', 'c', 'e', 'f']); assert.deepEqual(Object.keys({ ...w.ways, ...w.posts }).sort(), ['ap', 'cable', 'hub', 'line', 'zigbee']); for (const s of [...w.base, ...Object.values(w.things).flat()]) { assert.ok(!/NaN|undefined|Infinity/.test(s.d), s.d); assert.ok(s.d.startsWith('M')); }
    const end = numbers(w.things.f.at(-1)); assert.equal(end.at(-1), 433, 'it stops short of the mark'); assert.equal(w.base.filter((s) => s.cut).length, 1); assert.ok(w.base.find((s) => s.cut).at.every(Number.isFinite), 'and a cross goes where it is broken');
  }
  assert.deepEqual(wires([], true).base, []); assert.equal(wires([{ id: 'internet', box: box(0, 0), ways: [] }, { id: 'router', box: box(100, 0), ways: [] }], true).base.length, 1);
});
test('a line runs under the words of a way in and not through them', () => { const w = wires([{ id: 'internet', box: box(0, 0), ways: [] }, { id: 'router', box: box(0, 60), ways: [way('ap', 60, 120, [at('a', 90, 200), at('b', 400, 200)])] }], false); const across = w.base.find((s) => /H3/.test(s.d)); assert.ok(numbers(across)[2] >= 164 || numbers(across).includes(164), across.d); });

const dir = new URL('../../data/buildings/', import.meta.url); const read = (p) => JSON.parse(readFileSync(new URL(p, dir)));
const houses = readdirSync(dir, { withFileTypes: true }).filter((x) => x.isDirectory()).flatMap((x) => readdirSync(new URL(`${x.name}/variants/`, dir)).map((f) => composeBuilding(read(`${x.name}/building.json`), read(`${x.name}/stages/${f.replace('.json', '').split('--')[0]}.json`), read(`${x.name}/variants/${f}`))));
test('every thing in every example house is joined, and reaches the internet or nothing', () => {
  for (const b of houses) {
    const list = fitOut(b); const find = (id) => list.find((x) => x.id === id);
    for (const x of list) {
      assert.ok(x.joined && (x.joined.by === 'none' || WAYS[x.joined.by]), x.id); const p = pathOf(x.id, find); assert.equal(p.ends, x.joined.by === 'none' ? 'none' : 'internet', `${x.id}: ${p.ends}`); for (const s of p.steps.slice(1)) assert.ok(!s.device.battery, `${s.id} runs on a battery and cannot pass others on`);
      if (x.cable) assert.equal(x.joined.by, 'cable', x.id); if (x.wifi) assert.equal(x.joined.by, 'wifi', x.id);
    }
  }
});
