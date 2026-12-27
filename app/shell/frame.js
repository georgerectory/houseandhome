// frame.js - the title block, the places, and what floats over them.
import { html, useEffect, useRef, useState, useErrorBoundary } from '../vendor/ui.js';
import { Icon, Page, Toasts, Who, State, Button, HoldButton, say as toast } from '../ui/kit.js';
import { PLACES, MODULES, SYSTEM, moduleFor, placeOf } from './registry.js';
import { route } from './router.js';
import { say, sayLists } from './words.js';
import { needs, waiting, aboutWater } from './needs.js';
import { Finder, finding } from './find.js';
import { theme, setTheme } from './theme.js';
import { newer } from './updates.js';
import { trying, wayBack } from './trying.js';
import { mode, members, held, sendAgain } from '../data/session.js';
import { readAt, unheard, catchUp, missing } from '../data/store.js';
import { get, set } from '../data/prefs.js';
import { shared } from '../data/mine.js';
import { now } from '../data/now.js';
import { home, beat, caught, failed, ofKind, stateOf, pretend } from '../home/runtime.js';
import { opened, open, send } from '../home/control.js';
import { DeviceSheet } from '../home/device-sheet.js';
import { HubDoor } from '../home/hub-door.js';
import { known } from '../kernel/capabilities.js';
import { says } from '../home/ready.js';
import { VERSION } from '../version.js';

const nameOf = (id) => PLACES.find((p) => p.id === id)?.title ?? moduleFor(id)?.title ?? 'That page';
const DATA = moduleFor('data');

const Clock = () => { void beat.value; const h = home.value; const t = h ? h.sim.time() : now(); return html`<div class="block__cell block__cell--clock"><time><b>${say.clock(caught.value < 1 ? now() : t)}</b></time></div>`; };
function Weather() { void beat.value; const h = home.value; if (!h || caught.value < 1 || pretend.value) return null; const w = h.sim.weather(); if (!w) return null; return html`<div class="block__cell block__cell--sky"><${Icon} name=${w.rain > 0.1 ? 'rain' : w.cloud > 0.6 ? 'cloud' : w.altitude < 0 ? 'moon' : 'sun'} /><span><b>${Math.round(w.temp)}\u00b0</b><span class="sr"> outside</span></span></div>`; }
function Power() { const m = ofKind('elec_meter')[0]; const s = m && stateOf(m.id); return says(m, 'watts') && caught.value >= 1 && !pretend.value ? html`<a class="block__cell block__cell--wide" href="#/energy" title="Electricity in use now"><${Icon} name="energy" class="t-power" /><b>${say.watts(s.watts)}</b><span class="sr"> in use</span></a>` : null; }
// An invented house may not speak for real people, and somebody whose
// phone has never said where it is is left off rather than shown as out.
// Who is in is nobody's business in front of a screen on the wall.
function Folk() { void beat.value; const h = home.value; if (!h || caught.value < 1 || pretend.value || shared()) return null; const at = h.house.people(); const list = members.value.map((p, i) => ({ p, is: at.find((x) => x.id === p.id) ?? at[i] })).filter((x) => known(x.is?.home)); return list.length > 0 && html`<a class="block__cell block__cell--wide" href="#/people" aria-label=${`Who is in: ${list.map(({ p, is }) => `${p.name} ${is.home ? 'in' : 'out'}`).join(', ')}`}>${list.map(({ p, is }) => html`<${Who} key=${p.id} person=${p} away=${!is.home} />`)}</a>`; }

function Block() {
  const day = theme.value === 'light' ? 'Use dark colours' : 'Use light colours';
  return html`<header class="block"><a class="block__cell block__cell--name" href="#/"><span>House & Home</span></a>${(mode.value === 'example' || pretend.value) && html`<a class="block__cell" href="#/system"><${State} is="simulated">${pretend.value ? 'Example house' : 'Example'}<//></a>`}<span class="block__fill"></span><${Folk} /><${Power} /><${Weather} /><${Clock} />
    <a class="block__cell block__cell--data" href="#/data" aria-current=${route.value.id === 'data' ? 'page' : null}><${Icon} name=${DATA.icon} /><b>${DATA.title}</b></a>
    <div class="block__cell block__cell--act block__cell--wide"><${Button} kind="quiet" icon="search" label="Find or add" title="Find or add (press /)" onClick=${() => { finding.value = true; }} /></div>
    <div class="block__cell block__cell--act block__cell--wide"><${Button} kind="quiet" icon="contrast" label=${day} title=${day} onClick=${() => setTheme(theme.value === 'light' ? 'dark' : 'light')} /></div></header>`;
}

/** The place whose screens the rail lists: the one you are in, or were
 *  last in. The others are one line each, so the rail fits a tablet. */
let last = get('hh-place');
function placeOpen() { const at = placeOf(route.value.id); if (at && at !== last && PLACES.some((p) => p.id === at && p.id !== 'today')) { last = at; set('hh-place', at); } return last ?? 'house'; }
function Places() {
  const at = placeOf(route.value.id); const n = waiting(); const wide = (m) => html`<li key=${m.id} class="places__wide"><a class="places__link" href=${`#/${m.id}`} aria-current=${route.value.id === m.id ? 'page' : null}><${Icon} name=${m.icon} /><span>${m.title}</span></a></li>`; const shown = placeOpen();
  return html`<nav class="places" aria-label="Places"><ul class="places__list">${PLACES.map((p) => html`<li key=${p.id} data-open=${p.id === shown ? '' : null}><a class="places__link" href=${p.id === 'today' ? '#/' : `#/${p.id}`} aria-current=${route.value.id === p.id ? 'page' : at === p.id ? 'true' : null}><${Icon} name=${p.icon} /><span>${p.title}</span>${p.id === 'today' && n > 0 && html`<span class="places__count"><span class="sr">Needs you: </span>${n}</span>`}</a>
    ${p.id !== 'today' && html`<ul class="places__subs">${MODULES.filter((m) => m.place === p.id).map((m) => html`<li key=${m.id}><a class="places__sub" href=${`#/${m.id}`} aria-current=${route.value.id === m.id ? 'page' : null}>${m.title}</a></li>`)}</ul>`}</li>${p.id === 'today' && wide(DATA)}`)}
    ${wide(SYSTEM)}<li class="places__find"><button type="button" class="places__link" onClick=${() => { finding.value = true; }}><${Icon} name="search" /><span>Find or add</span></button></li></ul></nav>`;
}

const loaded = new Map();
/** The screen for this address, fetched the first time it is wanted. Its
 *  name is there from the start, and stays if it never comes. */
function View() {
  const r = route.value; const id = r.id; const [, redraw] = useState(0); const [bad, setBad] = useState(null); const got = loaded.get(id); const title = nameOf(id);
  useEffect(() => { let live = true; setBad(null); if (!loaded.has(id)) { const load = PLACES.some((p) => p.id === id) ? () => import(`../modules/${id}/view.js`) : moduleFor(id)?.view; if (!load) { loaded.set(id, { default: Lost }); redraw((x) => x + 1); return undefined; } load().then((m) => { loaded.set(id, m); if (live) redraw((x) => x + 1); }).catch((e) => { console.error(e); if (live) setBad(e); }); } return () => { live = false; }; }, [id]);
  if (bad) return html`<${Page} title=${title} lede="It did not load. Check the connection, then try again."><div class="flow"><${Button} kind="main" icon="rotate" onClick=${() => globalThis.startAfresh()}>Try again<//><${Button} href="#/">Today<//></div><//>`;
  if (!got) return html`<div class="wait" aria-busy="true"><span class="sr">Opening ${title}</span></div>`;
  return html`<div class="screen" data-screen=${id}><${Safe} key=${id} title=${title}><${got.default} route=${r} /><//></div>`;
}
/** A screen that fails says so under its own name, and the rest of the
 *  house carries on. What went wrong is there for Claude, and comes last. */
function Safe({ title, children }) {
  const [bad, again] = useErrorBoundary((e) => console.error(e)); if (!bad) return children;
  const why = `${title} (${location.hash || '#/'}), version ${VERSION}. ${bad.message ?? bad}`; const copy = () => navigator.clipboard?.writeText(`${why}\n${String(bad.stack ?? '').split('\n').slice(0, 6).join('\n')}`).then(() => toast('Copied. Paste it to Claude'), () => toast('Copy it by hand: this browser would not'));
  return html`<${Page} title=${title} lede="This screen could not be shown. Nothing was lost, and everything else still works."><div class="flow"><${Button} kind="main" icon="rotate" onClick=${again}>Try again<//><${Button} href="#/">Today<//></div>
    <div class="broke"><p class="t-s t-2">If it keeps happening, give Claude this:</p><p class="t-s"><code>${why}</code></p><${Button} small icon="copy" onClick=${copy}>Copy for Claude<//></div><//>`;
}
const Lost = () => html`<${Page} title="That page is not here" lede="It has moved or never was."><div class="flow"><${Button} kind="main" icon="search" onClick=${() => { finding.value = true; }}>Find something<//><${Button} href="#/">Today<//></div><//>`;

/** Water or smoke, over every screen until it stops: what it is, and the
 *  one thing to do about it. Never for an invented house on the screen of
 *  people with a house of their own. */
function Alarm() {
  const { alarms } = needs(); const wet = alarms.some((x) => x.device?.kind === 'leak'); const smoke = alarms.some((x) => x.device?.kind === 'smoke'); const water = wet && aboutWater();
  return html`<div class="alarm" data-on=${alarms.length ? '' : null}><div role="alert">${alarms.length > 0 && html`<p><${Icon} name="alert" /><strong>${alarms.map((x) => x.title).join('. ')}</strong></p>${smoke && html`<p>If there is fire, get everyone out, then call 999.</p>`}${wet && html`<p>${water.text}</p>`}`}</div>
    ${alarms.length > 0 && html`<div class="flow">${water?.stop && html`<${HoldButton} kind="alarm" icon="water" onDone=${() => send(water.stop.id, { open: false }, { confirmed: true })}>Hold to turn the water off<//>`}${alarms.map((x) => x.device && html`<${Button} key=${x.id} onClick=${() => open(x.device.id)}>${alarms.length > 1 ? x.device.name : 'See it'}<//>`)}</div>`}</div>`;
}

/** What the reader should know about what they are looking at, one line
 *  each: signal comes and goes, a list can fail, a version can be old. */
function Tells() {
  const live = mode.value === 'live'; const n = held.value; const gone = live && !unheard.value ? Object.keys(missing.value) : []; const old = readAt.value ? `As at ${say.past(readAt.value)}` : null; const out = []; const tell = (id, icon, text, more, word, act) => out.push({ id, icon, text, more, word, act });
  if (live && (unheard.value || n)) tell('offline', 'alert', n ? `${n} ${n === 1 ? 'change' : 'changes'} waiting for a connection` : 'No connection', n ? 'Kept on this device' : old, 'Try now', () => { sendAgain(); catchUp(); });
  if (gone.length) tell('lists', 'alert', `${sayLists(gone)} did not load`, 'Nothing is lost', 'Try again', () => catchUp().then(() => { const left = Object.keys(missing.value); toast(left.length ? `${sayLists(left)} still did not load` : 'Everything has loaded'); }));
  if (failed.value) tell('house', 'alert', 'The house did not open', failed.value, 'Try again', () => location.reload());
  if (newer.value) tell('newer', 'info', 'A newer version is ready', null, 'Open it', () => location.reload());
  return html`<div class="tells" role="status">${out.map((t) => html`<div class="tell" key=${t.id}><${Icon} name=${t.icon} class=${t.icon === 'alert' ? 't-warn' : 't-2'} /><p>${t.text}${t.more && html`<span class="t-2">. ${t.more}</span>`}</p><${Button} small onClick=${t.act}>${t.word}<//></div>`)}</div>`;
}
/** What is made up, said once and quietly: a day being tried, and an
 *  example house standing in for theirs. */
function Pretending() {
  const day = trying(); const id = route.value.id; const house = pretend.value && (placeOf(id) === 'house' || id === 'chores');
  return html`${day && html`<p class="pretend"><${State} is="simulated">Trying: ${day.title}<//><a href=${wayBack()} aria-label="Go back to the usual example">Go back</a></p>`}${house && html`<p class="pretend"><${State} is="simulated">Example house<//><span>${id === 'chores' ? 'Your jobs, on a walk round it.' : 'Shown until yours is linked.'}</span></p>`}`;
}

/** The rail keeps the screen that is open in sight, says when there is
 *  more of it below, and what floats over a screen goes when it does. */
function useMoves() {
  const { id, path } = route.value; const was = useRef(path);
  useEffect(() => { const at = document.querySelector('.places__sub[aria-current]'); const rail = at?.closest('.places'); if (rail && rail.scrollHeight > rail.clientHeight) rail.scrollTop = at.offsetTop - rail.clientHeight / 2; }, [id]);
  useEffect(() => { const rail = document.querySelector('.places'); const look = () => rail.toggleAttribute('data-more', rail.scrollHeight - rail.clientHeight - rail.scrollTop > 4); const eye = new ResizeObserver(look); eye.observe(rail); eye.observe(rail.firstElementChild); rail.addEventListener('scroll', look, { passive: true }); return () => { eye.disconnect(); rail.removeEventListener('scroll', look); }; }, []);
  useEffect(() => { if (was.current !== path) { was.current = path; opened.value = null; } }, [path]);
}

/** Text set very large on a narrow screen: side by side becomes one above
 *  the other. Seventeen letters-high across is where a line stops fitting.
 *  The skip link is only words, so it changes size when the text does. */
const large = () => { const root = document.documentElement; root.toggleAttribute('data-large', innerWidth / parseFloat(getComputedStyle(root).fontSize) < 17); };

export function Frame() {
  useMoves(); const words = useRef(null); useEffect(() => { const eye = new ResizeObserver(large); eye.observe(words.current); addEventListener('resize', large); return () => { eye.disconnect(); removeEventListener('resize', large); }; }, []);
  useEffect(() => { const k = (e) => { if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) { e.preventDefault(); finding.value = true; } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return html`<a class="skip" ref=${words} href="#main" onClick=${(e) => { e.preventDefault(); document.getElementById('main').focus(); }}>Skip to the page</a><div class="app"><${Block} /><${Places} /><main class="app__main" id="main" tabindex="-1"><${Alarm} /><${Tells} /><${Pretending} /><${View} /></main></div>${finding.value && html`<${Finder} />`}${opened.value && html`<${DeviceSheet} id=${opened.value} key=${opened.value} />`}<${HubDoor} /><${Toasts} />`;
}
