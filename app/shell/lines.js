// lines.js - one line per module: the answer, before it is opened.
//
// Each returns { text, state, n } or null. `state` is attention, planned
// or nothing; `n` is a count worth a badge. A line that cannot be known
// says so in words, never as a zero.
import { rows, today } from '../data/store.js';
import { now } from '../data/now.js';
import { home, caught, ofKind, stateOf, activeNow, minute, beat, troubles, roomName } from '../home/runtime.js';
import { need, planRound } from '../domain/chores.js';
import { likely, cost } from '../domain/shopping.js';
import { occasions, nextEvent, goodDays } from '../domain/dates.js';
import { splitTotals, coming } from '../domain/bills.js';
import { goals } from '../data/mine.js';
import { progress, wantsToday } from '../domain/goals.js';
import { days as energyDays } from '../domain/energy.js';
import { daysBetween } from '../kernel/time.js';
import { say } from './words.js';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const ready = (fn) => () => { if (!home.value) return { text: 'Starting' }; if (caught.value < 1) return { text: 'Catching up with the week' }; return fn(home.value); };
export const wanted = () => rows('basket').filter((b) => b.state === 'wanted');
export const roundFor = (minutes, who) => (home.value ? planRound({ chores: rows('chores').filter((c) => c.status === 'active'), logs: rows('chore_logs'), today: today(), minutes, who, building: home.value.building }) : null);

export const lines = {
  climate: ready(() => { const r = ofKind('radiator').filter((d) => d.status === 'in_use'); if (!r.length) return { text: 'Nothing fitted yet', state: 'planned' }; const on = r.filter(activeNow).length; const mean = r.reduce((a, d) => a + stateOf(d.id).temp, 0) / r.length; return { text: `${mean.toFixed(1)}\u00b0 indoors, ${on ? `${on} of ${r.length} radiators on` : 'heating off'}` }; }),
  lights: ready(() => { const l = ofKind('ceiling_light', 'lamp', 'strip_light', 'outdoor_light').filter(activeNow); if (!l.length) return { text: 'All off' }; const rooms = [...new Set(l.map((d) => d.room))]; return { text: `${l.length} on: ${rooms.slice(0, 2).map(roomName).join(', ')}${rooms.length > 2 ? ` and ${rooms.length - 2} more` : ''}` }; }),
  energy: ready((h) => { void beat.value; const m = ofKind('elec_meter')[0]; const d = energyDays(h.house.history, h.tariff, today(), 1)[0]; return { text: `${say.watts(stateOf(m.id).watts)} now, ${say.pounds(d.total)} today` }; }),
  appliances: ready(() => { const r = ofKind('washer', 'dishwasher', 'oven', 'vacuum', 'coffee').filter(activeNow); const s = r[0] && stateOf(r[0].id); return { text: r.length ? `${r[0].name}${s.minutesLeft ? `, ${Math.ceil(s.minutesLeft)} min left` : ' on'}${r.length > 1 ? `, and ${r.length - 1} more` : ''}` : 'Nothing running' }; }),
  network: ready(() => { const s = stateOf(ofKind('router')[0].id); if (!s.up) return { text: 'Internet down', state: 'attention' }; void beat.value; return { text: `Up, ${s.down.toFixed(0)} Mb/s in use, ${Math.round(s.latency)} ms` }; }),
  security: ready(() => { const t = troubles().find((x) => x.level === 'alarm'); if (t) return { text: t.title, state: 'attention' }; const open = ofKind('contact').filter(activeNow); const un = ofKind('lock').filter(activeNow); return { text: un.length ? `${un[0].name} unlocked` : open.length ? `${open[0].name} open` : 'Locked, all shut' }; }),
  sound: ready(() => { const p = ofKind('speaker', 'tv').filter(activeNow); const s = p[0] && stateOf(p[0].id); return { text: p.length ? `${s.title && s.playing ? s.title : p[0].name}, ${roomName(p[0].room)}` : 'Quiet' }; }),
  automations: ready((h) => { const on = h.house.rules.filter((r) => r.enabled).length; return { text: `${on} on, ${h.house.rules.length - on} waiting` }; }),
  shopping: () => { const n = wanted().length; const soon = likely({ products: rows('products'), basket: rows('basket'), today: today(), within: 3 }).length; return { text: n ? `${plural(n, 'thing')}, about ${say.pounds(cost(wanted(), rows('products')))}${soon ? `. ${soon} running low` : ''}` : soon ? `${plural(soon, 'thing')} running low` : 'Nothing needed', n }; },
  recipes: () => { const m = rows('meals').find((x) => x.on_date === today() && x.status !== 'dropped'); const r = m && rows('recipes').find((x) => x.id === m.recipe_id); return { text: r ? `Tonight: ${r.name}` : 'Nothing planned tonight' }; },
  chores: () => { const due = rows('chores').filter((c) => c.kind !== 'admin' && need(c, rows('chore_logs'), today()) >= 1).length; return { text: due ? `${due} worth doing` : 'Nothing pressing', n: 0 }; },
  calendar: () => { void minute.value; const e = nextEvent(rows('events'), now()); return { text: e ? `${e.title}, ${say.when(e.starts_at)}` : 'Nothing ahead' }; },
  occasions: () => { const o = occasions({ people: rows('people'), occasions: rows('occasions'), today: today() })[0]; return { text: o ? `${o.title}, ${say.inDays(o.days)}` : 'None recorded' }; },
  people: () => { const all = rows('people').filter((p) => p.status !== 'closed'); const trades = all.filter((p) => p.trade).length; return { text: `${plural(all.length - trades, 'person', 'people')}${trades ? `, ${plural(trades, 'trade')}` : ''}` }; },
  goals: () => { const g = goals().filter((x) => x.status === 'active'); const w = wantsToday(g, rows('goal_logs'), today()); const kept = g.filter((x) => progress(x, rows('goal_logs'), today()).done).length; return { text: g.length ? `${kept} of ${g.length} on track${w.length ? `. Today: ${w[0].goal.title.toLowerCase()}` : ''}` : 'None yet' }; },
  records: () => { const soon = rows('records').filter((r) => r.status === 'active' && r.ends_on && daysBetween(today(), r.ends_on) <= 45).sort((a, b) => (a.ends_on < b.ends_on ? -1 : 1))[0]; return { text: soon ? `${soon.title} ends ${say.inDays(daysBetween(today(), soon.ends_on))}` : 'Nothing expiring' }; },
  bills: () => { const c = coming(rows('bills'), today(), 14)[0]; const t = splitTotals(rows('bills')); const sum = [t.sure.n && `${say.pounds(t.sure.month)} a month`, t.unsure.n && `${say.pounds(t.unsure.month)} ${t.sure.n ? 'more' : 'a month'}, not confirmed`].filter(Boolean).join(', '); return { text: `${sum || 'None yet'}${c ? `. Next: ${c.bill.name}, ${say.inDays(c.days)}` : ''}` }; },
  projects: () => { const d = goodDays({ events: rows('events'), today: today(), days: 30 })[0]; return { text: d ? `Next clear day: ${say.day(d.key)}` : 'No clear day this month' }; },
};
