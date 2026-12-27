// lines.js - one line per module: the answer, before it is opened.
//
// Each returns { text, state, n } or null. `state` is attention, planned
// or nothing; `n` is a count worth a badge. A line that cannot be known
// says so in words, never as a zero.
import { rows, today } from '../data/store.js';
import { now } from '../data/now.js';
import { home, caught, ofKind, stateOf, activeNow, minute, beat, troubles, roomName } from '../home/runtime.js';
import { activity, known, NOT_KNOWN } from '../kernel/capabilities.js';
import { need, planRound } from '../domain/chores.js';
import { likely, cost, onList, oneEach } from '../domain/shopping.js';
import { movingIn } from '../home/moving.js';
import { occasions, nextEvent } from '../domain/dates.js';
import { splitTotals, coming } from '../domain/bills.js';
import { bills, goals, shared } from '../data/mine.js';
import { diary } from '../data/diary.js';
import { progress, wantsToday } from '../domain/goals.js';
import { days as energyDays, only } from '../domain/energy.js';
import { daysBetween } from '../kernel/time.js';
import { say } from './words.js';

/** The fitted ones, and those of them that have said this. */
const fitted = (...kinds) => ofKind(...kinds).filter((d) => d.status === 'in_use');
const said = (list, key) => list.filter((d) => known(stateOf(d.id)?.[key]) && stateOf(d.id).online !== false);
const none = { text: 'Nothing fitted yet', state: 'planned' }; const unknown = { text: NOT_KNOWN };

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const ready = (fn) => () => { if (!home.value) return { text: 'Starting' }; if (caught.value < 1) return { text: 'Catching up with the week' }; return fn(home.value); };
export const wanted = () => oneEach(rows('basket').filter((b) => onList(b, today())));
export const roundFor = (minutes, who) => (home.value ? planRound({ chores: rows('chores').filter((c) => c.status === 'active'), logs: rows('chore_logs'), today: today(), minutes, who, building: home.value.building }) : null);

export const lines = {
  climate: ready(() => { const all = fitted('radiator'); if (!all.length) return none; const r = said(all, 'temp'); if (!r.length) return unknown; const on = r.filter(activeNow).length; const mean = r.reduce((a, d) => a + stateOf(d.id).temp, 0) / r.length; const heat = on ? `, ${on} of ${all.length} radiators on` : said(all, 'heating').length === all.length ? ', heating off' : ''; return { text: `${mean.toFixed(1)}\u00b0 indoors${heat}` }; }),
  lights: ready(() => { const all = fitted('ceiling_light', 'lamp', 'strip_light', 'outdoor_light'); if (!all.length) return none; const l = all.filter(activeNow); const quiet = all.length - said(all, 'on').length; if (!l.length) return quiet === all.length ? unknown : { text: quiet ? `None on that is known, ${quiet} not known` : 'All off' }; const rooms = [...new Set(l.map((d) => d.room ?? 'outside'))]; return { text: `${l.length} on: ${rooms.slice(0, 2).map(roomName).join(', ')}${rooms.length > 2 ? ` and ${rooms.length - 2} more` : ''}` }; }),
  energy: ready((h) => { void beat.value; const m = fitted('elec_meter')[0]; if (!m) return none; const w = stateOf(m.id).watts; const read = h.house.history.daily('kwh').has(today()); if (!known(w) && !read) return unknown; const d = energyDays(h.house.history, h.tariff, today(), 1)[0]; return { text: [known(w) && `${say.watts(w)} now`, read && `${say.pounds(d.total)} today${only(Object.keys(d.cost))}`].filter(Boolean).join(', ') }; }),
  appliances: ready(() => { const all = fitted('washer', 'dishwasher', 'oven', 'vacuum', 'coffee'); if (!all.length) return none; const r = all.filter(activeNow); const s = r[0] && stateOf(r[0].id); if (!r.length && all.every((d) => activity(d, stateOf(d.id)) === null)) return unknown; return { text: r.length ? `${r[0].name}${s.minutesLeft ? `, ${Math.ceil(s.minutesLeft)} min left` : ' on'}${r.length > 1 ? `, and ${r.length - 1} more` : ''}` : 'Nothing running' }; }),
  network: ready(() => { const r = fitted('router')[0]; if (!r) return none; const s = stateOf(r.id); if (s.online === false) return { text: 'Router not answering', state: 'attention' }; if (s.up === false) return { text: 'Internet down', state: 'attention' }; void beat.value; return s.up ? { text: ['Up', known(s.down) && `${s.down.toFixed(0)} Mb/s in use`, known(s.latency) && `${Math.round(s.latency)} ms`].filter(Boolean).join(', ') } : unknown; }),
  security: ready(() => { const t = troubles().find((x) => x.level === 'alarm'); if (t) return { text: t.title, state: 'attention' }; const all = fitted('contact', 'lock'); if (!all.length) return none; const open = fitted('contact').filter(activeNow); const un = fitted('lock').filter(activeNow); const sure = said(fitted('contact'), 'open').length + said(fitted('lock'), 'locked').length; return { text: un.length ? `${un[0].name} unlocked` : open.length ? `${open[0].name} open` : sure === all.length ? 'Locked, all shut' : sure ? `Not known: ${all.length - sure} of ${all.length} locks and doors` : NOT_KNOWN }; }),
  sound: ready(() => { const all = fitted('speaker', 'tv'); if (!all.length) return none; const p = all.filter(activeNow); const s = p[0] && stateOf(p[0].id); if (!p.length && all.every((d) => activity(d, stateOf(d.id)) === null)) return unknown; return { text: p.length ? `${s.title && s.playing ? s.title : p[0].name}, ${roomName(p[0].room)}` : 'Quiet' }; }),
  automations: ready((h) => { const on = h.house.rules.filter((r) => r.enabled).length; return { text: `${on} on, ${h.house.rules.length - on} waiting` }; }),
  shopping: () => { const n = wanted().length; const soon = likely({ products: rows('products'), basket: rows('basket'), today: today(), within: 3 }).length; return { text: n ? `${plural(n, 'thing')}${cost(wanted(), rows('products')) > 0 ? `, about ${say.pounds(cost(wanted(), rows('products')))}` : ''}${soon ? `. ${soon} running low` : ''}` : soon ? `${plural(soon, 'thing')} running low` : 'Nothing needed', n }; },
  recipes: () => { const m = rows('meals').find((x) => x.on_date === today() && x.status !== 'dropped'); const r = m && rows('recipes').find((x) => x.id === m.recipe_id); return { text: r ? `Tonight: ${r.name}` : 'Nothing planned tonight' }; },
  chores: () => { const due = rows('chores').filter((c) => c.kind !== 'admin' && need(c, rows('chore_logs'), today()) >= 1).length; return { text: due ? `${due} worth doing` : 'Nothing pressing', n: 0 }; },
  calendar: () => { void minute.value; const e = nextEvent(diary(), now()); return { text: e ? `${e.title}, ${say.when(e.starts_at)}` : 'Nothing ahead' }; },
  occasions: () => { const o = occasions({ people: rows('people'), occasions: rows('occasions'), today: today() })[0]; return { text: o ? `${o.title}, ${say.inDays(o.days)}` : 'None recorded' }; },
  people: () => { const all = rows('people').filter((p) => p.status !== 'closed'); const trades = all.filter((p) => p.trade).length; return { text: `${plural(all.length - trades, 'person', 'people')}${trades ? `, ${plural(trades, 'trade')}` : ''}` }; },
  moving: () => { const m = movingIn(); return { text: m ? `${m.group}: ${m.known} of ${m.of} known` : null }; },
  goals: () => { if (shared()) return { text: 'Not shown here' }; const g = goals().filter((x) => x.status === 'active'); const w = wantsToday(g, rows('goal_logs'), today()); const p = g.map((x) => ({ x, p: progress(x, rows('goal_logs'), today()) })); const week = p.filter((i) => i.x.kind === 'weekly' && !i.p.soon); const full = week.filter((i) => i.p.done).length; const over = p.filter((i) => ['once', 'count', 'measure'].includes(i.x.kind) && i.p.done).length; return { text: !g.length ? 'None yet' : [week.length ? `${full} of ${week.length} weekly ones full` : `${g.length - over} on the go`, over && `${over} finished`, w.length && `today: ${w[0].goal.title.toLowerCase()}`].filter(Boolean).join(', ') }; },
  notes: () => { if (shared()) return { text: 'Not shown here' }; const n = rows('inbox').filter((x) => x.status === 'open').length; return { text: n ? `${plural(n, 'note')} waiting` : 'Nothing waiting' }; },
  records: () => { const soon = rows('records').filter((r) => r.status === 'active' && r.ends_on && daysBetween(today(), r.ends_on) <= 45).sort((a, b) => (a.ends_on < b.ends_on ? -1 : 1))[0]; return { text: soon ? `${soon.title} ends ${say.inDays(daysBetween(today(), soon.ends_on))}` : 'Nothing expiring' }; },
  bills: () => { if (shared()) return { text: 'Not shown here' }; const c = coming(bills(), today(), 14)[0]; const t = splitTotals(bills(), today()); const sum = [t.sure.n && `${say.pounds(t.sure.month)} a month`, t.unsure.n && `${say.pounds(t.unsure.month)} ${t.sure.n ? 'more' : 'a month'}, not confirmed`].filter(Boolean).join(', '); return { text: `${sum || 'None yet'}${c ? `. Next: ${c.bill.name}, ${say.inDays(c.days)}` : ''}` }; },
};
