// viewer/palette.js - the solid model's colours, mixed from the same
// inks as the rest of the app. It is a card model: pale card for walls,
// timber for floors and doors, slate for the roof, and red ink for what
// has not been built yet.
import { THREE } from '../../../engine/model3d.js';

/** A token as a colour, through the browser's own reading of it. */
function reader() {
  const px = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); const css = getComputedStyle(document.documentElement);
  return (name) => { px.clearRect(0, 0, 1, 1); px.fillStyle = css.getPropertyValue(name).trim(); px.fillRect(0, 0, 1, 1); const [r, g, b] = px.getImageData(0, 0, 1, 1).data; return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); };
}
export function palette() {
  const ink = reader(); const dark = document.documentElement.dataset.theme !== 'light'; const mix = (a, b, k) => a.clone().lerp(b, k); const ground = ink('--ground'); const card = dark ? ink('--ink') : ink('--raised'); const grey = ink('--line-faint'); const red = ink('--works'); const oak = mix(mix(ink('--power'), ink('--lamp'), 0.45), card, dark ? 0.3 : 0.45); const blue = ink('--water'); const green = ink('--clean'); const deep = dark ? ground : ink('--line');
  const wall = mix(card, oak, 0.07); const slate = mix(deep, grey, 0.45);
  const white = new THREE.Color(1, 1, 1);
  return { line: dark ? deep : ink('--line'), lineStrength: dark ? 0.6 : 0.55, lamp: white, sun: mix(white, ink('--lamp'), 0.12), bounce: mix(white, oak, 0.25), external: mix(card, ink('--heat'), dark ? 0.2 : 0.16), internal: wall, party: mix(card, grey, 0.4), wallNew: mix(card, red, 0.42), roof: slate, built: mix(card, oak, 0.22), furniture: mix(card, oak, 0.4), furnitureFixed: mix(card, blue, 0.22), pot: mix(card, ink('--heat'), 0.4), floor: mix(oak, card, 0.25), glass: mix(blue, card, 0.35), garageDoor: mix(card, grey, 0.35), marker: ink('--lamp'), labelBg: ink('--sheet'), labelInk: ink('--ink'), markerSoft: mix(ink('--lamp'), card, 0.5), sky: ground, ground: dark ? ink('--raised') : mix(ground, grey, 0.25), ceiling: card, lining: card, frame: card, leaf: mix(oak, deep, 0.12), leafRail: mix(oak, card, 0.25), ironmongery: grey, boundary: green, hedge: mix(green, deep, 0.35) };
}
