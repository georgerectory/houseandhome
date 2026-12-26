// where.js - the house on a map. Nothing is asked of anybody else until
// the map is wanted, and the example house has no place on one.
import { html, useEffect, useRef, useState } from '../../vendor/ui.js';
import { Button } from '../../ui/kit.js';
import { Fold } from '../../home/plans/which-house.js';
import { isLive } from './load.js';

let asked = null; const file = (name) => new URL(`../../vendor/leaflet/${name}`, import.meta.url).href;
function leaflet() {
  if (globalThis.L) return Promise.resolve(globalThis.L);
  asked ??= new Promise((yes, no) => { const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: file('leaflet.css') }); const js = Object.assign(document.createElement('script'), { src: file('leaflet.js'), onload: () => yes(globalThis.L), onerror: () => { asked = null; no(new Error('no map')); } }); document.head.append(css, js); }); return asked;
}
function Map({ at }) {
  const box = useRef(null); const [bad, setBad] = useState(false);
  useEffect(() => { let map; let on = true; leaflet().then((L) => { if (!on) return; map = L.map(box.current, { scrollWheelZoom: false }).setView([at.lat, at.lon], 13); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map); L.circleMarker([at.lat, at.lon], { radius: 8, weight: 3 }).addTo(map); }).catch(() => on && setBad(true)); return () => { on = false; map?.remove(); }; }, []);
  return bad ? html`<p class="t-2">${`The map did not load. The pin is at ${at.lat}, ${at.lon}.`}</p>` : html`<div class="drawings-map" ref=${box} role="region" aria-label="Map of where the house is"></div>`;
}
export function Where({ property }) {
  const [on, set] = useState(false); const at = property?.map_lat == null || !isLive() ? null : { lat: Number(property.map_lat), lon: Number(property.map_lon) }; if (!at) return null;
  return html`<${Fold} title="On the map">${on ? html`<${Map} at=${at} />` : html`<p class="t-2">The pin is the one on the listing, not a surveyed point.</p><div class="gap-t"><${Button} small onClick=${() => set(true)}>Show the map<//></div>`}<//>`;
}
