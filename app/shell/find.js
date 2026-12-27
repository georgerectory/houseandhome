// find.js - one box. It finds anything, switches what it finds, and
// takes down whatever is typed: shopping, a date, a job, or a thought.
import { html, signal, useState, useMemo, useRef } from '../vendor/ui.js';
import { Sheet, Seek, Schedule, Row, Button, Icon, say as toast } from '../ui/kit.js';
import { KIND_ICON } from '../ui/icons.js';
import { MODULES, PLACES, SYSTEM } from './registry.js';
import { go, link } from './router.js';
import { say, RECORD } from './words.js';
import { search, plainly, onlyDay } from './match.js';
import { theme, setTheme } from './theme.js';
import { rows, add, patch, today } from '../data/store.js';
import { usePlans } from '../data/plans.js';
import { bills, gifts, goals, payments, shared, viewer } from '../data/mine.js';
import { EditSheet } from '../home/edit.js';
import { diary } from '../data/diary.js';
import { jobsOf } from '../home/plans/plan.js';
import { now } from '../data/now.js';
import { me, members } from '../data/session.js';
import { home, roomName, stateOf, activeNow, caught, pretend, unlinked } from '../home/runtime.js';
import { open, sendAll, scene } from '../home/control.js';
import { Flick, flicks } from '../home/ready.js';
import { describe, KINDS } from '../kernel/capabilities.js';
import { read, sayRead } from '../domain/capture.js';
import { timesOf } from '../domain/when.js';
import { onList } from '../domain/shopping.js';
import { occasions, onDay } from '../domain/dates.js';
import { want } from '../home/acts.js';
import { local } from '../kernel/time.js';

/** What is still to come. Something that comes round is found once, on its next day. */
const upcoming = () => { const seen = new Set(); return diary().filter((e) => ['planned', 'confirmed'].includes(e.status) && (e.ends_at ?? e.starts_at) > now()).sort((a, b) => a.starts_at - b.starts_at).filter((e) => !e.series || (!seen.has(e.series) && seen.add(e.series))); };
export const finding = signal(false);
const shut = () => { finding.value = false; };

/** What was typed is better looked at before it is written down: a meter
 *  that has gone backwards, or a present nobody can be sure is hidden. */
const unsure = (r) => (r.kind === 'readings' && r.low !== null) || (r.kind === 'spend' && r.row.category === 'presents' && !(viewer() && members.value.length === 2));
/** Put away what was typed. Returns what to say, and how to undo it. */
export function keep(r) {
  const by = me.value?.id ?? null;
  if (r.items) { const n = want(r.items.map((x) => ({ product_id: x.product?.id ?? null, label: x.label, quantity: x.quantity, aisle: x.product?.aisle ?? 'Other' }))); return n ? null : { text: 'All on the list already' }; }
  if (r.kind === 'basket') { const have = r.product && rows('basket').find((b) => onList(b, today()) && b.product_id === r.product.id); if (have) return { text: `${r.label} is already on the list` }; const d = add('basket', { product_id: r.product?.id ?? null, label: r.label, quantity: r.quantity, aisle: r.product?.aisle ?? 'Other', added_by: by }); return { text: `${r.label} added to shopping`, undo: d.undo }; }
  if (r.kind === 'event') { const d = add('events', { title: r.title, ...timesOf(r), people: by ? [by] : [] }); return { text: `${r.title}, ${say.near(r.key)}`, undo: d.undo }; }
  if (r.kind === 'birthday') { const have = rows('people').filter((p) => p.status !== 'closed' && [p.name.toLowerCase(), p.name.toLowerCase().split(' ')[0]].includes(r.name.toLowerCase())); const words = `${r.name}'s birthday, ${say.day(r.birthday).replace(/^\w+ | \d{4}$/g, '')}`; const d = have.length === 1 ? patch('people', have[0].id, { birthday: r.birthday }) : add('people', { name: r.name, initials: r.name[0].toUpperCase(), birthday: r.birthday }); return { text: words, undo: d.undo }; }
  if (r.kind === 'spend') { const other = r.row.category === 'presents' ? members.value.find((m) => m.id !== viewer())?.id : null; const d = add('spend', { ...r.row, source: 'typed', ...(other ? { hidden_from: other } : {}) }); return { text: `${say.pounds(r.row.amount, true)}, ${r.row.what}${other ? `, kept from ${members.value.find((m) => m.id === other).name}` : ''}`, undo: d.undo }; }
  if (r.kind === 'readings') { const d = add('readings', r.row); return { text: 'Reading written down', undo: d.undo }; }
  if (r.kind === 'chore') { const d = add('chores', { title: r.title, every_days: r.every_days ?? 7 }); return { text: `${r.title} added to jobs`, undo: d.undo }; }
  const d = add('inbox', { text: r.text, by }); return { text: 'Kept for Claude', undo: d.undo };
}

const LIGHTS = ['ceiling_light', 'lamp', 'strip_light', 'outdoor_light'];
/** The things that can be done from here, beside the things to be found. */
function deeds() {
  const day = theme.value === 'light'; const out = [{ key: 'x-colours', title: day ? 'Use dark colours' : 'Use light colours', sub: 'This device', icon: 'contrast', act: () => setTheme(day ? 'dark' : 'light'), words: 'dark light mode colours night day theme', boost: 4 }];
  const on = home.value && caught.value >= 1 && !pretend.value ? home.value.house.devices.filter((d) => LIGHTS.includes(d.kind) && activeNow(d)) : [];
  if (on.length) out.push({ key: 'x-lights', title: 'Turn the lights off', sub: `${on.length} on now`, icon: 'lights', act: () => sendAll(on.map((d) => ({ id: d.id, settings: { on: false } })), 'Lights off'), words: 'turn all the lights off lamps', boost: 8 }); return out;
}
/** Who has been paid, once each: the last time, and how often. */
function paid() { const by = new Map(); for (const s of payments()) { const k = s.what?.trim().toLowerCase(); if (!k) continue; const has = by.get(k); by.set(k, { last: !has || s.on_date > has.last.on_date ? s : has.last, n: (has?.n ?? 0) + 1 }); } return [...by.values()]; }
/** What the search is made from, so that it is made again when any of it
 *  changes: something added while the box is open is found at once. */
const FROM = ['recipes', 'people', 'chores', 'events', 'records', 'occasions', 'products', 'gifts', 'inbox', 'goals', 'bills', 'logins', 'spend'];

function index(plans, road, hunt) {
  const h = home.value; const out = deeds();
  for (const m of [...MODULES, SYSTEM]) out.push({ key: `m-${m.id}`, title: m.title, sub: PLACES.find((p) => p.id === m.place)?.title ?? null, icon: m.icon, href: `#/${m.id}`, words: m.about, boost: 3 });
  out.push({ key: 'x-wrong', title: 'If something goes wrong', sub: 'Water, gas, electricity and who to ring', icon: 'alert', href: '#/moving/emergency', words: 'emergency leak flood smell gas power cut fire stopcock stop tap lever fuse board 105 999 help burst pipe', boost: 2 });
  for (const s of h?.house.scenes ?? []) out.push({ key: `s-${s.id}`, title: s.name, sub: 'Scene', icon: 'scenes', act: () => scene(s.id), words: 'scene', boost: 2 });
  for (const r of h?.building.rooms ?? []) out.push({ key: `r-${r.id}`, title: r.name, sub: 'Room', icon: 'door', href: `#/house?room=${r.id}`, words: `${r.name} room`, boost: 2 });
  for (const d of h?.house.devices ?? []) out.push({ key: `d-${d.id}`, title: d.name, device: d, icon: KIND_ICON[d.kind] ?? 'info', words: `${roomName(d.room)} ${KINDS[d.kind]?.label ?? d.kind.replaceAll('_', ' ')}`, boost: d.status === 'in_use' ? 1 : 0 });
  for (const r of rows('recipes')) if (r.status === 'active') out.push({ key: `c-${r.id}`, title: r.name, sub: 'Recipe', icon: 'recipes', href: `#/recipes/${r.id}`, words: `${r.name} ${r.tags.join(' ')} ${r.ingredients.map((i) => i.label).join(' ')}`, boost: 1 });
  for (const p of rows('people')) if (p.status === 'active') out.push({ key: `p-${p.id}`, title: p.name, sub: p.relation ?? 'Household', icon: 'people', href: `#/people/${p.id}`, words: `${p.name} ${p.relation ?? ''}`, boost: 1 });
  for (const c of rows('chores')) if (c.status === 'active') out.push({ key: `j-${c.id}`, title: c.title, sub: 'Job', icon: 'chores', href: `#/chores?job=${c.id}`, words: 'job chore', boost: 0 });
  for (const e of upcoming()) out.push({ key: `e-${e.id}`, title: e.title, sub: cap(say.when(e.starts_at)), icon: 'calendar', href: `#/calendar?event=${encodeURIComponent(e.id)}`, words: `${e.location ?? ''} calendar`, boost: 0, sort: 'date' });
  for (const r of rows('records')) if (r.status === 'active') out.push({ key: `k-${r.id}`, title: r.title, sub: RECORD[r.kind] ?? 'Record', icon: 'records', href: `#/records/${r.id}`, words: `${RECORD[r.kind] ?? r.kind} ${r.notes ?? ''}`, boost: 0, sort: r.kind === 'where' ? 'place' : null });
  for (const r of h?.house.rules ?? []) out.push({ key: `a-${r.id}`, title: r.name, sub: 'Automation', icon: 'automations', href: `#/automations?rule=${encodeURIComponent(r.id)}`, words: `${r.name} automation`, boost: 0 });
  for (const o of occasions({ people: rows('people'), occasions: rows('occasions'), today: today() })) out.push({ key: `o-${o.key}`, title: o.title, sub: `${say.date(o.on)}, ${say.inDays(o.days)}`, icon: 'occasions', href: link('occasions', o.key), words: 'birthday present card', boost: 0, sort: 'date' });
  for (const p of rows('products')) if (p.status !== 'closed') out.push({ key: `u-${p.id}`, title: p.name, sub: [p.shop, p.typical_price !== null && say.pounds(p.typical_price, true)].filter(Boolean).join(', ') || 'Bought often', icon: 'shopping', href: `#/shopping?item=${encodeURIComponent(p.id)}`, words: `${p.name} ${p.aisle ?? ''} ${p.shop ?? ''} price`, boost: -1 });
  // Money, goals and plans are for the people who live here, not a wall panel.
  if (!shared()) {
    for (const g of gifts()) if (g.status === 'active') { const p = rows('people').find((x) => x.id === g.person_id); const o = p && occasions({ people: [p], occasions: [], today: today() })[0]; out.push({ key: `t-${g.id}`, title: g.idea, sub: p ? `Present for ${p.name}` : 'Present', icon: 'occasions', href: o ? link('occasions', o.key) : '#/occasions', words: `${g.idea} ${p?.name ?? ''} present gift`, boost: 0 }); }
    for (const x of rows('inbox')) if (x.status === 'open') out.push({ key: `n-${x.id}`, title: x.text, sub: 'Kept for Claude', icon: 'mail', href: `#/notes?note=${encodeURIComponent(x.id)}`, words: x.text, boost: -1 });
    for (const g of goals()) if (g.status === 'active') out.push({ key: `g-${g.id}`, title: g.title, sub: 'Goal', icon: 'goals', href: `#/goals/${g.id}`, words: `${g.title} goal`, boost: 0 });
    for (const b of bills()) if (b.is_active !== false) out.push({ key: `b-${b.id}`, title: b.name, sub: 'Bill', icon: 'bills', href: `#/bills/${b.id}`, words: `${b.name} ${b.provider ?? ''} ${b.category ?? ''} bill`, boost: 0 });
    for (const { last: s, n } of paid()) out.push({ key: `pay-${s.id}`, title: s.what, sub: `Paid ${say.pounds(s.amount, true)} on ${say.date(s.on_date)}${n > 1 ? `, and ${n - 1} ${n === 2 ? 'time' : 'times'} before` : ''}`, icon: 'card', href: link('data', 'payments', s.id), words: `${s.shop ?? ''} payment paid spent`, boost: -1 });
    for (const l of rows('logins')) if (l.status === 'active') out.push({ key: `l-${l.id}`, title: l.service, sub: 'Login', icon: 'key', href: `#/records/${l.id}`, words: `${l.service} ${l.category ?? ''} login password ${/wi-?fi|broadband|router/i.test(`${l.service} ${l.category ?? ''}`) ? 'wifi wi-fi internet' : ''}`, boost: 0 });
    const w = plans ? jobsOf(plans.items) : null;
    for (const i of w ? [...w.live, ...w.parked] : []) out.push({ key: `w-${i.id}`, title: i.title, sub: ['Project', i.room_name].filter(Boolean).join(', '), icon: 'projects', href: `#/projects/${i.id}`, words: `${i.title} ${i.room_name ?? ''} ${i.trade ?? ''}`, boost: 0 });
    for (const i of plans?.items ?? []) if (i.kind === 'purchase' && !['done', 'dropped'].includes(i.status)) out.push({ key: `y-${i.id}`, title: i.title, sub: 'To buy for the work', icon: 'buying', href: `#/buying/${i.id}`, words: `${i.title} ${i.room_name ?? ''}`, boost: 0 });
    for (const m of plans?.theme_book ?? []) if (!['rejected', 'retired'].includes(m.status)) out.push({ key: `m-${m.id}`, title: m.name ?? m.title, sub: 'Material', icon: 'materials', href: `#/materials/${m.id}`, words: `${m.name ?? m.title} ${m.room_name ?? ''} material`, boost: 0 });
    for (const f of hunt?.mp_find_ledger ?? []) out.push({ key: `f-${f.id}`, title: f.title, sub: ['Second-hand', f.platform].filter(Boolean).join(', '), icon: 'marketplace', href: `#/market/${f.id}`, words: `${f.title} ${f.what_it_is ?? ''} ${f.location_text ?? ''} second-hand`, boost: -1 });
    for (const w of plans?.whats_next ?? []) if (w.on_date && w.source !== 'event') out.push({ key: `w8-${w.source}${w.id}`, title: w.title, sub: say.day(w.on_date), icon: 'calendar', href: '#/projects', words: `${w.title} ${w.description ?? ''}`, boost: -1 });
    for (const r of road?.register ?? []) out.push({ key: `r-${r.id}`, title: r.name, sub: `House we looked at, ${r.code}`, icon: 'road', href: `#/road/${r.code}`, words: `${r.name} ${r.code} ${r.address ?? ''}`, boost: 0 });
    for (const s of plans?.document_sections ?? []) out.push({ key: `h-${s.id}`, title: s.title, sub: 'Handbook', icon: 'handbook', href: `#/handbook/${s.id}`, words: `${s.title} ${s.lede ?? ''}`, boost: -1 });
  }
  return out;
}
/** One thing found: a thing in the house, something to do, or a screen. */
function Hit({ x }) {
  if (x.device) { const d = x.device; const off = d.status !== 'in_use'; return html`<${Row} icon=${x.icon} title=${x.title} off=${off} sub=${off ? 'Not fitted' : describe(d, stateOf(d.id))} onOpen=${() => { shut(); open(d.id); }} end=${!unlinked.value && flicks(d) && html`<${Flick} d=${d} />`} />`; }
  return html`<${Row} icon=${x.icon} title=${x.title} sub=${x.sub} onOpen=${() => follow(x)} />`;
}
const follow = (x) => { shut(); if (x.device) open(x.device.id); else if (x.act) x.act(); else go(x.href.slice(1)); };
const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** What was typed, put where the person says it goes. */
const bare = (q) => cap(q.trim().replace(/\s+/g, ' ').replace(/^(buy|get|need|order|add)\s+(?=\S)/i, ''));
const PUT = [{ id: 'basket', label: 'Shopping', as: (q) => ({ kind: 'basket', product: null, label: bare(q), quantity: 1 }) }, { id: 'chore', label: 'Jobs', as: (q) => ({ kind: 'chore', title: cap(q.trim()), every_days: null }) }, { id: 'inbox', label: 'Kept for Claude', as: (q) => ({ kind: 'inbox', text: q.trim() }) }];
/** Every screen, by the place it is in, two across on a phone. */
const Screens = () => html`<div class="screens">${[...PLACES.map((p) => ({ id: p.id, title: p.title, list: MODULES.filter((m) => m.place === p.id) })), { id: 'more', title: 'And', list: [...MODULES.filter((m) => m.place === 'data'), SYSTEM] }].filter((g) => g.list.length).map((g) => html`<div key=${g.id}><h3>${g.title}</h3><ul>${g.list.map((m) => html`<li key=${m.id}><a href=${`#/${m.id}`} onClick=${shut}><${Icon} name=${m.icon} /><span>${m.title}</span></a></li>`)}</ul></div>`)}</div>`;

export function Finder() {
  const [q, setQ] = useState(''); const [form, look] = useState(null); const box = useRef(null); const { data } = usePlans(shared() ? null : 'house'); const { data: road } = usePlans(shared() ? null : 'road'); const { data: hunt } = usePlans(shared() ? null : 'market');
  const list = useMemo(() => index(data, road, hunt), [home.value, data, road, hunt, theme.value, ...FROM.map(rows)]);
  const heard = q.trim() ? read(q, { products: rows('products'), today: today(), at: local(now()).minutes, ...(shared() ? {} : { past: payments(), readings: rows('readings') }) }) : null; // Money and meters are for the people who live here, not a wall.
  const typed = shared() && ['spend', 'readings'].includes(heard?.kind) ? { kind: 'inbox', text: q.trim() } : heard; const day = onlyDay(typed, q) ? typed.key : null;
  const hits = day ? [{ key: 'day', title: say.day(day), sub: onDay(diary(), day).length ? 'Open the calendar' : 'Nothing in the calendar', icon: 'calendar', href: '#/calendar' }, ...list.filter((x) => x.key.startsWith('e-') && onDay(diary(), day).some((e) => `e-${e.id}` === x.key))] : search(q, list); const sure = plainly(typed, q, hits[0]);
  // A guess from one word goes under what already has that name.
  const guess = !sure && typed && typed.kind !== 'inbox' && !day; const line = (sure || guess) && html`<${Row} key="put" icon=${{ basket: 'shopping', event: 'calendar', chore: 'chores', birthday: 'occasions', spend: 'money', readings: 'energy' }[typed.kind]} title=${sayRead(typed, (r) => `${say.near(r.key).replace(/^To(day|morrow)/, 'to$1')}${r.minutes === null ? '' : ` ${String(Math.floor(r.minutes / 60)).padStart(2, '0')}:${String(r.minutes % 60).padStart(2, '0')}`}`)} end=${html`<${Button} small kind=${sure ? 'main' : null} icon="plus" onClick=${() => put(typed)}>Add<//>`} />`;
  const put = (r) => { if (unsure(r)) { look(r); return; } const done = keep(r); if (done) toast(done.text, { undo: done.undo }); setQ(''); box.current?.querySelector('input')?.focus(); };
  const enter = (e) => { e.preventDefault(); if (sure) put(typed); else if (hits.length) follow(hits[0]); else if (guess) put(typed); else box.current?.querySelector('.put button')?.focus(); };
  // Up and down go through what was found, and back to the box.
  const move = (e) => { if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return; const at = [box.current.querySelector('input'), ...box.current.querySelectorAll('.sched .row__open, .put button, .screens a')]; const i = at.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); at[Math.min(at.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus(); };
  if (form) return html`<${EditSheet} list=${form.kind} with=${form.row} onClose=${() => look(null)} onKept=${() => setQ('')} />`;
  const n = hits.length; const others = PUT.filter((p) => !(line && p.id === typed.kind));
  return html`<${Sheet} title="Find or add" onClose=${shut} wide><div class="find" ref=${box} onKeyDown=${move}><form onSubmit=${enter} role="search"><${Seek} value=${q} onInput=${setQ} label="Find or add anything" placeholder="Milk, dentist Tuesday 3pm, hall light" autofocus /></form>
    <p class="sr" role="status">${!q.trim() ? '' : sure ? 'Press Enter to add it' : n ? `${n} found` : 'Nothing found'}</p>
    ${!q.trim() ? html`<${Screens} />` : html`${!n && !line && html`<p class="find__none">Nothing here is called that.</p>`}${(n > 0 || line) && html`<${Schedule} label="Results">${sure && line}${hits.map((x) => html`<${Hit} key=${x.key} x=${x} />`)}${guess && line}<//>`}
      ${!day && html`<div class="put" role="group" aria-label="Write it down"><span>${line ? 'Or put it in' : `Put "${q.trim()}" in`}</span><div class="flow">${others.map((p) => html`<${Button} small key=${p.id} onClick=${() => put(p.as(q))}>${p.label}<//>`)}</div></div>`}
      ${!shared() && html`<${Schedule}><${Row} icon="search" title=${`Everything we know about "${q.trim()}"`} onOpen=${() => { shut(); go(`/known?q=${encodeURIComponent(q.trim())}`); }} /><//>`}`}</div><//>`;
}
