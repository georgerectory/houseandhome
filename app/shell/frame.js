// frame.js - the title block, the four places, and what floats over them.
import { html, useEffect, useRef, useState, useErrorBoundary } from '../vendor/ui.js';
import { Icon, Toasts, Who, State, Button, Note } from '../ui/kit.js';
import { PLACES, MODULES, moduleFor, placeOf } from './registry.js';
import { route } from './router.js';
import { say } from './words.js';
import { Finder, finding } from './find.js';
import { theme, setTheme } from './theme.js';
import { newer } from './updates.js';
import { mode, trouble, members, held, sendAgain } from '../data/session.js';
import { readAt, unheard, catchUp } from '../data/store.js';
import { now } from '../data/now.js';
import { home, beat, caught, failed, ofKind, stateOf, ourTroubles, pretend } from '../home/runtime.js';
import { opened } from '../home/control.js';
import { DeviceSheet } from '../home/device-sheet.js';
import { HubDoor } from '../home/hub-door.js';
import { known } from '../kernel/capabilities.js';
import { says } from '../home/ready.js';

const Clock = () => { void beat.value; const h = home.value; const t = h ? h.sim.time() : now(); return html`<time><b>${say.clock(caught.value < 1 ? now() : t)}</b></time>`; };
function Weather() { void beat.value; const h = home.value; if (!h || caught.value < 1 || pretend.value) return null; const w = h.sim.weather(); if (!w) return null; return html`<div class="block__cell"><${Icon} name=${w.rain > 0.1 ? 'rain' : w.cloud > 0.6 ? 'cloud' : w.altitude < 0 ? 'moon' : 'sun'} /><span><b>${Math.round(w.temp)}\u00b0</b><span class="sr"> outside</span></span></div>`; }
function Power() { const m = ofKind('elec_meter')[0]; const s = m && stateOf(m.id); return says(m, 'watts') && caught.value >= 1 && !pretend.value ? html`<a class="block__cell block__cell--wide" href="#/energy"><${Icon} name="energy" class="t-power" /><b>${say.watts(s.watts)}</b></a>` : null; }
// An invented house may not speak for real people, and somebody whose
// phone has never said where it is is left off rather than shown as out.
function Folk() { void beat.value; const h = home.value; if (!h || caught.value < 1 || pretend.value) return null; const at = h.house.people(); const list = members.value.map((p, i) => ({ p, is: at.find((x) => x.id === p.id) ?? at[i] })).filter((x) => known(x.is?.home)); return list.length > 0 && html`<a class="block__cell block__cell--wide" href="#/people" aria-label="Who is in">${list.map(({ p, is }) => html`<${Who} key=${p.id} person=${p} away=${!is.home} />`)}</a>`; }

function Block() {
  return html`<header class="block"><a class="block__cell block__cell--name" href="#/">House & Home</a>${(mode.value === 'example' || pretend.value) && html`<a class="block__cell" href="#/system"><${State} is="simulated">${pretend.value ? 'Example house' : 'Example'}<//></a>`}<span class="block__fill"></span><${Folk} /><${Power} /><${Weather} /><div class="block__cell"><${Clock} /></div>
    <div class="block__cell block__cell--act block__cell--wide"><${Button} kind="quiet" icon="search" label="Find or add" onClick=${() => { finding.value = true; }} /></div>
    <div class="block__cell block__cell--act block__cell--wide"><${Button} kind="quiet" icon="contrast" label=${theme.value === 'light' ? 'Dark' : 'Light'} onClick=${() => setTheme(theme.value === 'light' ? 'dark' : 'light')} /></div></header>`;
}
function Places() {
  const at = placeOf(route.value.id); const n = caught.value >= 1 ? ourTroubles().filter((t) => t.level !== 'info').length : 0;
  return html`<nav class="places" aria-label="Places"><ul class="places__list">${PLACES.map((p) => html`<li key=${p.id}><a class="places__link" href=${p.id === 'today' ? '#/' : `#/${p.id}`} aria-current=${route.value.id === p.id ? 'page' : at === p.id ? 'true' : null}><${Icon} name=${p.icon} /><span>${p.title}</span>${p.id === 'today' && n > 0 && html`<span class="places__count"><span class="sr">Needs attention: </span>${n}</span>`}</a>
    ${p.id !== 'today' && html`<ul class="places__subs">${MODULES.filter((m) => m.place === p.id).map((m) => html`<li key=${m.id}><a class="places__sub" href=${`#/${m.id}`} aria-current=${route.value.id === m.id ? 'page' : null}>${m.title}</a></li>`)}</ul>`}</li>`)}
    <li class="places__sys"><a class="places__link" href="#/system" aria-current=${route.value.id === 'system' ? 'page' : null}><${Icon} name="system" /><span>This system</span></a></li><li class="places__find"><button type="button" class="places__link" onClick=${() => { finding.value = true; }}><${Icon} name="search" /><span>Find or add</span></button></li></ul></nav>`;
}

const loaded = new Map();
/** The screen for this address, fetched the first time it is wanted. */
function View() {
  const r = route.value; const id = r.id; const [, redraw] = useState(0); const [bad, setBad] = useState(null); const got = loaded.get(id);
  useEffect(() => { let live = true; setBad(null); if (!loaded.has(id)) { const load = PLACES.some((p) => p.id === id) ? () => import(`../modules/${id}/view.js`) : moduleFor(id)?.view; if (!load) { loaded.set(id, { default: Lost }); redraw((x) => x + 1); return undefined; } load().then((m) => { loaded.set(id, m); if (live) redraw((x) => x + 1); }).catch((e) => { console.error(e); if (live) setBad(e); }); } return () => { live = false; }; }, [id]);
  if (bad) return html`<div class="page__head"><h1 tabindex="-1">That did not open</h1></div><${Note} kind="warn" title="The page could not be loaded" act=${html`<${Button} onClick=${() => globalThis.startAfresh()}>Try again<//>`}>Check the connection.<//>`;
  if (!got) return html`<div class="wait" aria-busy="true"><span class="sr">Opening</span></div>`;
  return html`<div class="screen" data-screen=${id}><${Safe} key=${id}><${got.default} route=${r} /><//></div>`;
}
/** A screen that fails says so, and the rest of the house carries on. */
function Safe({ children }) {
  const [bad, again] = useErrorBoundary((e) => console.error(e));
  return bad ? html`<div class="page__head"><h1 tabindex="-1">Something here went wrong</h1></div><${Note} kind="warn" title="This screen could not be drawn" act=${html`<${Button} onClick=${again}>Try again<//>`}>${String(bad.message ?? bad)}. Everything else still works, and nothing was lost.<//>` : children;
}
/** Signal comes and goes. What was changed meanwhile is safe, and what is
 *  shown may be old: both are said, once, at the top. */
function Quiet() {
  if (mode.value !== 'live' || (!unheard.value && !held.value)) return null; const n = held.value;
  return html`<${Note} kind="warn" title=${n ? `${n} ${n === 1 ? 'change is' : 'changes are'} waiting for a connection` : 'No answer from the database'} act=${html`<${Button} onClick=${() => { sendAgain(); catchUp(); }}>Try now<//>`}>${n ? 'Kept on this device, and sent as soon as there is one. ' : ''}${readAt.value ? `Last read ${say.past(readAt.value)}.` : ''}<//>`;
}
const Lost = () => html`<div class="page__head"><h1 tabindex="-1">Nothing here</h1><p class="page__lede">That page has moved or never was.</p></div><${Button} href="#/">Back to Today<//>`;

/** The rail keeps the screen that is open in sight, and what floats over
 *  a screen goes when the screen does. */
function useMoves() {
  const { id, path } = route.value; const was = useRef(path);
  useEffect(() => { const at = document.querySelector('.places__sub[aria-current]'); const rail = at?.closest('.places'); if (rail && rail.scrollHeight > rail.clientHeight) rail.scrollTop = at.offsetTop - rail.clientHeight / 2; }, [id]);
  useEffect(() => { if (was.current !== path) { was.current = path; opened.value = null; } }, [path]);
}

/** Text set very large on a narrow screen: side by side becomes one above
 *  the other. Seventeen letters-high across is where a line stops fitting.
 *  The skip link is only words, so it changes size when the text does. */
const large = () => { const root = document.documentElement; root.toggleAttribute('data-large', innerWidth / parseFloat(getComputedStyle(root).fontSize) < 17); };

export function Frame() {
  useMoves(); const words = useRef(null); useEffect(() => { const eye = new ResizeObserver(large); eye.observe(words.current); addEventListener('resize', large); return () => { eye.disconnect(); removeEventListener('resize', large); }; }, []);
  useEffect(() => { const k = (e) => { if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) { e.preventDefault(); finding.value = true; } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return html`<a class="skip" ref=${words} href="#main" onClick=${(e) => { e.preventDefault(); document.getElementById('main').focus(); }}>Skip to the page</a><div class="app"><${Block} /><${Places} /><main class="app__main" id="main" tabindex="-1"><${Quiet} />${newer.value && html`<${Note} title="There is a newer version" act=${html`<${Button} onClick=${() => location.reload()}>Open it<//>`}><//>`}${trouble.value && mode.value === 'live' && html`<${Note} kind="warn" title="Some lists are missing">${trouble.value}<//>`}${failed.value && html`<${Note} kind="warn" title="The house could not be drawn">${failed.value}<//>`}${pretend.value && (placeOf(route.value.id) === 'house' || route.value.id === 'chores') && html`<p class="pretend"><${State} is="simulated">Example house<//><span>${route.value.id === 'chores' ? 'Your own jobs, on a route round an example house.' : 'Nothing here is real. Yours takes its place once its own computer is connected.'}</span></p>`}<${View} /></main></div>${finding.value && html`<${Finder} />`}${opened.value && html`<${DeviceSheet} id=${opened.value} key=${opened.value} />`}<${HubDoor} /><${Toasts} />`;
}
