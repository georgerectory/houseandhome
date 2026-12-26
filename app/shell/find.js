// find.js - one box. It finds anything, switches what it finds, and
// takes down whatever is typed: shopping, a date, a job, or a thought.
import { html, signal, useState, useMemo } from '../vendor/ui.js';
import { Sheet, Seek, Schedule, Row, Button, say as toast } from '../ui/kit.js';
import { KIND_ICON } from '../ui/icons.js';
import { MODULES, SYSTEM } from './registry.js';
import { go } from './router.js';
import { say } from './words.js';
import { rows, add, today } from '../data/store.js';
import { usePlans } from '../data/plans.js';
import { goals, shared } from '../data/mine.js';
import { jobsOf } from '../home/plans/plan.js';
import { now } from '../data/now.js';
import { me } from '../data/session.js';
import { home, roomName, stateOf } from '../home/runtime.js';
import { open } from '../home/control.js';
import { Flick, flicks } from '../home/ready.js';
import { describe } from '../kernel/capabilities.js';
import { read, sayRead } from '../domain/capture.js';
import { timesOf } from '../domain/when.js';
import { onList } from '../domain/shopping.js';
import { want } from '../home/acts.js';
import { local } from '../kernel/time.js';

export const finding = signal(false);
const shut = () => { finding.value = false; };

/** Put away what was typed. Returns what to say, and how to undo it. */
export function keep(r) {
  const by = me.value?.id ?? null;
  if (r.items) { const n = want(r.items.map((x) => ({ product_id: x.product?.id ?? null, label: x.label, quantity: x.quantity, aisle: x.product?.aisle ?? 'Other' }))); return n ? null : { text: 'All on the list already' }; }
  if (r.kind === 'basket') { const have = r.product && rows('basket').find((b) => onList(b, today()) && b.product_id === r.product.id); if (have) return { text: `${r.label} is already on the list` }; const d = add('basket', { product_id: r.product?.id ?? null, label: r.label, quantity: r.quantity, aisle: r.product?.aisle ?? 'Other', added_by: by }); return { text: `${r.label} added to shopping`, undo: d.undo }; }
  if (r.kind === 'event') { const d = add('events', { title: r.title, ...timesOf(r), people: by ? [by] : [] }); return { text: `${r.title}, ${say.near(r.key)}`, undo: d.undo }; }
  if (r.kind === 'chore') { const d = add('chores', { title: r.title, every_days: r.every_days ?? 7 }); return { text: `${r.title} added to jobs`, undo: d.undo }; }
  const d = add('inbox', { text: r.text, by }); return { text: 'Kept for Claude', undo: d.undo };
}

function index(plans, road) {
  const h = home.value; const out = [];
  for (const m of [...MODULES, SYSTEM]) out.push({ key: `m-${m.id}`, title: m.title, sub: null, icon: m.icon, href: `#/${m.id}`, words: `${m.title} ${m.about}`, boost: 3 });
  for (const s of h?.house.scenes ?? []) out.push({ key: `s-${s.id}`, title: s.name, sub: 'Scene', icon: 'scenes', run: 'scene', id: s.id, words: `${s.name} scene`, boost: 2 });
  for (const r of h?.building.rooms ?? []) out.push({ key: `r-${r.id}`, title: r.name, sub: 'Room', icon: 'door', href: `#/house?room=${r.id}`, words: `${r.name} room`, boost: 2 });
  for (const d of h?.house.devices ?? []) out.push({ key: `d-${d.id}`, title: d.name, device: d, icon: KIND_ICON[d.kind] ?? 'info', words: `${d.name} ${roomName(d.room)} ${d.kind.replace('_', ' ')}`, boost: d.status === 'in_use' ? 1 : 0 });
  for (const r of rows('recipes')) if (r.status === 'active') out.push({ key: `c-${r.id}`, title: r.name, sub: 'Recipe', icon: 'recipes', href: `#/recipes/${r.id}`, words: `${r.name} ${r.tags.join(' ')} ${r.ingredients.map((i) => i.label).join(' ')}`, boost: 1 });
  for (const p of rows('people')) if (p.status === 'active') out.push({ key: `p-${p.id}`, title: p.name, sub: p.relation ?? 'Household', icon: 'people', href: `#/people/${p.id}`, words: `${p.name} ${p.relation ?? ''}`, boost: 1 });
  for (const c of rows('chores')) if (c.status === 'active') out.push({ key: `j-${c.id}`, title: c.title, sub: 'Job', icon: 'chores', href: `#/chores?job=${c.id}`, words: c.title, boost: 0 });
  for (const e of rows('events')) if (e.status === 'planned' && e.starts_at > now()) out.push({ key: `e-${e.id}`, title: e.title, sub: say.when(e.starts_at), icon: 'calendar', href: `#/calendar?event=${encodeURIComponent(e.id)}`, words: `${e.title} ${e.location ?? ''}`, boost: 0 });
  for (const r of rows('records')) if (r.status === 'active') out.push({ key: `k-${r.id}`, title: r.title, sub: r.kind, icon: 'records', href: `#/records/${r.id}`, words: `${r.title} ${r.kind} ${r.notes ?? ''}`, boost: 0 });
  for (const r of h?.house.rules ?? []) out.push({ key: `a-${r.id}`, title: r.name, sub: 'Automation', icon: 'automations', href: `#/automations?rule=${encodeURIComponent(r.id)}`, words: `${r.name} automation`, boost: 0 });
  // Money, goals and plans are for the people who live here, not a wall panel.
  if (!shared()) {
    for (const g of goals()) if (g.status === 'active') out.push({ key: `g-${g.id}`, title: g.title, sub: 'Goal', icon: 'goals', href: `#/goals/${g.id}`, words: `${g.title} goal`, boost: 0 });
    for (const b of rows('bills')) if (b.is_active !== false) out.push({ key: `b-${b.id}`, title: b.name, sub: 'Bill', icon: 'bills', href: '#/bills', words: `${b.name} ${b.provider ?? ''} ${b.category ?? ''} bill`, boost: 0 });
    for (const l of rows('logins')) if (l.status === 'active') out.push({ key: `l-${l.id}`, title: l.service, sub: 'Login', icon: 'key', href: `#/records/${l.id}`, words: `${l.service} ${l.category ?? ''} login`, boost: 0 });
    const w = plans ? jobsOf(plans.items) : null;
    for (const i of w ? [...w.live, ...w.parked] : []) out.push({ key: `w-${i.id}`, title: i.title, sub: ['Project', i.room_name].filter(Boolean).join(', '), icon: 'projects', href: `#/projects/${i.id}`, words: `${i.title} ${i.room_name ?? ''} ${i.trade ?? ''}`, boost: 0 });
    for (const i of plans?.items ?? []) if (i.kind === 'purchase' && !['done', 'dropped'].includes(i.status)) out.push({ key: `y-${i.id}`, title: i.title, sub: 'To buy for the work', icon: 'buying', href: `#/buying/${i.id}`, words: `${i.title} ${i.room_name ?? ''}`, boost: 0 });
    for (const m of plans?.theme_book ?? []) if (!['rejected', 'retired'].includes(m.status)) out.push({ key: `m-${m.id}`, title: m.name ?? m.title, sub: 'Material', icon: 'materials', href: `#/materials/${m.id}`, words: `${m.name ?? m.title} ${m.room_name ?? ''} material`, boost: 0 });
    for (const r of road?.register ?? []) out.push({ key: `r-${r.id}`, title: r.name, sub: `House we looked at, ${r.code}`, icon: 'road', href: `#/road/${r.code}`, words: `${r.name} ${r.code} ${r.address ?? ''}`, boost: 0 });
    for (const s of plans?.document_sections ?? []) out.push({ key: `h-${s.id}`, title: s.title, sub: 'Handbook', icon: 'handbook', href: `#/handbook/${s.id}`, words: `${s.title} ${s.lede ?? ''}`, boost: -1 });
  }
  return out;
}
export function search(q, list) {
  const w = q.toLowerCase().split(/\s+/).filter(Boolean); if (!w.length) return [];
  return list.map((x) => { const t = x.title.toLowerCase(); const hay = x.words.toLowerCase(); if (!w.every((k) => hay.includes(k))) return null; return { x, s: x.boost + (t.startsWith(w[0]) ? 6 : 0) + (w.every((k) => t.includes(k)) ? 5 : 0) + (w.every((k) => new RegExp(`\\b${k.replace(/[^\w]/g, '')}`).test(hay)) ? 2 : 0) }; }).filter(Boolean).sort((a, b) => b.s - a.s || a.x.title.localeCompare(b.x.title)).slice(0, 24).map((y) => y.x);
}

function Hit({ x }) {
  if (x.device) { const d = x.device; const off = d.status !== 'in_use'; return html`<${Row} icon=${x.icon} title=${x.title} off=${off} sub=${off ? 'Not fitted' : describe(d, stateOf(d.id))} onOpen=${() => { shut(); open(d.id); }} end=${flicks(d) && html`<${Flick} d=${d} />`} />`; }
  if (x.run === 'scene') return html`<${Row} icon=${x.icon} title=${x.title} sub=${x.sub} onOpen=${() => { shut(); import('../home/control.js').then((c) => c.scene(x.id)); }} />`;
  return html`<${Row} icon=${x.icon} title=${x.title} sub=${x.sub} onOpen=${() => { shut(); go(x.href.slice(1)); }} />`;
}

export function Finder() {
  const [q, setQ] = useState(''); const { data } = usePlans(shared() ? null : 'house'); const { data: road } = usePlans(shared() ? null : 'road'); const list = useMemo(() => index(data, road), [home.value, data, road]); const hits = search(q, list);
  const typed = q.trim() ? read(q, { products: rows('products'), today: today(), at: local(now()).minutes }) : null; const clear = typed && typed.kind !== 'inbox';
  const put = () => { if (!typed) return; const r = keep(typed); if (r) toast(r.text, { undo: r.undo }); setQ(''); };
  const enter = (e) => { e.preventDefault(); if (clear || !hits.length) put(); else { const x = hits[0]; shut(); if (x.device) open(x.device.id); else if (x.href) go(x.href.slice(1)); } };
  const icon = typed && { basket: 'shopping', event: 'calendar', chore: 'chores', inbox: 'mail' }[typed.kind];
  const line = typed && html`<${Row} icon=${icon} title=${sayRead(typed, (r) => `${say.near(r.key)}${r.minutes === null ? '' : ` ${String(Math.floor(r.minutes / 60)).padStart(2, '0')}:${String(r.minutes % 60).padStart(2, '0')}`}`)} sub=${typed.kind === 'inbox' ? typed.text : null} end=${html`<${Button} small kind=${clear ? 'main' : null} icon="plus" onClick=${put}>Add<//>`} />`;
  return html`<${Sheet} title="Find or add" onClose=${shut} wide><form onSubmit=${enter} role="search"><${Seek} value=${q} onInput=${setQ} label="Find or add anything" placeholder="Milk, dentist Tuesday 3pm, hall light" autofocus /></form>
    ${q.trim() ? html`<${Schedule} label="Results">${clear && line}${hits.map((x) => html`<${Hit} key=${x.key} x=${x} />`)}${!clear && line}${!shared() && html`<${Row} icon="search" title=${`Everything we know about "${q.trim()}"`} onOpen=${() => { shut(); go(`/known?q=${encodeURIComponent(q.trim())}`); }} />`}<//>` : html`<${Schedule} label="Open">${[...MODULES, SYSTEM].map((m) => html`<${Hit} key=${m.id} x=${{ title: m.title, icon: m.icon, href: `#/${m.id}` }} />`)}<//>`}<//>`;
}
