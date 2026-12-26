// from-hub.js - the real house, seen from this page.
//
// A mirror: the same kernel, holding what the hub last said. A press
// goes to the hub, the hub asks the device, and the device's own answer
// comes back down the stream. Nothing is shown as done because this
// page hoped so. Rules run on the hub and are only read here.
import { signal } from '../vendor/ui.js';
import { createHouse, KEPT } from '../kernel/house.js';
import { KINDS } from '../kernel/capabilities.js';
import { walkGraph } from '../kernel/places.js';
import { MIN } from '../kernel/time.js';

/** The hub says so in a cookie, so no other site is ever asked. */
export const servedByHub = () => /(?:^|; )hub=1(?:;|$)/.test(document.cookie);
/** { state: 'in' | 'out' | 'lost', version, you, offers } */
export const hub = signal(null);
/** An unlock waiting for somebody's PIN, on a wall panel. */
export const wantsPin = signal(null);

/** How far this device's clock is from the house's. Without it a tablet
 *  a minute slow would have every press refused as too late. */
let skew = 0;
const ask = async (path, body) => { const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(8000) }); const j = await r.json().catch(() => ({})); if (r.status === 401 && path !== '/api/sign-in') hub.value = { ...hub.value, state: 'out', you: null }; return { code: r.status, ...j }; };
export const hubSignIn = async (name, passphrase, { panel = false } = {}) => { const r = await ask('/api/sign-in', { name, passphrase, panel, label: panel ? 'Wall panel' : /iPhone|Android/.test(navigator.userAgent) ? 'Phone' : 'Browser' }).catch(() => ({ reason: 'The house did not answer.' })); return r.ok ? null : r.reason; };
/** When it last copied its records. A page can be open for weeks, so it is asked, not remembered. */
export const askSaved = async () => { if (!hub.value) return; const h = await ask('/api/hello').catch(() => null); if (h && 'saved' in h) hub.value = { ...hub.value, saved: h.saved }; };
export const hubSignOut = async () => { await ask('/api/sign-out', {}); hub.value = { ...hub.value, state: 'out', you: null }; };
export const answerOffer = (id, accept) => ask('/api/offer', { id, accept });
export const setRuleOnHub = (id, enabled) => ask('/api/rule', { id, enabled });

async function tell(device, settings, extra = {}) {
  const r = await ask('/api/command', { id: device.id, settings, confirmed: KINDS[device.kind].cls === 'security', key: crypto.randomUUID?.() ?? String(Math.random()), sentAt: Date.now() + skew, ...extra });
  if (r.pin && !extra.pin) { wantsPin.value = { device, settings, reason: null }; return null; }
  if (!r.ok) { if (r.pin) { wantsPin.value = { device, settings, reason: r.reason }; return null; } throw new Error(r.reason ?? 'The house did not answer.'); }
  wantsPin.value = null; return null;
}
export const givePin = (person, pin) => { const w = wantsPin.value; return tell(w.device, w.settings, { person, pin }).catch((e) => { wantsPin.value = { ...w, reason: e.message }; }); };

/** Everything the screens read, or null until somebody signs in. */
export async function openHub({ onChange, onLost }) {
  const hello = await ask('/api/hello'); hub.value = { state: hello.you ? 'in' : 'out', version: hello.version, you: hello.you, saved: hello.saved ?? null, offers: [] }; if (!hello.you) return null;
  let snap = await ask('/api/house'); let people = snap.people; skew = snap.at - Date.now(); let weather = snap.weather; hub.value = { ...hub.value, offers: snap.offers };
  const now = () => Date.now() + skew; const house = createHouse({ rooms: snap.building?.rooms ?? [], devices: snap.devices.map((d) => ({ ...d, state: snap.states[d.id] })), rules: snap.rules, scenes: snap.scenes, people: () => people, place: snap.place, now });
  for (const source of new Set(snap.devices.map((d) => d.source))) house.use(source, { apply: (device, settings) => tell(device, settings) });
  house.scene = (id) => { ask('/api/scene', { id }).then((r) => { if (!r.ok) onChange({ topic: 'said', text: r.reason ?? 'Some things did not answer.' }); }, () => onLost(true)); return { ok: true }; };
  house.events.push(...snap.events); house.commands.push(...snap.commands); house.history.load(await ask('/api/history'));

  let from = null; let lost = false; const swap = (list, all) => { list.splice(0, list.length, ...all); }; const add = (list, x) => { list.push(x); if (list.length > KEPT) list.splice(0, list.length - KEPT); };
  // After a gap: everything it said while this page was not listening.
  const again = async () => { const s = await ask('/api/house').catch(() => null); if (!s?.states) return; snap = s; people = s.people; weather = s.weather; skew = s.at - Date.now(); for (const [id, st] of Object.entries(s.states)) house.report(id, st, { quiet: true }); for (const k of ['events', 'commands', 'rules', 'scenes']) swap(house[k], s[k]); house.history.load(await ask('/api/history')); hub.value = { ...hub.value, state: 'in', offers: s.offers }; };
  const listen = () => {
    from = new EventSource('/api/stream'); from.onopen = () => { if (lost) { lost = false; onLost(false); again(); } };
    from.onerror = () => { if (!lost) { lost = true; hub.value = { ...hub.value, state: hub.value.state === 'out' ? 'out' : 'lost' }; onLost(true); } if (from.readyState === EventSource.CLOSED) setTimeout(async () => { const h = await ask('/api/hello').catch(() => null); if (h && !h.you) { hub.value = { ...hub.value, state: 'out', you: null }; return; } listen(); }, 5000); };
    from.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.topic === 'state') house.report(m.id, m.state, { quiet: true });
      else if (m.topic === 'event') { add(house.events, m.event); onChange(m); }
      else if (m.topic === 'command') { const i = house.commands.findIndex((c) => c.id === m.command.id); if (i < 0) add(house.commands, m.command); else house.commands[i] = m.command; }
      else if (m.topic === 'rules') { swap(house.rules, m.rules); if (m.scenes) swap(house.scenes, m.scenes); if (m.offers) hub.value = { ...hub.value, offers: m.offers }; onChange(m); }
      else if (m.topic === 'minute') { people = m.people; weather = m.weather; for (const [k, v] of m.rows) house.history.add(k, m.at, v, MIN); for (const [k, v] of Object.entries(m.days)) house.history.setDaily(k, m.day, v); }
    };
  };
  listen();
  const graph = snap.building ? walkGraph(snap.building) : null;
  return { example: snap.example, name: snap.name, building: snap.building, tariff: snap.tariff, house, graph, close: () => from?.close(),
    // The same handle the simulator gives, so no screen knows which.
    sim: { house, graph, time: now, weather: () => weather, faults: new Set(), folk: null, catchUp: () => 1, runTo: () => house.expire() } };
}
