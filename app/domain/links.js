// links.js - how each thing in the house reaches the internet: what it is
// joined by, what it is joined through, and the walk from one to the next.
//
// The fact is `joined: { by, via }` on the thing itself. What is not
// recorded is said to be so, and never guessed.

export const WAYS = { cable: 'Cable', wifi: 'Wi-Fi', zigbee: 'Zigbee', thread: 'Thread', bluetooth: 'Bluetooth' };
/** These speak to a hub and not to the router. */
export const RADIO = new Set(['zigbee', 'thread', 'bluetooth']);

/** How one thing is joined: { by, via }, or null when nobody has recorded
 *  it. Wi-Fi moves about, so the point it last gave wins over the one
 *  written down. */
export function linkOf(device, state) {
  const j = device.joined; const now = state?.via && state.via !== device.id ? state.via : null;
  if (j && (j.by === 'none' || Object.hasOwn(WAYS, j.by))) return { by: j.by, via: (j.by === 'wifi' ? now : null) ?? j.via ?? null };
  return device.cable ? { by: 'cable', via: null } : device.wifi ? { by: 'wifi', via: now } : null;
}

/** From a thing outwards: { steps: [{ id, name, device, by }], ends }.
 *  `by` joins each to the next. `ends` is 'internet', 'none' for a thing
 *  joined to nothing, or why the walk stops short: 'unrecorded', 'missing'
 *  (it names a thing that is not here) or 'loop' (two that name each other). */
export function pathOf(id, find, state = () => null) {
  const steps = []; const been = new Set(); let at = find(id);
  while (at) {
    if (been.has(at.id)) return { steps, ends: 'loop' }; been.add(at.id); const link = linkOf(at, state(at.id));
    if (at.kind === 'router' && !link?.via) { steps.push({ id: at.id, name: at.name, device: at, by: 'line' }); return { steps, ends: 'internet' }; }
    steps.push({ id: at.id, name: at.name, device: at, by: link?.by ?? null });
    if (link?.by === 'none') return { steps, ends: 'none' }; if (!link?.via) return { steps, ends: 'unrecorded' };
    at = find(link.via); if (!at) return { steps, ends: 'missing' };
  }
  return { steps, ends: 'missing' };
}

/** Whether a thing answers: 'ok', 'off' once it has stopped, or 'unknown'
 *  when it has never been heard from. */
export const standing = (state) => (!state?.heard ? 'unknown' : state.online === false ? 'off' : 'ok');

/** What stopped it: the furthest out of the things on its path that has
 *  gone quiet, itself included, or null. One heard from since then has
 *  found another way round, and is not behind it. */
export function stoppedBy(steps, state) {
  const own = state(steps[0]?.id); const since = standing(own) === 'ok' ? own.heard : null; let cause = null;
  for (const s of steps) { const x = state(s.id); if (standing(x) === 'off' && (since === null || since <= x.heard)) cause = s; }
  return cause;
}
