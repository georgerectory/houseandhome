// map.js - the network drawn: the internet, the router, each way in, and
// every thing at the end of one. One nested list, set out down the page on
// a phone and from left to right on a wide screen, with the joining lines
// drawn behind it from where things came to stand.
import { html, computed, signal, useEffect, useLayoutEffect, useMemo, useRef, useState } from '../../vendor/ui.js';
import { Button, Icon, Row, Schedule, Section, say as tell } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { home, minute, roomName, stateOf } from '../../home/runtime.js';
import { open } from '../../home/control.js';
import { Mark, Path, Wire } from '../../home/path.js';
import { shared } from '../../data/mine.js';
import { KINDS } from '../../kernel/capabilities.js';
import { WAYS } from '../../domain/links.js';
import { sketch } from '../../scene/shapes.js';
import { inOrder } from '../house/common.js';
import { behindAll, boxes, groups, joined, litBy, nearest, needs, outages, shortName, seenAs, signalBars, tree, wayOf } from './sums.js';
import { aloud, headline, speed, things, trouble, under, why } from './words.js';
import { wires } from './wires.js';

const broad = matchMedia('(min-width: 1040px)'); export const wide = signal(broad.matches); broad.addEventListener('change', () => { wide.value = broad.matches; });
/** On a wide screen a way in with more than this starts shut. */
const MANY = 12;

const PIC = {
  internet: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.800 2.500 4.100 5.500 4.100 9s-1.300 6.500-4.100 9c-2.800-2.500-4.100-5.500-4.100-9S9.200 5.500 12 3zM4.500 7.300h15M4.500 16.700h15',
  cable: 'M6 4.500h12v9L15.500 16h-7L6 13.500zM9 4.500V8M12 4.500V8M15 4.500V8M12 16v5',
  wifi: 'M3.500 9.500a13 13 0 0 1 17 0M6.500 13a8.500 8.500 0 0 1 11 0M9.300 16.300a4.200 4.200 0 0 1 5.400 0M12 19.500h.01',
  mesh: 'M6 8.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM18.500 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM9 20.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM8.450 6.600l7.600 1.800M6.500 8.450l2 7.100M16.700 10.800l-5.800 5.500',
  unknown: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM9.700 9.700a2.400 2.400 0 1 1 3.500 2.100c-.8.400-1.200.9-1.200 1.700M12 16.300h.01',
};
const Pic = ({ of, kind }) => html`<svg class="network-pic" viewBox="0 0 24 24" aria-hidden="true"><path d=${kind ? sketch(kind) : PIC[of]} /></svg>`;
const picOf = (w) => (w.id === 'cable' ? 'cable' : ['zigbee', 'thread', 'bluetooth'].includes(w.by) ? 'mesh' : w.by === 'wifi' ? 'wifi' : 'unknown');
const mark = (t) => (t.is === 'ok' && t.look ? 'look' : t.is);
export const Bars = ({ db }) => html`<span class="network-bars" aria-hidden="true">${[1, 2, 3, 4].map((n) => html`<i key=${n} data-on=${n <= signalBars(db) ? '' : null} style=${{ '--n': n }}></i>`)}</span>`;

/** Measure where everything came to stand, and draw the lines to fit. */
function useWires(box, isWide, model) {
  const [drawn, set] = useState(null); const last = useRef('');
  const look = () => {
    const el = box.current; if (!el) return; const o = el.getBoundingClientRect(); const at = (e) => { const r = e.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; }; const one = (q) => el.querySelector(q);
    const posts = model.map((p) => { const pic = one(`[data-post="${CSS.escape(p.id)}"] .network-pic`); return pic && { id: p.id, box: at(pic), link: p.link, cut: p.cut, ways: p.ways.map((w) => { const li = one(`[data-way="${CSS.escape(w.id)}"]`); if (!li) return null; const said = [...li.querySelectorAll('.network-way__name, .network-way__words > small')].flatMap((e) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()]; }).concat([...li.querySelectorAll('.network-way__more')].map((e) => e.getBoundingClientRect())); return { id: w.id, by: w.by, link: w.link, cut: w.cut, box: at(li.querySelector('.network-pic')), foot: li.querySelector('[data-head]').getBoundingClientRect().bottom - o.top, end: Math.max(...said.map((r) => r.right)) - o.left, things: [...li.querySelectorAll('[data-at]')].map((e) => { const m = at(e.querySelector('.path-mark, .network-at')); return { id: e.dataset.at, under: e.dataset.under ?? null, cut: 'cut' in e.dataset, x: m.x + m.w / 2, y: m.y + m.h / 2 }; }) }; }).filter(Boolean) }; }).filter(Boolean);
    const next = { ...wires(posts, isWide), w: o.width, h: o.height }; const key = JSON.stringify(next); if (key !== last.current) { last.current = key; set(next); }
  };
  useLayoutEffect(look); useEffect(() => { const watch = new ResizeObserver(look); watch.observe(box.current); document.fonts?.ready.then(look); return () => watch.disconnect(); }, []);
  return drawn;
}
/** A gap with a cross in it says broken without a colour. */
const Stroke = ({ s, lit }) => html`<path class=${`wire wire--${s.by} ${lit ? 'network-lit' : ''} ${s.cut ? 'network-cut' : ''} ${s.turn ? 'network-turn' : ''}`} d=${s.d} />${s.cut && s.at && html`<path class="wire network-gap" d=${`M${s.at[0]} ${s.at[1]}h.01`} /><path class="wire network-break" d=${`M${s.at[0] - 3.5} ${s.at[1] - 3.5}l7 7m0-7l-7 7`} />`}`;

function Lines({ drawn, lit }) {
  if (!drawn) return null; const over = []; if (lit) { if (lit.line) over.push(...(drawn.posts.line ?? [])); for (const p of lit.posts) over.push(...(drawn.posts[p] ?? drawn.ways[p] ?? [])); for (const w of lit.ways) over.push(...(drawn.ways[w] ?? [])); for (const t of lit.things) over.push(...(drawn.things[t] ?? [])); }
  return html`<svg class="network-lines" width=${drawn.w} height=${drawn.h} viewBox=${`0 0 ${drawn.w} ${drawn.h}`} aria-hidden="true"><g class="network-lines__all">${drawn.base.map((s, i) => html`<${Stroke} key=${i} s=${s} />`)}</g><g>${over.map((s, i) => html`<${Stroke} key=${`lit${i}`} s=${s} lit />`)}</g></svg>`;
}

function Thing({ t, depth, parent, name, far, lit, chosen, onPick, plain }) {
  const strong = t.db !== null && !['off', 'behind'].includes(t.is); const told = t.is === 'behind' && (parent === t.cause.id || far); const bad = told ? null : trouble(t, say); const busy = t.rate >= 1 && html`<small class="network-thing__rate">${speed(t.rate)} Mb/s</small>`;
  const inside = html`<${Mark} is=${mark(t)} /><span class="network-thing__words"><span class="network-thing__name">${name}</span>${bad && html`<small class=${t.look && !t.stranger ? 't-warn' : ''}>${bad}</small>`}</span>${(busy || strong) && html`<span class="network-thing__end">${busy}${strong && html`<${Bars} db=${t.db} />`}</span>`}`;
  const state = lit ? (lit.has(t.id) ? 'lit' : 'quiet') : null;
  return html`<li class="network-thing" data-at=${t.id} data-under=${parent} data-cut=${['off', 'behind'].includes(t.is) ? '' : null} data-is=${state} style=${depth ? { '--in': depth } : null}>${plain ? html`<span class="network-thing__at">${inside}</span>` : html`<button type="button" class="network-thing__at" tabindex="-1" data-go data-id=${t.id} aria-label=${aloud(t, say)} aria-pressed=${wide.value ? (chosen === t.id ? 'true' : 'false') : null} onClick=${() => onPick(t)}>${inside}</button>`}</li>`;
}

function Way({ w, rooms, isWide, isOpen, turns, lit, chosen, onTurn, onPick }) {
  const said = under(w); const list = groups(w, rooms, roomName, { first: !isWide }); const quiet = lit ? (lit.has(w.head?.id ?? '') || w.things.some((t) => lit.has(t.id)) ? 'lit' : 'quiet') : null; const point = w.head && !isWide;
  const depth = (g, x) => { let n = 0; let u = x.under; while (u && n < 3) { n += 1; u = g.things.find((y) => y.t.id === u)?.under; } return n; };
  const bad = w.head && ['off', 'behind'].includes(w.head.is) ? [trouble(w.head, say)] : said.bad;
  const words = html`<${Pic} of=${picOf(w)} kind=${w.head ? w.head.device.kind : null} /><span class="network-way__words"><span class="network-way__name">${w.name}</span>${turns && isWide && html`<${Icon} name=${isOpen ? 'up' : 'down'} class="network-way__more" />`}<small>${[said.by, isWide ? things(w.things.length) : null].filter(Boolean).join(', ')}</small>${bad.map((x) => html`<small key=${x} class="t-warn">${x}</small>`)}${!isWide && w.things.length > 0 && html`<span class="network-marks" aria-hidden="true">${list.flatMap((g) => g.things).map(({ t }) => html`<${Mark} key=${t.id} is=${mark(t)} />`)}</span>`}</span>${!isWide && html`<span class="network-way__n">${w.things.length}<span class="sr"> joined</span></span>`}${turns && !isWide && html`<${Icon} name=${isOpen ? 'up' : 'down'} class="network-way__more" />`}`;
  const press = turns ? () => onTurn(isOpen ? null : w.id) : w.head ? () => onPick(w.head) : null;
  return html`<li class="network-way" data-way=${w.id} data-is=${quiet} data-open=${isOpen ? '' : null} data-lost=${w.post === null && !w.link ? '' : null}>
    <${press ? 'button' : 'div'} type=${press ? 'button' : null} class="network-way__head" data-go=${press ? '' : null} data-head data-id=${w.head?.id} aria-expanded=${turns ? (isOpen ? 'true' : 'false') : null} aria-pressed=${!turns && press ? (chosen === w.head.id ? 'true' : 'false') : null} onClick=${press}>${words}<//>
    ${isOpen ? html`<div class="network-way__in">${point && html`<ul><${Thing} t=${w.head} name="The point itself" onPick=${onPick} /></ul>`}${list.map((g) => html`<div class="network-room" key=${g.id}>${g.name && html`<p class="network-room__name">${g.name}</p>`}<ul aria-label=${g.name}>${g.things.map((x) => html`<${Thing} key=${x.t.id} t=${x.t} depth=${depth(g, x)} parent=${x.under} far=${behindAll(w, x.t)} name=${g.id === 'look' || !g.name ? x.t.name : shortName(x.t.name, g.name)} lit=${lit} chosen=${chosen} plain=${!x.t.device && !isWide} onPick=${onPick} />`)}</ul></div>`)}${w.id === 'strangers' && html`<p class="network-way__note t-s t-2">If you know it, tell Claude what it is. If nobody does, block it in the router\u2019s own app.</p>`}${!w.things.length && html`<p class="network-way__note t-s t-2">Nothing on it now</p>`}</div>`
      : isWide && html`<div class="network-way__in network-way__in--shut" onClick=${() => onTurn(w.id)}>${list.map((g) => html`<div class="network-sum" key=${g.id} data-at=${`${w.id} ${g.id}`} data-is=${lit ? (g.things.some((x) => lit.has(x.t.id)) ? 'lit' : 'quiet') : null}><i class="network-at" aria-hidden="true"></i><span>${g.name}</span><span class="network-marks" aria-hidden="true">${g.things.map(({ t }) => html`<${Mark} key=${t.id} is=${mark(t)} />`)}</span></div>`)}</div>`}</li>`;
}

/** One post, with what hangs from it. */
function Post({ id, name, sub, kind, of, cut, lit, chosen, onPick, href, bad, children }) {
  const inside = html`<${Pic} of=${of} kind=${kind} /><span class="network-post__words"><span class="network-post__name">${name}</span>${sub && html`<small class=${bad ? 't-warn' : ''}>${sub}</small>`}</span>`; const state = lit ? (lit.has(id) ? 'lit' : 'quiet') : null;
  return html`<li class="network-post" data-post=${id} data-is=${state} data-cut=${cut ? '' : null}>${href ? html`<a class="network-post__at" data-go href=${href}>${inside}</a>` : onPick ? html`<button type="button" class="network-post__at" data-go data-id=${id} aria-pressed=${wide.value ? (chosen === id ? 'true' : 'false') : null} onClick=${onPick}>${inside}</button>` : html`<span class="network-post__at">${inside}</span>`}${children}</li>`;
}

/** Up and down go through what is showing, right goes in and left comes
 *  out, so one press of Tab passes a whole way in. */
function keys(e, turn, clear) {
  if (e.key === 'Escape') { clear(); return; }
  const all = [...e.currentTarget.querySelectorAll('[data-go]')]; const i = all.indexOf(e.target.closest('[data-go]')); if (i < 0) return; const here = all[i]; const head = here.closest('[data-way]')?.querySelector('[data-head][data-go]'); const to = (el) => { e.preventDefault(); el?.focus(); };
  if (e.key === 'ArrowDown') to(all[i + 1]); else if (e.key === 'ArrowUp') to(all[i - 1]); else if (e.key === 'Home') to(all[0]); else if (e.key === 'End') to(all.at(-1));
  else if (e.key === 'ArrowRight') { if (here.getAttribute('aria-expanded') === 'false') { e.preventDefault(); turn(here); } else to(all[i + 1]); }
  else if (e.key === 'ArrowLeft') { if (here.getAttribute('aria-expanded') === 'true') { e.preventDefault(); turn(here); } else to(head && head !== here ? head : here.closest('.network-ways')?.closest('.network-post')?.querySelector('[data-go]')); }
}

/** What the marks and the lines mean: the key every drawing has. */
function Key({ net }) {
  const all = [...net.things.values()]; const used = Object.keys(WAYS).filter((k) => all.some((t) => t.by === k)); const lines = [used.includes('cable') && ['cable', 'Cable'], used.includes('wifi') && ['wifi', 'Wi-Fi'], used.some((k) => ['zigbee', 'thread', 'bluetooth'].includes(k)) && ['zigbee', used.filter((k) => ['zigbee', 'thread', 'bluetooth'].includes(k)).map((k) => WAYS[k]).join(' or ').replace(/ or (?=.* or )/g, ', ')]].filter(Boolean);
  const is = new Set(all.map(mark)); const marks = [is.has('ok') && ['ok', 'Answering'], is.has('look') && ['look', 'Needs a look'], (is.has('off') || is.has('behind')) && ['off', 'Not answering'], is.has('unknown') && ['unknown', 'Not known']].filter(Boolean);
  return html`<ul class="network-key" aria-label="What the lines and marks mean">${lines.map(([k, word]) => html`<li key=${k}><${Wire} by=${k} across />${word}</li>`)}${marks.map(([k, word]) => html`<li key=${k}><${Mark} is=${k} />${word}</li>`)}</ul>`;
}

const list = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);
/** What is not on the map, and why, in a line each. */
function Aside({ net, listed }) {
  const count = new Map(); for (const d of net.none) count.set(d.kind, (count.get(d.kind) ?? 0) + 1); const kinds = [...count].sort((a, b) => b[1] - a[1]).map(([k, n]) => (n === 1 ? `the ${KINDS[k].label.toLowerCase()}` : `${n} ${KINDS[k].label.toLowerCase()}s`)); const ask = 'Go round the house with me and record how each thing is joined: by cable, Wi-Fi, Zigbee or Thread, and through what.';
  const rows = [net.none.length > 0 && html`<${Row} key="none" icon="unseen" title=${`${things(net.none.length)} joined to nothing`} sub=${`${list(kinds).replace(/^./, (c) => c.toUpperCase())}. Nothing listens to ${net.none.length === 1 ? 'it' : 'them'}`} />`, net.planned > 0 && html`<${Row} key="planned" icon="clock" title=${`${things(net.planned)} not fitted yet`} sub="On the drawing, waiting" href="#/house" />`, net.router && !listed && html`<${Row} key="list" icon="eye" title="Anything else on the Wi-Fi" sub="Not known until the router\u2019s own list is linked" />`].filter(Boolean);
  const copy = () => navigator.clipboard?.writeText(ask).then(() => tell('Copied. Paste it to Claude'), () => tell('Copy it by hand: this browser would not'));
  return html`${net.unrecorded > 0 && html`<${Section} title="Not recorded" side=${things(net.unrecorded)}><div class="blank__ask"><span class="t-s t-2">Say to Claude</span><p>${ask}</p><${Button} small icon="copy" onClick=${copy}>Copy<//></div><//>`}${rows.length > 0 && html`<${Section} title="Not on the map"><${Schedule}>${rows}<//><//>`}`;
}

function Needs({ list: all, isWide, onPick }) {
  const [more, set] = useState(false); if (!all.length) return null; const shown = more || all.length <= 3 ? all : all.slice(0, 3);
  return html`<${Section} title="Needs a look" side=${all.length > 3 && html`<${Button} small kind="quiet" onClick=${() => set(!more)}>${more ? 'Fewer' : `All ${all.length}`}<//>`} class="network-needs"><${Schedule}>${shown.map((x) => html`<${Row} key=${x.id + x.kind} lead=${html`<span class="network-lead"><${Mark} is=${x.kind === 'off' ? 'off' : 'look'} /></span>`} title=${x.kind === 'stranger' ? (x.n === 1 ? 'Something not recognised' : 'Things not recognised') : x.thing.name} sub=${why(x, say)} onOpen=${() => onPick(x)} />`)}<//><//>`;
}

/** Everything the map is drawn from. It listens to every device, and hands
 *  on something new only when the picture would differ: a lamp's watts
 *  change by the second and are nothing to do with this. */
let was = null;
export const live = computed(() => {
  const h = home.value; if (!h) return null; void minute.value; const aps = boxes(h.house); const middle = (id) => { const n = h.graph?.nodes.get(id); return n ? { x: n.x, y: n.y, level: n.level } : null; };
  // Whose phone is in the house says who is in, so a shared screen has none.
  const guests = shared() ? [] : joined(h.house, h.house.people(), middle, stateOf).filter((x) => !x.device); const router = h.house.devices.find((d) => d.kind === 'router' && d.status === 'in_use'); const seen = (router && stateOf(router.id)?.seen) || null;
  const net = tree({ devices: h.house.devices, state: stateOf, guests, seen: seen ?? [], signal: (d) => (aps.length && Number.isFinite(d.x) ? nearest(aps, d.x, d.y, d.level)?.db ?? null : null) });
  const cuts = outages(h.house.history, h.sim.time()); const key = `${seenAs(net)}${JSON.stringify(cuts)}`; if (was?.h === h && was.key === key) return was; was = { h, key, net, cuts, listed: !!seen, trouble: needs(net) }; return was;
});

function Status({ net, trouble: bad, cuts }) {
  const r = net.router && net.things.get(net.router.id); const last = cuts.at(-1); const [answer, rest] = headline({ router: net.router, state: r?.is ?? null, up: net.up, since: r?.is === 'off' ? r.since : last?.now ? last.from : null, n: net.n, left: net.unrecorded, look: bad.length, say });
  return html`<p class="network-is" role="status"><strong class=${net.up === false || r?.is === 'off' ? 't-warn' : ''}>${answer}</strong> ${rest}</p>`;
}

export function NetMap({ h, view, words, query }) {
  const { net, listed, trouble: bad, cuts } = view; const isWide = wide.value; const box = useRef(null); const line = net.router && net.things.get(net.router.id); const away = !!line && line.is !== 'ok'; const rooms = useMemo(() => inOrder(h.building?.rooms ?? []).map((r) => r.id), [h.building]);
  const chosen = isWide && query.see && (net.things.has(query.see) || net.strangers.some((x) => x.id === query.see)) ? query.see : null; const at = query.see ? wayOf(net, query.see) : null; const on = query.on ?? (at && !(at.head?.id === query.see) ? at.id : null);
  // The words pressed in the search field leave only what has them.
  const seek = words.trim().toLowerCase().split(/\s+/).filter(Boolean); const has = (t) => { const s = `${t.name} ${t.room ? roomName(t.room) : t.guest ? '' : 'outside'} ${t.device ? KINDS[t.device.kind].label : 'phone'} ${WAYS[t.by] ?? ''}`.toLowerCase(); return seek.every((x) => s.includes(x)); };
  const cutDown = (ways) => (!seek.length ? ways : ways.map((w) => (w.head && has(w.head) ? w : { ...w, things: w.things.filter(has) })).filter((w) => w.things.length || (w.head && has(w.head)))); const posts = net.posts.map((p) => ({ ...p, ways: cutDown(p.ways) })); const lost = cutDown(net.lost); const found = seek.length ? [...posts.flatMap((p) => p.ways), ...lost].reduce((a, w) => a + w.things.length, 0) : null;
  const reach = chosen ? litBy(net, chosen) : null; const lit = reach ? new Set([...reach.up, ...reach.down]) : null; const everyWay = [...posts.flatMap((p) => p.ways), ...lost]; const litWays = lit ? everyWay.filter((w) => w.things.some((t) => lit.has(t.id)) || (w.head && lit.has(w.head.id))) : [];
  const isOpen = (w) => (isWide ? seek.length > 0 || w.things.length <= MANY || on === w.id : on === w.id); const turns = (w) => (isWide ? !seek.length && w.things.length > MANY : true);
  const model = [{ id: 'internet', ways: [], cut: net.up === false || line?.is === 'off' }, ...posts.map((p) => ({ id: p.id ?? 'none', link: p.thing?.by ?? 'cable', cut: p.thing && ['off', 'behind'].includes(p.thing.is) && p.thing.device !== net.router, ways: p.ways.map((w) => ({ id: w.id, by: w.by ?? 'wifi', link: w.link, cut: !!w.head && ['off', 'behind'].includes(w.head.is) })) }))].filter((p, i) => i < 2 || p.ways.length || !seek.length);
  const drawn = useWires(box, isWide, model); const pick = (t) => { if (!isWide) { if (t.device) open(t.id); return; } if (chosen === t.id && t.device) open(t.id); else setQuery({ see: t.id, on: query.on ?? null }); }; const turn = (id) => setQuery({ on: id, see: null });
  const look = (x) => { if (x.kind === 'stranger') { setQuery({ on: 'strangers', see: isWide ? x.thing.id : null }); return; } if (!isWide) { open(x.id); return; } const w = wayOf(net, x.id); setQuery({ see: x.id, on: w && w.head?.id !== x.id && w.things.length > MANY ? w.id : query.on ?? null }); };
  // Come to from a link or from the list above, a thing is brought into sight.
  useEffect(() => { if (!query.see) return; const el = box.current?.querySelector(`[data-id="${CSS.escape(query.see)}"]`); if (!el) return; const r = el.getBoundingClientRect(); if (r.top < 90 || r.bottom > innerHeight - 110) el.scrollIntoView({ block: 'center' }); }, [query.see, on]);
  const s = chosen && (net.things.get(chosen) ?? net.strangers.find((x) => x.id === chosen)); const each = { rooms, isWide, lit, chosen, onTurn: turn, onPick: pick };
  const ways = (list) => list.map((w) => html`<${Way} key=${w.id} w=${w} isOpen=${isOpen(w)} turns=${turns(w)} ...${each} />`);
  const [first, ...hubs] = posts;
  return html`<div class="network-top"><${Status} net=${net} trouble=${bad} cuts=${cuts} /><${Needs} list=${bad} isWide=${isWide} onPick=${look} /></div>
    ${found === 0 ? html`<p class="empty" role="status">Nothing on the network is called that.</p>` : html`<div class="network-map" ref=${box} data-wide=${isWide ? '' : null} data-chosen=${lit ? '' : null}><${Lines} drawn=${drawn} lit=${lit && { line: lit.has(net.router?.id), posts: posts.map((p) => p.id).filter((id) => id !== net.router?.id && lit.has(id)), ways: litWays.map((w) => w.id), things: [...lit, ...everyWay.filter((w) => !isOpen(w)).flatMap((w) => w.things.filter((t) => lit.has(t.id)).map((t) => `${w.id} ${t.room ?? 'outside'}`))] }} />
      <ul class="network-tree" aria-label="The network, from the internet in" onKeyDown=${(e) => keys(e, (el) => el.click(), () => chosen && setQuery({ see: null }))}><${Post} id="internet" of="internet" name="Internet" href="#/network?view=record" lit=${lit && new Set(lit.has(net.router?.id) ? ['internet'] : [])} cut=${net.up === false} bad=${net.up === false} sub=${net.up === null ? 'Not known' : net.up ? 'Up' : 'Down'}><ul class="network-posts">
        <${Post} id=${first.id ?? 'none'} kind="router" name=${net.router?.name ?? 'Router'} sub=${net.router ? (away ? (line.is === 'off' ? 'Not answering' : 'Not known') : roomName(net.router.room ?? 'outside')) : 'Not recorded'} bad=${line?.is === 'off'} lit=${lit} chosen=${chosen} onPick=${net.router ? () => pick(net.things.get(net.router.id)) : null}><ul class="network-ways">${ways(first.ways)}
          ${hubs.filter((p) => p.ways.length || !seek.length).map((p) => html`<${Post} key=${p.id} id=${p.id} kind=${p.thing.device.kind} name=${p.thing.name} sub=${p.thing.is === 'off' ? 'Not answering' : p.thing.is === 'unknown' ? 'Not known' : p.thing.is === 'behind' ? `Behind ${p.thing.cause.name}` : isWide ? null : roomName(p.thing.room ?? 'outside')} bad=${['off', 'behind'].includes(p.thing.is)} cut=${p.thing.is === 'off'} lit=${lit} chosen=${chosen} onPick=${() => pick(p.thing)}><ul class="network-ways">${ways(p.ways)}</ul><//>`)}</ul><//></ul><//>
        ${lost.length > 0 && html`<li class="network-lost"><ul class="network-ways">${ways(lost)}</ul></li>`}</ul>
      <${Key} net=${net} /></div>`}
    ${s && html`<div class="network-chosen" role="status"><div class="grow"><${Path} across steps=${s.stranger ? [{ id: s.id, name: s.name, device: null, by: s.by, is: 'look' }, ...(net.router ? [{ id: net.router.id, name: net.router.name, device: net.router, by: 'line' }] : [])] : s.steps} ends=${s.ends} /></div>${s.device && html`<${Button} onClick=${() => open(s.id)}>Open<//>`}<${Button} kind="quiet" icon="close" label="Show all of it" onClick=${() => setQuery({ see: null })} /></div>`}
    <${Aside} net=${net} listed=${listed} />`;
}
