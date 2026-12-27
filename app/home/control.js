// control.js - a person asking the house to do something.
import { home, stateOf, caught } from './runtime.js';
import { me } from '../data/session.js';
import { primaryAction, holdable, known } from '../kernel/capabilities.js';
import { say } from '../ui/kit.js';
import { signal } from '../vendor/ui.js';

const who = () => ({ by: 'person', who: me.value?.name ?? null });
/** Send settings. A refusal is said, never swallowed. */
export function send(id, settings, extra = {}) { if (home.value && caught.value < 1) { say('A moment: the house is still waking up'); return false; } const r = home.value?.house.command(id, settings, { ...who(), ...extra }) ?? { ok: false, reason: 'The house is not running yet.' }; if (!r.ok) say(r.reason); return r.ok; }
/** What a device has said for these settings, to go back to afterwards. */
const saidOf = (id, keys) => Object.fromEntries(keys.map((k) => [k, stateOf(id)?.[k]]));
/** Undo: each back to what it was, as far as that is known. */
export function putBack(list, extra = {}) { for (const { id, settings } of list) { const was = Object.fromEntries(Object.entries(settings).filter(([, v]) => known(v))); if (Object.keys(was).length) send(id, was, extra); } }
/** What a long press does: switch it, or open its sheet if it matters. */
export function hold(id) {
  const d = home.value?.house.device(id); if (!d) return;
  const act = primaryAction(d, stateOf(id));
  if (!act || !holdable(d.kind) || d.status !== 'in_use') { open(id); return; }
  const was = saidOf(id, Object.keys(act.settings)); const undo = Object.values(was).some(known) ? () => putBack([{ id, settings: was }]) : undefined;
  if (send(id, act.settings)) say(`${d.name}: ${{ 'Turn on': 'on', 'Turn off': 'off', Raise: 'going up', Lower: 'coming down', Play: 'playing', Pause: 'quiet' }[act.label] ?? act.label.toLowerCase()}`, { undo, ms: 4000 });
}
/** The device whose sheet is open, wherever the reader is. */
export const opened = signal(null);
export const open = (id) => { opened.value = id; };
/** Set a scene. Undo puts lights, blinds and heating back; a door it
 *  locked or an alarm it set stays as it is. */
export function scene(id) {
  const h = home.value?.house; const s = h?.scenes.find((x) => x.id === id); if (!s) return;
  const was = s.then.flatMap((a) => (a.target ? h.find(a.target) : []).filter((d) => d.status === 'in_use' && holdable(d.kind)).map((d) => ({ id: d.id, settings: saidOf(d.id, Object.keys(a.set)) })));
  const r = h.scene(id, who()); say(r.ok ? s.name : `${s.name}: some things did not answer`, { undo: was.length ? () => putBack(was) : undefined });
}
/** Ask several things at once: [{ id, settings }], with one Undo that puts
 *  each back to what it was. What already is that way is left alone. */
export function sendAll(list, text, extra = {}) {
  const todo = list.filter(({ id, settings }) => Object.entries(settings).some(([k, v]) => stateOf(id)?.[k] !== v)); const was = todo.map(({ id, settings }) => ({ id, settings: saidOf(id, Object.keys(settings)) }));
  const done = was.filter((w, i) => send(w.id, todo[i].settings, extra)); if (done.length) say(text, { undo: () => putBack(done, extra) }); return done.length;
}
