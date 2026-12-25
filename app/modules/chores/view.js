// Jobs: so many minutes, the shortest way round, and a tick at a time.
import { html, useEffect, useMemo, useRef, useState } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, Segmented, Tick, Who, styles, say as toast } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { rows, close, today } from '../../data/store.js';
import { members, person, me } from '../../data/session.js';
import { home } from '../../home/runtime.js';
import { doneToday } from '../../home/acts.js';
import { need, rhythm, RHYTHMS, roomsFor, roomNeed, shared } from '../../domain/chores.js';
import { walkGraph, purpose } from '../../kernel/places.js';
import { Drawing } from '../house/drawing.js';
import { bend, footsteps } from './route.js';
import { Plan } from './plan.js';
import { plan, going, keepRound, minutesLeft, part, TOGETHER } from './round.js';
import { done, undone, JobRow, JobSheet } from './job.js';

await styles(import.meta.url);
const LONG = [10, 20, 40]; const open = (id) => setQuery({ job: id });

/** A kitchen clock with the minutes there are left shaded in. */
function Dial({ minutes, of }) {
  const a = (minutes / 60) * Math.PI * 2; const x = 40 + Math.sin(a) * 30; const y = 40 - Math.cos(a) * 30;
  return html`<svg class="chores-dial" viewBox="0 0 80 80" role="img" aria-label=${`${minutes} minutes left`}>${minutes > 0 && minutes < 60 && html`<path class="chores-dial__left" d=${`M40 40V10A30 30 0 ${a > Math.PI ? 1 : 0} 1 ${x} ${y}Z`} />`}<circle cx="40" cy="40" r="36" /><g>${Array.from({ length: 12 }, (_, i) => html`<path key=${i} d="M40 4V${i % 3 ? 8 : 11}" transform=${`rotate(${i * 30} 40 40)`} />`)}</g>${of > 0 && html`<path class="chores-dial__hand" d="M40 40V12" transform=${`rotate(${minutes * 6} 40 40)`} />`}<circle class="chores-dial__pin" cx="40" cy="40" r="2.4" /></svg>`;
}

/** The same round on the house itself. The drawing takes a moment to be
 *  made, and is told the way once it can listen. */
function Around({ path, people, onRoom }) {
  const control = useRef(null); const [ready, set] = useState(false);
  useEffect(() => { if (ready) return undefined; const t = setInterval(() => { if (control.current) set(true); }, 120); return () => clearInterval(t); }, [ready]);
  return html`<${Drawing} layer="clean" control=${control} route=${ready ? path : null} people=${people} onRoom=${onRoom} />`;
}

/** The round in hand: planned afresh until the first tick, then kept. */
function useRound(q) {
  const h = home.value; const k = today(); const minutes = LONG.includes(+q.for) ? +q.for : 20; const who = members.value.some((m) => m.id === q.who) || (q.who === TOGETHER && members.value.length > 1) ? q.who : null; const id = `${k}|${minutes}|${who ?? ''}|${h?.name ?? ''}`; const chores = rows('chores'); const logs = rows('chore_logs'); const mine = going.value?.id === id ? going.value : null;
  const legs = useMemo(() => (mine || !h ? null : plan({ chores: chores.filter((c) => c.status === 'active'), logs, today: k, minutes, who, people: members.value, building: h.building })), [mine, h?.building, chores, logs, id]);
  return { id, minutes, who, legs: mine?.legs ?? legs ?? [], ticks: mine?.ticks ?? {} };
}

/** A job's minutes are said once, where it is met first, so that what is
 *  down the side adds up to what is at the top. */
const took = (l, j, c) => { const parts = l.stops.flatMap((s) => s.jobs).filter((x) => x.chore === j.chore); const i = parts.findIndex((x) => x.room === j.room); return parts.length === 1 ? `${c.minutes} min` : i === 0 ? `${c.minutes} min, ${parts.length} rooms` : `${i + 1} of ${parts.length}`; };

export default function Jobs({ route }) {
  const h = home.value; const q = route.query; const k = today(); const round = useRound(q); const chores = rows('chores').filter((c) => c.status === 'active'); const logs = rows('chore_logs'); const job = chores.find((c) => c.id === q.job); const byId = new Map(chores.map((c) => [c.id, c]));
  const putOff = (id) => logs.some((l) => l.chore_id === id && l.skipped && !l.undone && l.done_on === k); const isDone = (j) => !!round.ticks[part(j)] || !!doneToday({ id: j.chore }); const over = (j) => isDone(j) || putOff(j.chore) || !byId.has(j.chore);
  const legs = round.legs; const at = Math.max(0, legs.findIndex((l) => l.who === (q.leg ?? me.value?.id))); const leg = legs[at] ?? null; const left = leg ? minutesLeft(leg, chores, over) : 0; const todo = leg?.stops.filter((s) => !s.jobs.every(over)) ?? []; const sum = todo.map((s) => s.room).join();
  const trail = useMemo(() => {
    if (!h || !leg) return { path: null, people: [], stops: [] }; const graph = walkGraph(h.building); const elev = (id) => h.building.levels.find((l) => l.id === id)?.elevation ?? 0; const before = leg.stops.slice(0, leg.stops.indexOf(todo[0])).at(-1)?.room; const start = before ?? (h.building.rooms.find((r) => r.id === 'hall' || purpose(r) === 'hall') ?? h.building.rooms[0]).id;
    const stops = leg.stops.map((s, i) => ({ ...s, no: i + 1, over: !todo.includes(s), next: s === todo[0] })).filter((s) => s.room); const ahead = [...new Map(stops.filter((s) => !s.over).reverse().map((s) => [s.room, s])).values()];
    return { stops, path: todo.length ? bend(footsteps(todo, graph, start).path, h.building) : null, people: ahead.map((s) => ({ initials: String(s.no), x: s.x, y: s.y, h: elev(s.level) + 1.15, level: s.level })) };
  }, [h?.building, round.id, leg, sum]);

  // A tick in one room of three keeps its place; the last one is the job.
  const flip = (j, l) => {
    const c = byId.get(j.chore); const parts = l.stops.flatMap((s) => s.jobs).filter((x) => x.chore === j.chore); const on = isDone(j); const ticks = { ...round.ticks }; const keep = (t) => keepRound({ id: round.id, legs, ticks: t });
    if (on) { if (doneToday(c)) { for (const p of parts) ticks[part(p)] = true; delete ticks[part(j)]; keep(ticks); undone(c); } else { delete ticks[part(j)]; keep(ticks); } return; }
    ticks[part(j)] = true; const was = going.value; keep(ticks); if (!parts.every((p) => ticks[part(p)])) return;
    const d = done(c, l.who ?? me.value?.id ?? null, true); toast(`${c.title}: done`, { undo: () => { close('chore_logs', d.row.id); keepRound(was?.id === round.id ? was : { id: round.id, legs, ticks: {} }); } });
  };
  const solid = q.view === 'house'; const wants = useMemo(() => (h ? roomNeed(chores, logs, k, h.building) : {}), [h?.building, rows('chores'), logs, k]); const into = (hit) => { if (!hit?.room) return; setQuery({ by: 'room', room: hit.room }); document.getElementById('chores-all')?.scrollIntoView({ block: 'start' }); };
  const two = members.value.length > 1; const by = q.by === 'room' ? 'room' : 'often'; const room = h?.building.rooms.find((r) => r.id === q.room) ?? null;
  const groups = by === 'room' ? (h?.building.rooms ?? []).filter((r) => !room || r.id === room.id).map((r) => ({ id: r.id, label: r.name, list: chores.filter((c) => roomsFor(c, h.building).some((x) => x.id === r.id)) })).concat(room ? [] : [{ id: 'out', label: 'Outside and paperwork', list: chores.filter((c) => !c.rooms?.length || (h && !roomsFor(c, h.building).length)) }]) : RHYTHMS.map((r) => ({ id: r.id, label: r.label, list: chores.filter((c) => rhythm(c).id === r.id) }));
  const seen = room && by === 'room' ? groups[0]?.list ?? [] : chores; const due = seen.filter((c) => c.kind !== 'admin' && need(c, logs, k) >= 1).length; const share = two ? shared(rows('chores'), logs, members.value, k) : []; const total = share.reduce((a, s) => a + s.minutes, 0);
  return html`<${Page} title="Jobs"><div class="chores">
    <div class="chores-map"><div class="chores-ask"><${Dial} minutes=${left} of=${leg?.minutes ?? 0} /><div class="chores-ask__how"><${Segmented} label="How long" value=${round.minutes} onChange=${(n) => setQuery({ for: n })} options=${LONG.map((n) => ({ id: n, label: `${n} min` }))} />${two && html`<${Segmented} label="Who" value=${round.who ?? 'any'} onChange=${(w) => setQuery({ who: w === 'any' ? null : w, leg: null })} options=${[{ id: 'any', label: 'Either' }, ...members.value.map((m) => ({ id: m.id, label: m.name })), { id: TOGETHER, label: members.value.length === 2 ? 'Both' : 'All' }]} />`}</div></div>
      ${h && html`<div class="chores-draw">${solid ? html`<${Around} path=${trail.path} people=${trail.people} onRoom=${into} />` : html`<${Plan} building=${h.building} need=${wants} path=${trail.path} stops=${trail.stops} onRoom=${into} />`}<${Button} kind="quiet" icon=${solid ? 'plans' : 'house'} onClick=${() => setQuery({ view: solid ? null : 'house' })}>${solid ? 'Plan' : 'House'}<//></div>`}</div>
    <div class="chores-list">${!legs.length ? html`<p class="empty">${h ? 'Nothing needs doing.' : 'Drawing the house.'}</p>` : legs.map((l, i) => { const p = person(l.who); const mins = minutesLeft(l, chores, over); return html`<${Section} key=${i} title=${legs.length > 1 ? p.name : 'The round'} side=${legs.length > 1 && i !== at ? html`<${Button} small onClick=${() => setQuery({ leg: l.who })}>Show ${p.name}'s way<//>` : mins ? `${say.minutes(mins)} to do` : 'All done'}><ol class="chores-stops">${l.stops.map((s, n) => html`<li key=${`${s.room}${n}`} class="chores-stop" data-over=${s.jobs.every(over) ? '' : null} data-next=${i === at && s === todo[0] ? '' : null}><span class="chores-stop__n" aria-hidden="true">${n + 1}</span><div><h3>${s.name}</h3><${Schedule} label=${s.name}>${s.jobs.map((j) => { const c = byId.get(j.chore); if (!c) return null; const on = isDone(j); const off = !on && putOff(j.chore); const log = doneToday(c); const w = person(log ? log.done_by : c.assigned_to); return html`<${Row} key=${part(j)} done=${on} off=${off} lead=${html`<${Tick} on=${on} label=${`${c.title}, ${s.name}`} onChange=${() => flip(j, l)} />`} title=${c.title} sub=${off ? 'Another day' : null} onOpen=${() => open(c.id)} end=${html`${!on && !off && html`<small>${took(l, j, c)}</small>`}${w && html`<${Who} person=${w} />`}`} />`; })}<//></div></li>`)}</ol><//>`; })}
      ${left === 0 && leg && round.legs.length === 1 && going.value?.id === round.id && html`<div class="chores-again"><${Button} icon="chores" onClick=${() => keepRound(null)}>Another round<//></div>`}</div>
    <div class="chores-all"><${Section} id="chores-all" title=${room && by === 'room' ? room.name : 'All jobs'} side=${due ? `${due} worth doing` : 'Nothing pressing'}><div class="flow chores-by"><${Segmented} label="Sorted by" value=${by} onChange=${(v) => setQuery({ by: v === 'often' ? null : v, room: null })} options=${[{ id: 'often', label: 'How often' }, { id: 'room', label: 'Room' }]} />${room && by === 'room' && html`<${Button} kind="quiet" onClick=${() => setQuery({ room: null })}>Every room<//>`}</div>
      <div class="chores-groups">${groups.filter((g) => g.list.length).map((g) => html`<div class="chores-group" key=${g.id}><h3 class=${room && by === 'room' ? 'sr' : null}>${g.label}</h3><${Schedule} label=${g.label}>${[...g.list].sort((a, b) => need(b, logs, k) - need(a, logs, k)).map((c) => html`<${JobRow} key=${c.id} c=${c} />`)}<//></div>`)}</div><//></div>
    ${total > 0 && html`<div class="chores-between"><${Section} title="Between you" side="Last four weeks"><div class="chores-share" role="img" aria-label=${share.map((s) => `${s.person.name} ${say.minutes(s.minutes)}`).join(', ')}>${share.filter((s) => s.minutes).map((s) => html`<span key=${s.person.id} style=${{ '--w': s.minutes / total }}></span>`)}</div><div class="chores-share__who">${share.map((s) => html`<span key=${s.person.id}><${Who} person=${s.person} /> ${s.person.name} <b>${say.minutes(s.minutes)}</b></span>`)}</div><//></div>`}</div>
    ${job && html`<${JobSheet} key=${job.id} c=${job} onClose=${() => setQuery({ job: null })} />`}<//>`;
}
