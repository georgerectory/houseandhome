// sums.js - warmth and air, worked out from the readings and the rules.
import { MIN, HOUR, DAY, atClock, dateKey } from '../../kernel/time.js';
import { nextRun, sayTrigger, matches } from '../../kernel/rules.js';

const HEAT = ['radiator', 'towel_rail', 'aircon', 'heater', 'fan', 'purifier'];
/** The steps of a rule that touch warmth or air, scenes opened up. */
export const heatSteps = (rule, house) => (rule.then ?? []).flatMap((a) => (a.type === 'scene' ? house.scenes.find((s) => s.id === a.scene)?.then ?? [] : [a])).filter((a) => a.target && house.devices.some((d) => d.status === 'in_use' && HEAT.includes(d.kind) && matches(d, a.target)));
const saySteps = (steps) => { const out = steps.map((a) => { const s = a.set; const k = a.target.kind; return s.target !== undefined ? `radiators to ${s.target}\u00b0` : `${{ towel_rail: 'towel rails', fan: 'fans', purifier: 'purifiers' }[k] ?? 'everything'} ${s.on === false ? 'off' : 'on'}`; }); const line = out.join(', '); return line.charAt(0).toUpperCase() + line.slice(1); };

/** What the heating will do next: { due: by the clock within a day,
 *  waits: for something that cannot be foreseen }, each { rule, at, text, when }. */
export function heatPlan(house, t) {
  const due = []; const waits = [];
  for (const rule of house.rules) { if (!rule.enabled) continue; const steps = heatSteps(rule, house); if (!steps.length) continue; const at = nextRun(rule, t, house.place); const x = { rule, at, text: saySteps(steps), when: sayTrigger(rule.when[0], house) }; if (at === null) waits.push(x); else if (at - t <= DAY) due.push(x); }
  return { due: due.sort((a, b) => a.at - b.at), waits };
}

/** How long today the boiler has burned, in minutes; null when the gas
 *  meter has said nothing today. */
export const boilerRan = (history, t) => { const read = history.range('gas', atClock(dateKey(t), 0), t).filter((p) => p[1] !== null); return read.length ? read.filter((p) => p[1] > 0.05).length : null; };

/** Several rooms' readings as one line: the average of those that have one. */
export function averageLine(history, keys, from, to) { const all = keys.map((k) => history.range(k, from, to)); return (all.find((l) => l.length) ?? []).map((p, i) => { const v = all.map((l) => l[i]?.[1]).filter((x) => x !== null && x !== undefined); return [p[0], v.length ? v.reduce((a, x) => a + x, 0) / v.length : null]; }); }

/** The Health and Safety Executive's marks: under 800 is well aired,
 *  over 1,500 is not. */
export const airWord = (co2) => (co2 < 800 ? 'Fresh' : co2 <= 1500 ? 'Fair' : 'Stuffy');
/** Whether anything was read under a key since `from`. */
export const hasRead = (history, key, from, to) => history.range(key, from, to).some((p) => p[1] !== null);
/** Hours of the last day a room was damper than 65%. */
export const dampHours = (history, room, t) => history.range(`humidity:${room}`, t - DAY, t).filter((p) => p[1] > 65).length * (MIN / HOUR);

/** Outside doors standing open into a room whose radiator is working. */
export function losing(house, hall, state = house.state) {
  return house.devices.filter((d) => d.kind === 'contact' && d.status === 'in_use' && state(d.id)?.open).map((d) => { const room = d.room ?? hall; return { device: d, room, heating: house.devices.some((r) => r.kind === 'radiator' && r.room === room && state(r.id)?.heating) }; });
}
