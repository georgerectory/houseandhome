// needs.js - what needs somebody, worked out once, so that Today, the
// count beside it, the strip over every screen and Settings always agree.
//
// Three sorts, never mixed. An alarm is water or smoke: it is on every
// screen until it stops. A row is something broken. A low battery can
// wait for the weekend, so all of them together are one quiet line.
import { home, caught, minute, lost, stateOf, pretend, unlinked, troubles } from '../home/runtime.js';
import { rows } from '../data/store.js';
import { silent, undone, batteries, naming, LOW } from '../domain/well.js';
import { DAY } from '../kernel/time.js';
import { say } from './words.js';

const NOTHING = { alarms: [], rows: [], low: [] };
/** { alarms, rows, low } for the household's own house. An invented house
 *  on their screen needs nobody, and one with nothing linked cannot say. */
export function needs() {
  void minute.value; const h = home.value; if (!h || caught.value < 1 || pretend.value || unlinked.value) return NOTHING;
  const all = troubles(); const taken = new Set(all.map((x) => x.device?.id)); const t = h.sim.time();
  const quiet = lost.value ? [] : silent(h.house.devices, stateOf, t).filter((d) => !taken.has(d.id)); const failed = undone(h.house.commands).filter((c) => t - c.at < DAY && !taken.has(c.device));
  const gone = quiet.length > 3 ? [{ id: 'quiet', level: 'warn', title: `${quiet.length} things are not answering`, sub: naming(quiet.map((d) => d.name)), all: quiet }] : quiet.map((d) => ({ id: d.id, level: 'warn', title: `${d.name}: not answering`, sub: stateOf(d.id)?.heard ? `Last heard ${say.past(stateOf(d.id).heard)}` : 'Never heard from', device: d }));
  return { alarms: all.filter((x) => x.level === 'alarm'), rows: [...all.filter((x) => x.level === 'warn'), ...gone, ...failed.map((c) => ({ id: c.id, level: 'warn', title: `${h.house.device(c.device)?.name ?? c.device}: did not do as asked`, sub: `${say.past(c.at)}. ${c.reason}`, device: h.house.device(c.device) }))], low: batteries(h.house.devices, stateOf, LOW) };
}
/** How many want somebody now. Batteries are not counted. */
export const waiting = () => { const n = needs(); return n.alarms.length + n.rows.length; };

/** What to do about water where it should not be: { text, stop }. `stop`
 *  is the stopcock when it can still be shut from here. */
export function aboutWater() {
  const h = home.value; const tap = h?.house.devices.find((d) => d.kind === 'stopcock' && d.status === 'in_use'); const s = tap && stateOf(tap.id); const off = s?.open === false && s.online !== false;
  const where = rows('records').find((r) => r.status === 'active' && r.kind === 'where' && /stop ?(cock|tap)/i.test(r.title))?.title;
  return { text: off ? 'The water is off at the stopcock.' : where ? `${where}.` : tap ? 'The water is still on.' : 'Turn the water off at the stopcock.', stop: tap && !off ? tap : null };
}
