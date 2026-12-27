// Settings: this device, whether all is well, their data, and what of all
// this is real.
import { html, useEffect, useState } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, HoldButton, Segmented, Switch, State, Meter, say as toast, styles } from '../../ui/kit.js';
import { KIND_ICON } from '../../ui/icons.js';
import { say, sayLists } from '../../shell/words.js';
import { needs } from '../../shell/needs.js';
import { theme, setTheme } from '../../shell/theme.js';
import { SYSTEM } from '../../shell/registry.js';
import { kept } from '../../shell/updates.js';
import { DAYS, canTry, trying, wayBack } from '../../shell/trying.js';
import { loadPlans } from '../../data/plans.js';
import { source, missing, pendingWrites, held, readAt, unheard, catchUp, resetExample, today } from '../../data/store.js';
import { get, set } from '../../data/prefs.js';
import { mode, household, me, members, iAm, signOut } from '../../data/session.js';
import { copyOfEverything, shared } from '../../data/mine.js';
import { now } from '../../data/now.js';
import { home, caught, minute, lost, stateOf, pretend, unlinked } from '../../home/runtime.js';
import { hub, hubSignOut, askSaved } from '../../home/from-hub.js';
import { open } from '../../home/control.js';
import { turning, setTurning } from '../house/drawing.js';
import { batteries } from '../../domain/well.js';
import { dateKey, daysBetween } from '../../kernel/time.js';
import { VERSION, CHANGES } from '../../version.js';
import { copyName, copyOf, OLD_COPY } from './help.js';

await styles(import.meta.url);
const n = (k, one, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;

function Device() {
  const [panel, setPanel] = useState(!!document.documentElement.dataset.panel); const people = members.value; const inside = mode.value === 'live' && !household.value?.trying;
  const wall = (on) => { set('hh-panel', on ? '1' : null); if (on) document.documentElement.dataset.panel = '1'; else delete document.documentElement.dataset.panel; setPanel(on); toast(on ? 'This is a wall panel now' : 'This is somebody\'s own device now'); };
  return html`<${Section} title="This device"><${Schedule}>
    ${people.length > 0 && !panel && html`<${Row} icon="people" title="Who is using this" end=${html`<${Segmented} label="Who is using this" value=${me.value?.id} onChange=${(id) => { iAm(id); toast(`Hello, ${people.find((p) => p.id === id)?.name}`); }} options=${people.map((p) => ({ id: p.id, label: p.name }))} />`} />`}
    <${Row} icon="contrast" title="Colours" end=${html`<${Segmented} label="Colours" value=${theme.value} onChange=${setTheme} options=${[{ id: 'dark', label: 'Dark' }, { id: 'light', label: 'Light' }]} />`} />
    <${Row} icon="panel" title="On the wall" sub="Larger, and nothing private: no presents, goals, logins or money" end=${html`<${Switch} on=${panel} label="Use this as a wall panel" onChange=${wall} />`} />
    <${Row} icon="rotate" title="The drawing turns by itself" end=${html`<${Switch} on=${turning.value} label="The drawing turns by itself" onChange=${setTurning} />`} />
    <${Row} icon="key" title=${inside ? 'Signed in' : 'Not signed in'} sub=${inside ? me.value?.name ?? null : 'Looking at the example'} end=${html`<${Button} small onClick=${signOut}>${inside ? 'Sign out' : 'Sign in'}<//>`} />
    ${hub.value?.you && html`<${Row} icon="house" title="Signed in to the house" sub=${hub.value.you.name ?? null} end=${html`<${Button} small onClick=${hubSignOut}>Sign out<//>`} />`}<//><//>`;
}

/** The same list Today shows, whole, with every battery that is next. */
function Health({ see }) {
  void minute.value; const h = home.value; useEffect(() => { if (see) document.getElementById(see)?.scrollIntoView({ block: 'start' }); }, [see]);
  if (!h || caught.value < 1) return html`<${Section} title="Needs you" id="needs"><p class="t-2" role="status">Catching up with the week</p><//>`;
  if (pretend.value || unlinked.value) return html`<${Section} title="Needs you" id="needs" side="Nothing yet"><p class="t-2">${unlinked.value ? 'Nothing in the house is linked yet, so nothing in it can ask for you.' : 'Your own house is not here yet. When it is, whatever is broken, silent or low on battery is listed here.'}</p><//>`;
  const { alarms, rows: bad } = needs(); const all = [...alarms, ...bad.flatMap((x) => (x.all ? x.all.map((d) => ({ id: d.id, level: 'warn', title: `${d.name}: not answering`, sub: stateOf(d.id)?.heard ? `Last heard ${say.past(stateOf(d.id).heard)}` : 'Never heard from', device: d })) : x))]; const low = batteries(h.house.devices, stateOf); const fitted = h.house.devices.filter((d) => d.status === 'in_use').length;
  return html`<${Section} title="Needs you" id="needs" side=${all.length ? String(all.length) : 'Nothing'}><${Schedule}>
      ${all.map((x) => html`<${Row} key=${x.id} icon=${x.device ? KIND_ICON[x.device.kind] ?? 'alert' : 'alert'} tint=${x.level === 'alarm' ? 'alarm' : 'warn'} title=${x.title} sub=${x.sub} onOpen=${x.device ? () => open(x.device.id) : null} />`)}
      ${!all.length && html`<${Row} icon="check" tint="ok" title=${`All ${fitted} things in the house are answering`} />`}<//><//>
    ${low.length > 0 && html`<${Section} title="Batteries to change next" id="batteries"><ul class="system-low">${low.map((x) => html`<li key=${x.device.id}><button type="button" onClick=${() => open(x.device.id)}><span>${x.device.name}</span><${Meter} value=${x.level / 100} label=${`Battery ${x.level}%`} /><b>${x.level}%</b></button></li>`)}</ul><//>`}`;
}

function Data() {
  const [, again] = useState(0); const [busy, setBusy] = useState(false); useEffect(() => { askSaved(); }, []); void minute.value;
  const example = source.value === 'example'; const live = !example && !household.value?.trying; const gone = Object.keys(missing.value); const k = hub.value; const took = +get('hh-copied') || null; const age = took ? daysBetween(dateKey(took), today()) : null;
  const retry = () => catchUp().then(() => { const left = Object.keys(missing.value); toast(left.length || unheard.value ? 'Still no answer. Nothing is lost' : 'Everything has loaded'); });
  const save = async () => { setBusy(true); const at = now(); const plans = {}; if (!shared()) for (const w of ['house', 'road', 'market']) { const p = await loadPlans(w); if (p.data) plans[w] = p.data; } setBusy(false); const blob = new Blob([JSON.stringify({ ...copyOf(copyOfEverything(), { at, version: VERSION, source: source.value, missing: missing.value, waiting: held.value }), plans }, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = copyName(today(), source.value); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); set('hh-copied', String(at)); again((x) => x + 1); const lack = Object.keys(missing.value); toast(lack.length ? `Saved, but ${sayLists(lack, 3)} did not load, so the copy is not whole` : 'Saved with your downloads', lack.length ? { ms: 15_000 } : {}); };
  const wait = held.value + pendingWrites.value;
  return html`<${Section} title="Your data"><${Schedule}>
      ${live && html`<${Row} icon=${unheard.value || gone.length ? 'alert' : 'check'} tint=${unheard.value || gone.length ? 'warn' : 'ok'} title=${unheard.value ? 'No connection' : gone.length ? `${sayLists(gone, 4)} did not load` : 'Everything has loaded'} sub=${readAt.value ? `${unheard.value ? 'As at' : 'Last read'} ${say.past(readAt.value)}` : null} end=${unheard.value || gone.length ? html`<${Button} small onClick=${retry}>Try again<//>` : null} />`}
      ${wait > 0 && live && html`<${Row} icon="clock" title=${`${n(wait, 'change')} waiting to be sent`} sub="Kept on this device until then" />`}
      <${Row} icon="phone" title=${kept.value ? 'Opens with no connection' : 'Needs a connection to open'} sub=${kept.value ? 'What you change is kept here, and sent later' : 'This device has not kept the app yet'} />
      <${Row} icon="copy" title=${took ? `Copy saved ${age === 0 ? 'today' : say.nearby(dateKey(took))}` : 'No copy saved on this device'} sub=${k?.saved ? `The house's own computer saved one ${say.past(k.saved)}` : age > OLD_COPY ? 'Worth saving a new one' : 'One file, with nothing in it that is private to somebody else'} />
    <//><div class="system-acts"><${Button} icon="down" disabled=${busy} onClick=${save}>${busy ? 'Reading it all' : 'Save a copy'}<//>${example && html`<${HoldButton} icon="undo" onDone=${() => { resetExample(); toast('The example is as it was'); }}>Hold to reset the example<//>`}</div><//>`;
}

/** Days when something is up, to see what the house makes of them. Only
 *  the made-up house can be put through them. */
function Try() {
  const on = trying(); return html`<${Section} title="Try another day" note="The made-up house, on a day when something is up."><${Schedule}>${on && html`<${Row} icon="undo" title="Back to the usual example" href=${wayBack()} />`}
    ${DAYS.map((d) => html`<${Row} key=${d.id} title=${d.title} sub=${d.says} href=${d.href} end=${d === on ? html`<${State} is="live">On now<//>` : null} />`)}<//><//>`;
}

/** What is real, what is made up, and which version this is. */
function About() {
  const h = home.value; const k = hub.value; const [latest, ...older] = CHANGES; const example = source.value === 'example' || household.value?.trying;
  const house = !h ? ['Not open', 'attention'] : unlinked.value ? ['Drawn, not linked', 'planned'] : h.feed === 'hub' && !h.example ? [lost.value ? 'Last known' : 'Real', lost.value ? 'attention' : 'live'] : ['Made up', 'simulated'];
  return html`<${Section} title="About"><${Schedule}>
      <${Row} icon="house" title="The house" sub=${h?.name ?? null} end=${html`<${State} is=${house[1]}>${house[0]}<//>`} />
      <${Row} icon="household" title="People, lists and money" sub=${example ? 'Changes stay on this device' : null} end=${html`<${State} is=${example ? 'example' : 'live'}>${example ? 'Made up' : 'Yours'}<//>`} />
      <${Row} icon="computer" title="The house's own computer" sub=${!k ? 'Runs the real house, with or without the internet' : `Version ${k.version}`} end=${html`<${State} is=${!k ? 'planned' : k.state === 'in' ? 'live' : 'attention'}>${!k ? 'Not fitted' : k.state === 'in' ? 'Answering' : k.state === 'out' ? 'Signed out' : 'Not answering'}<//>`} /><//><//>
    <${Section} title=${`Version ${VERSION}`} side=${say.date(latest.on)}><ul class="system-new">${latest.what.map((w) => html`<li key=${w}>${w}</li>`)}</ul>
      ${older.length > 0 && html`<details class="system-old"><summary>Earlier versions</summary>${older.map((c) => html`<div key=${c.version ?? c.on}><h3>${c.version ? `${c.version}, ` : ''}${say.date(c.on)}</h3><ul class="system-new">${c.what.map((w) => html`<li key=${w}>${w}</li>`)}</ul></div>`)}</details>`}<//>`;
}

export default function Settings({ route }) {
  return html`<${Page} title=${SYSTEM.title}><div class="cols cols--2"><div><${Device} /><${Health} see=${route.query.see} /></div><div><${Data} />${canTry() && html`<${Try} />`}<${About} /></div></div><//>`;
}
