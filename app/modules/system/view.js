// This system: what is well, what is real, and what this device does.
import { html, useEffect, useState } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, HoldButton, Segmented, Switch, State, Meter, Icon, say as toast, styles } from '../../ui/kit.js';
import { KIND_ICON } from '../../ui/icons.js';
import { say } from '../../shell/words.js';
import { theme, setTheme } from '../../shell/theme.js';
import { MODULES, PLACES } from '../../shell/registry.js';
import { kept } from '../../shell/updates.js';
import { loadPlans } from '../../data/plans.js';
import { source, missing, pendingWrites, held, readAt, resetExample, today } from '../../data/store.js';
import { TABLES } from '../../data/tables.js';
import { mode, me, members, iAm, trouble, signOut } from '../../data/session.js';
import { copyOfEverything, shared } from '../../data/mine.js';
import { now } from '../../data/now.js';
import { home, caught, minute, lost, stateOf, roomName, troubles } from '../../home/runtime.js';
import { hub, hubSignOut, askSaved } from '../../home/from-hub.js';
import { open } from '../../home/control.js';
import { turning, setTurning } from '../house/drawing.js';
import { VERSION, CHANGES } from '../../version.js';
import { silent, undone, batteries, comesFrom, mostly, copyName, copyOf } from './help.js';

await styles(import.meta.url);
const keep = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* this visit only */ } } };
const n = (k, one, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;

/** Everything that wants somebody, worst first, then what is only low. */
function Health({ h }) {
  void minute.value; const t = h.sim.time(); const now_ = troubles(); const quiet = silent(h.house.devices, stateOf, t); const failed = undone(h.house.commands); const low = batteries(h.house.devices, stateOf).filter((x) => !now_.some((y) => y.device?.id === x.device.id)); const fitted = h.house.devices.filter((d) => d.status === 'in_use').length;
  return html`<${Section} title="Needs somebody" side=${now_.length + quiet.length + failed.length || 'Nothing'}><${Schedule}>
      ${now_.map((x) => html`<${Row} key=${x.id} icon=${x.device ? KIND_ICON[x.device.kind] : 'alert'} tint=${x.level === 'alarm' ? 'alarm' : x.level === 'warn' ? 'warn' : null} title=${x.title} sub=${x.sub ?? (x.device ? roomName(x.device.room) : null)} onOpen=${x.device ? () => open(x.device.id) : null} />`)}
      ${quiet.map((d) => html`<${Row} key=${d.id} icon=${KIND_ICON[d.kind]} tint="warn" title=${`${d.name}: not answering`} sub=${stateOf(d.id).heard ? `Last heard ${say.past(stateOf(d.id).heard)}` : 'Not known: never heard from'} onOpen=${() => open(d.id)} />`)}
      ${failed.map((c) => html`<${Row} key=${c.id} icon="alert" tint="warn" title=${`${h.house.device(c.device)?.name ?? c.device}: did not do as asked`} sub=${`${say.past(c.at)}. ${c.reason}`} onOpen=${() => open(c.device)} />`)}
      ${!quiet.length && !lost.value && html`<${Row} icon="check" tint="ok" title=${`All ${fitted} fitted things answering`} />`}<//><//>
    ${low.length > 0 && html`<${Section} title="Batteries next"><ul class="system-low">${low.map((x) => html`<li key=${x.device.id}><button type="button" onClick=${() => open(x.device.id)}><span>${x.device.name}</span><${Meter} value=${x.level / 100} label=${`Battery ${x.level}%`} /><b>${x.level}%</b></button></li>`)}</ul><//>`}`;
}

/** What is real here and what is made up, in words. */
function Sources({ h }) {
  useEffect(() => { askSaved(); }, []);
  void minute.value; const gone = Object.keys(missing.value); const lists = Object.keys(TABLES).length; const k = hub.value; const fake = !h || h.feed !== 'hub' || h.example; const live = source.value === 'live'; const took = keep.get('hh-copied');
  return html`<${Section} title="Where this comes from"><${Schedule}>
    <${Row} icon="house" title="The house" sub=${!h ? 'Not running' : fake ? `${h.name}. ${n(h.house.devices.filter((d) => d.status === 'in_use').length, 'thing')}, all played by this ${h.feed === 'hub' ? 'house computer' : 'page'}` : `${h.name}, from the house computer`} end=${html`<${State} is=${!h ? 'attention' : lost.value ? 'attention' : fake ? 'simulated' : 'live'}>${lost.value ? 'Last known' : null}<//>`} />
    <${Row} icon="household" title="The household" sub=${live ? 'Your own people, lists and money' : 'Invented people, lists and money. Changes stay on this device'} end=${html`<${State} is=${live ? 'live' : 'example'} />`} />
    <${Row} icon="system" off=${!k} title="House computer" sub=${!k ? 'Runs the real house, with or without the internet' : k.state === 'out' ? `Version ${k.version}. Nobody is signed in to it here` : `Version ${k.version}${k.state === 'lost' ? '. Not answering, so this is the last it said' : ''}`} end=${html`<${State} is=${!k ? 'planned' : k.state === 'in' ? 'live' : 'attention'}>${!k ? null : k.state === 'in' ? 'Answering' : k.state === 'out' ? 'Signed out' : 'Not answering'}<//>`} />
    <${Row} icon="layers" off=${!live} title="Database" sub=${!live ? 'Not read while the example is showing' : gone.length ? `Did not load: ${gone.join(', ').replaceAll('_', ' ')}` : `All ${lists} lists read ${say.past(readAt.value)}`} end=${html`<${State} is=${!live ? 'example' : gone.length ? 'attention' : 'live'}>${!live ? 'Not in use' : gone.length ? `${gone.length} missing` : 'Answering'}<//>`} />
    <${Row} icon="phone" off=${!kept.value} title="With no connection" sub=${held.value ? `${n(held.value, 'change')} kept here, waiting to be sent` : kept.value ? 'Opens as it was last read, and keeps what you change' : 'Not ready on this device yet'} end=${html`<${State} is=${held.value ? 'attention' : kept.value ? 'live' : 'planned'}>${held.value ? 'Waiting' : kept.value ? 'Ready' : 'Not yet'}<//>`} />
    ${pendingWrites.value > 0 && html`<${Row} icon="clock" title=${`${n(pendingWrites.value, 'change')} still being saved`} />`}${trouble.value && html`<${Row} icon="alert" tint="warn" title=${trouble.value} />`}
    <${Row} icon="copy" title="Backup" sub=${`${k ? (k.saved ? `The house computer copied its records ${say.past(k.saved)}. ` : 'The house computer has not copied its records yet. ') : ''}${took ? `A copy was saved on this device ${say.past(+took)}` : 'No copy has been saved on this device'}`} /><//><//>`;
}

function Device() {
  const [panel, setPanel] = useState(!!document.documentElement.dataset.panel); const people = members.value;
  const wall = (on) => { keep.set('hh-panel', on ? '1' : null); if (on) document.documentElement.dataset.panel = '1'; else delete document.documentElement.dataset.panel; setPanel(on); toast(on ? 'This is a wall panel now' : 'This is somebody\'s own device now'); };
  return html`<${Section} title="This device"><${Schedule}>
    ${people.length > 0 && html`<${Row} icon="people" title="In the hands of" sub=${panel ? 'Nobody in particular, on a wall' : null} end=${panel ? null : html`<${Segmented} label="Who is using this" value=${me.value?.id} onChange=${(id) => { iAm(id); toast(`Hello, ${people.find((p) => p.id === id)?.name}`); }} options=${people.map((p) => ({ id: p.id, label: p.name }))} />`} />`}
    <${Row} icon="moon" title="Colours" end=${html`<${Segmented} label="Colours" value=${theme.value} onChange=${setTheme} options=${[{ id: 'dark', label: 'Dark' }, { id: 'light', label: 'Light' }]} />`} />
    <${Row} icon="panel" title="A wall panel" sub="Larger. No presents, goals, logins or bills" end=${html`<${Switch} on=${panel} label="Use this as a wall panel" onChange=${wall} />`} />
    <${Row} icon="rotate" title="The drawing turns by itself" end=${html`<${Switch} on=${turning.value} label="The drawing turns by itself" onChange=${setTurning} />`} />
    <${Row} icon="key" title=${mode.value === 'live' ? 'Signed in' : 'Not signed in'} sub=${mode.value === 'live' ? me.value?.name ?? null : 'Looking at the example'} end=${html`<${Button} small onClick=${signOut}>${mode.value === 'live' ? 'Sign out' : 'Sign in'}<//>`} />
    ${hub.value?.you && html`<${Row} icon="system" title="Signed in to the house" sub=${hub.value.you.name ?? null} end=${html`<${Button} small onClick=${hubSignOut}>Sign out<//>`} />`}<//><//>`;
}

function Copy() {
  const [, again] = useState(0); const example = source.value === 'example';
  const [busy, setBusy] = useState(false);
  const save = async () => { setBusy(true); const at = now(); const plans = {}; if (!shared()) for (const w of ['house', 'road', 'market']) { const p = await loadPlans(w); if (p.data) plans[w] = p.data; } setBusy(false); const blob = new Blob([JSON.stringify({ ...copyOf(copyOfEverything(), { at, version: VERSION, source: source.value, missing: missing.value, waiting: held.value }), plans }, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = copyName(today(), source.value); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); keep.set('hh-copied', String(at)); again((x) => x + 1); const gone = Object.keys(missing.value); toast(gone.length ? `Saved, without ${gone.join(', ').replaceAll('_', ' ')}: ${gone.length === 1 ? 'that list' : 'those lists'} did not load` : 'Saved with your downloads', gone.length ? { ms: 15_000 } : {}); };
  return html`<${Section} title="Keep a copy"><p class="t-2">The household, the plans and the money in one file, changes included. What is private to somebody else is never in it. The research stays in the database, which keeps its own copies; Claude can put any of this back.</p><div class="system-acts"><${Button} icon="down" disabled=${busy} onClick=${save}>${busy ? 'Reading it all' : 'Save a copy'}<//>${example && html`<${HoldButton} icon="undo" onDone=${() => { resetExample(); toast('The example is as it was'); }}>Reset the example<//>`}</div><//>`;
}

/** Every screen, and whether what it shows is real. */
function Map({ h }) {
  const from = (m) => { let line = null; try { line = m.place === 'house' ? m.line?.() : null; } catch { line = null; } return comesFrom(m.place, { feed: h?.feed, example: h?.example, source: source.value, line }); }; const all = MODULES.map((m) => ({ m, is: from(m) })); const later = h?.house.devices.filter((d) => d.status === 'planned') ?? [];
  return html`<${Section} title="What is here"><div class="system-map">${PLACES.filter((p) => all.some((x) => x.m.place === p.id)).map((p) => { const own = all.filter((x) => x.m.place === p.id); const most = mostly(own.map((x) => x.is)); return html`<div key=${p.id}><div class="system-map__head"><h3>${p.title}</h3><${State} is=${most} /></div><ul>${own.map(({ m, is }) => html`<li key=${m.id}><a href=${`#/${m.id}`}><${Icon} name=${m.icon} /><span>${m.title}</span>${is !== most && html`<${State} is=${is} />`}</a></li>`)}</ul></div>`; })}
      ${later.length > 0 && html`<div><div class="system-map__head"><h3>Places kept</h3><${State} is="planned" /></div><ul>${later.map((d) => html`<li key=${d.id}><button type="button" onClick=${() => open(d.id)}><${Icon} name=${KIND_ICON[d.kind] ?? 'link'} /><span>${d.name}</span></button></li>`)}</ul></div>`}</div><//>`;
}

export default function System() {
  const h = home.value; const ready = h && caught.value >= 1; const live = source.value === 'live'; const real = h?.feed === 'hub' && !h.example;
  return html`<${Page} title="This system" lede=${real && live ? 'The real house and your own household.' : real ? 'The real house, with an example household.' : live ? 'Your own household. The house is an example.' : 'All of this is an example: an invented house and household.'}>
    <div class="cols cols--2"><div>${ready ? html`<${Health} h=${h} />` : html`<p class="t-2" role="status">Catching up with the week</p>`}<${Sources} h=${h} /></div><div><${Device} /><${Copy} />
      <${Section} title=${`Version ${VERSION}`} side=${say.date(CHANGES[0].on)}><ul class="system-new">${CHANGES.flatMap((c) => c.what.map((w) => html`<li key=${w}>${w}</li>`))}</ul><//></div></div>
    <${Map} h=${ready ? h : null} /><//>`;
}
