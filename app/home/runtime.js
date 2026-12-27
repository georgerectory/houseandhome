// runtime.js - the house, running in this page.
//
// One house at a time: the drawn building, the kernel over it, and
// whatever feeds the kernel. Today that is the simulator; at home it
// will be the hub. Screens read three things from here and nothing else:
// a device's own signal, `beat` once a second, `minute` once a minute.
import { EXAMPLE_HOUSE } from './example-house.js';
import { signal, computed, batch } from '../vendor/ui.js';
import { composeBuilding } from '../engine/building.js';
import { simulate } from '../sim/run.js';
import { RULES } from '../sim/defaults.js';
import { DAY, MIN } from '../kernel/time.js';
import { HELD, now as clock } from '../data/now.js';
import { isActive, known } from '../kernel/capabilities.js';
import { mode, ownHouse } from '../data/session.js';
import { KEYS } from '../data/as.js';
import { drawnHouse } from './drawn.js';
import { rows, today } from '../data/store.js';
import { tariffOf } from '../domain/use.js';
import { servedByHub, setRuleOnHub } from './from-hub.js';
import { say } from '../ui/kit.js';
import { happening } from './situations.js';

/** { name, building, sim, house, tariff, feed } or null until drawn. */
export const home = signal(null);
/** 1 once the last week has been lived through, and 0 until then. It is
 *  said once, at the end: a screen told of every step redraws at each. */
export const caught = signal(0);
export const beat = signal(0);
export const minute = signal(0);
export const failed = signal(null);

/** Signed in to a real household, with an invented house on the screen:
 *  there is none yet, or its computer cannot be reached from here. It
 *  must say so, and nothing it says may sit beside what is real. */
export const pretend = computed(() => mode.value === 'live' && !!home.value && (home.value.feed === 'simulated' || !!home.value.example));
/** Drawn, and not one thing in it linked: no computer of its own yet. */
export const unlinked = computed(() => home.value?.feed === 'drawing');

/** The invented house is still living through its last week, so a total
 *  taken now would be a week short. */
export const behind = computed(() => mode.value === 'example' && caught.value < 1 && !failed.value);

const states = new Map(); let timer = 0;
/** The live state of one device. Reading it subscribes to it alone. */
export function stateOf(id) { const s = states.get(id); return s ? s.value : null; }
export const activeNow = (d) => d.status === 'in_use' && isActive(d, stateOf(d.id));

const json = async (url) => { const r = await fetch(new URL(`../../data/buildings/${url}`, import.meta.url)); if (!r.ok) throw new Error(`The drawings did not load (${r.status}).`); return r.json(); };

const RKEY = 'hh-rules'; const savedRules = () => { try { return JSON.parse(localStorage.getItem(RKEY)) ?? {}; } catch { return {}; } };
export function setRule(id, on) { const h = home.value; const r = h.house.rules.find((x) => x.id === id); if (!r) return; r.enabled = on; if (h.feed === 'hub') { setRuleOnHub(id, on).then((x) => { if (!x.ok) { r.enabled = !on; home.value = { ...h }; say(x.reason); } }); home.value = { ...h }; return; } const all = savedRules(); all[id] = on; try { localStorage.setItem(RKEY, JSON.stringify(all)); } catch { /* lasts as long as the page */ } home.value = { ...h }; }

/** The house in the cupboard, when this page came from it. */
async function startFromHub() {
  const { openHub } = await import('./from-hub.js');
  const h = await openHub({ onChange: (m) => { if (m.topic === 'event') latest.value = m.event; if (m.topic === 'rules') home.value = { ...home.value }; if (m.topic === 'said') say(m.text); }, onLost: (gone) => { lost.value = gone; } });
  if (!h) return; states.clear(); for (const d of h.house.devices) states.set(d.id, signal(h.house.state(d.id)));
  h.house.subscribe((m) => { if (m.topic === 'state') { const s = states.get(m.id); if (s) s.value = m.state; } }); home.value = { ...h, feed: 'hub' }; caught.value = 1; beat.value += 1; minute.value += 1; run();
}
/** What every way of opening a house ends with. */
function moveIn(h) { states.clear(); for (const d of h.house.devices) states.set(d.id, signal(h.house.state(d.id))); h.house.subscribe((m) => { if (m.topic === 'state') { const s = states.get(m.id); if (s) s.value = m.state; } }); home.value = h; caught.value = 1; beat.value += 1; minute.value += 1; if (HELD === null) run(); }
/** The hub has gone quiet: what is shown is the last it said. */
export const lost = signal(false);

export async function start(which = EXAMPLE_HOUSE) {
  stop(); failed.value = null;
  try {
    if (servedByHub()) { await startFromHub(); return; }
    const own = await ownHouse(); if (own) { moveIn(drawnHouse(own, tariffOf(rows('rates'), today()))); return; }
    const [property, stage, variant] = await Promise.all([json(`${which.key}/building.json`), json(`${which.key}/stages/${which.stage}.json`), json(`${which.key}/variants/${which.variant}.json`)]);
    if (KEYS) { moveIn(drawnHouse({ name: 'Your house', drawing: { property, stage, variant }, place: null, devices: [] })); return; }
    const building = composeBuilding(property, stage, variant); const kept = savedRules();
    const sim = simulate(building, { start: HELD ?? clock(), days: 8, lazy: true, overrides: { rules: RULES.map((r) => (r.id in kept ? { ...r, enabled: kept[r.id] } : r)) } });
    if (mode.value === 'example') happening(sim);
    states.clear(); for (const d of sim.house.devices) states.set(d.id, signal(sim.house.state(d.id)));
    home.value = { name: which.name, building, sim, house: sim.house, graph: sim.graph, tariff: sim.tariff, feed: 'simulated' }; caught.value = 0;
    // Live through the last week a slice at a time, so the drawing is
    // already turning while the charts fill.
    await new Promise((done) => { let far = 0; const slice = () => { if (home.value?.sim !== sim) { done(); return; } far = sim.catchUp(far < 0.02 ? 6 : 14); if (far < 1) setTimeout(slice, 8); else done(); }; setTimeout(slice, 30); });
    if (home.value?.sim !== sim) return;
    for (const d of sim.house.devices) states.get(d.id).value = sim.house.state(d.id);
    sim.house.subscribe((m) => { if (m.topic === 'state') { const s = states.get(m.id); if (s) s.value = m.state; } else if (m.topic === 'event') latest.value = m.event; });
    batch(() => { caught.value = 1; beat.value += 1; minute.value += 1; }); if (HELD === null) run();
  } catch (e) { failed.value = e.message; }
}
/** The newest thing that happened. */
export const latest = signal(null);

function run() {
  clearInterval(timer); let last = 0;
  const tick = () => { const h = home.value; if (!h) return; const now = clock(); batch(() => { h.sim.runTo(now, now - h.sim.time() > 10 * MIN ? 5 * MIN : 2 * MIN); beat.value += 1; const m = Math.floor(now / MIN); if (m !== last) { last = m; minute.value += 1; } }); };
  timer = setInterval(() => { if (!document.hidden) tick(); }, 1000);
}
export function stop() { clearInterval(timer); home.value?.close?.(); home.value = null; caught.value = 0; }
document.addEventListener('visibilitychange', () => { const h = home.value; if (!document.hidden && h && HELD === null && caught.value >= 1) { if (h.feed === 'simulated' && clock() - h.sim.time() > DAY) start(); else run(); } });

// --- What the house says about itself, in one place --------------------
export const devices = computed(() => home.value?.house.devices ?? []);
export const ofKind = (...kinds) => devices.value.filter((d) => kinds.includes(d.kind));
export const roomName = (id) => home.value?.building.rooms.find((r) => r.id === id)?.name ?? (id === 'outside' ? 'Outside' : id ?? '');
/** Anything in the household's own house that needs a person. */
export const ourTroubles = () => (pretend.value ? [] : troubles());
/** Anything that needs a person now, worst first. */
export function troubles() {
  const h = home.value; if (!h || caught.value < 1) return []; void minute.value; void latest.value; const out = []; if (lost.value) out.push({ id: 'hub', level: 'warn', title: 'The house is not answering', sub: 'This is the last it said.' });
  for (const d of h.house.devices) {
    if (d.status !== 'in_use') continue; const s = stateOf(d.id);
    if (s.alert) out.push({ id: d.id, level: 'alarm', title: d.kind === 'smoke' ? `${d.name} sounding` : d.name.replace(/^Leak sensor, /, 'Water by the '), device: d });
    else if (d.kind === 'fridge' && s.open) out.push({ id: d.id, level: 'warn', title: 'Fridge door open', device: d });
    else if (d.kind === 'router' && s.up === false) out.push({ id: d.id, level: 'warn', title: 'Internet down', sub: 'Everything in the house still works.', device: d });
    else if (d.battery && known(s.battery) && s.battery <= 12) out.push({ id: d.id, level: 'info', title: `${d.name}: battery ${Math.round(s.battery)}%`, device: d });
  }
  if (h.sim.faults.has('boiler')) out.push({ id: 'boiler', level: 'warn', title: 'Boiler not answering', device: h.house.device('boiler') });
  const rank = { alarm: 0, warn: 1, info: 2 }; return out.sort((a, b) => rank[a.level] - rank[b.level]);
}
