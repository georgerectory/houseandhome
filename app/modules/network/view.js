// view.js - the network: a map of everything joined and what it is joined
// through, how the Wi-Fi reaches each room, and the record of the line.
import { html, useState } from '../../vendor/ui.js';
import { Page, Segmented, Seek, styles } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { home } from '../../home/runtime.js';
import { ready, NotYet } from '../../home/ready.js';
import { NotLinked } from '../house/first.js';
import { boxes } from './sums.js';
import { NetMap, live, wide } from './map.js';
import { Record } from './record.js';
import { Rooms } from './rooms.js';

await styles(import.meta.url);

function Drawn({ h, query }) {
  const view = live.value; const [words, setWords] = useState(''); const { net } = view;
  if (!net.router && !net.n) return html`<${Page} title="Network"><${NotLinked} icon="network" title="Everything that is joined, on one map" what="the router and what is joined to it" kinds=${['router', 'access_point', 'hub', 'nas']} layer="network">From the internet through the router to every lamp, lock and sensor, with what each one is joined through. If something stops, it shows here, and so does whatever is behind it.<//><//>`;
  // An address from before there were tabs named a chart and no tab.
  const tabs = [{ id: 'map', label: 'Map' }, h.graph && boxes(h.house).length > 0 && { id: 'rooms', label: 'Rooms' }, { id: 'record', label: 'Record' }].filter(Boolean); const asked = query.view ?? (query.show ? 'record' : 'map'); const tab = tabs.some((x) => x.id === asked) ? asked : 'map';
  const acts = html`${tab === 'map' && wide.value && html`<div class="network-seek"><${Seek} value=${words} onInput=${setWords} label="Find a thing or a room" /></div>`}<${Segmented} label="What to look at" value=${tab} onChange=${(v) => setQuery({ view: v === 'map' ? null : v, show: null, on: null, see: null })} options=${tabs} />`;
  return html`<${Page} title="Network" acts=${acts}>${tab === 'map' ? html`<${NetMap} h=${h} view=${view} words=${wide.value ? words : ''} query=${query} />` : tab === 'rooms' ? html`<${Rooms} h=${h} />` : html`<${Record} h=${h} router=${net.router} cuts=${view.cuts} show=${query.show} />`}<//>`;
}
export default function Network({ route }) { return ready() ? html`<${Drawn} h=${home.value} query=${route.query} />` : html`<${NotYet} title="Network" />`; }
