// control.js - a person asking the house to do something.
import { home, stateOf } from './runtime.js';
import { me } from '../data/session.js';
import { primaryAction, holdable } from '../kernel/capabilities.js';
import { say } from '../ui/kit.js';
import { signal } from '../vendor/ui.js';

const who = () => ({ by: 'person', who: me.value?.name ?? null });
/** Send settings. A refusal is said, never swallowed. */
export function send(id, settings, extra = {}) { const r = home.value?.house.command(id, settings, { ...who(), ...extra }) ?? { ok: false, reason: 'The house is not running yet.' }; if (!r.ok) say(r.reason); return r.ok; }
/** What a long press does: switch it, or open its sheet if it matters. */
export function hold(id) {
  const d = home.value?.house.device(id); if (!d) return;
  const act = primaryAction(d, stateOf(id));
  if (!act || !holdable(d.kind) || d.status !== 'in_use') { open(id); return; }
  if (send(id, act.settings)) say(`${d.name}: ${{ 'Turn on': 'on', 'Turn off': 'off', Open: 'opening', Close: 'closing', Play: 'playing', Pause: 'quiet' }[act.label] ?? act.label.toLowerCase()}`, { undo: () => { const back = primaryAction(d, stateOf(id)); if (back) send(id, back.settings); }, ms: 4000 });
}
/** The device whose sheet is open, wherever the reader is. */
export const opened = signal(null);
export const open = (id) => { opened.value = id; };
export const scene = (id) => { const s = home.value?.house.scenes.find((x) => x.id === id); const r = home.value?.house.scene(id, who()); say(r?.ok ? s.name : `${s?.name ?? 'Scene'}: some things did not answer`); };
