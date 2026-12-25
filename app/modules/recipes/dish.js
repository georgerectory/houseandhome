// dish.js - a recipe as a drawing: the thing it is cooked or eaten in,
// seen from above, with what goes in it. Worked out from the ingredients
// and always the same for the same recipe. Pure: shapes out, no browser.
import { chance } from '../../kernel/rng.js';
import { curve, ring, glyph, flecks } from './glyphs.js';

export const BOX = 240; const C = BOX / 2; const TAU = Math.PI * 2;
// what the words mean on a plate: [pattern, glyph, size, how many, big]
const SEEN = [
  [/salmon|fish fillet/, 'fillet', 38, (q) => q, true], [/prawn/, 'prawn', 14, () => 8], [/whole chicken/, 'bird', 62, () => 1, true], [/chicken/, 'thigh', 27, () => 5, true], [/mince/, 'crumb', 13, () => 8], [/sausage/, 'sausage', 33, (q) => q, true], [/steak/, 'steak', 34, (q) => q, true], [/bacon/, 'bacon', 24, () => 4],
  [/halloumi/, 'halloumi', 16, () => 5], [/bean/, 'bean', 7.5, () => 15], [/chickpea/, 'chickpea', 6, () => 20], [/potato/, 'potato', 14, () => 9], [/broccoli/, 'floret', 17, () => 5], [/tomatoes$/, 'tomato', 14, () => 5], [/^(?!salt).*pepper/, 'pepper', 15, () => 6],
  [/banana/, 'banana', 12, () => 7], [/lemon/, 'lemon', 13, () => 2], [/onion/, 'onion', 11, () => 4], [/spinach/, 'leaf', 13, () => 6], [/garlic clove/, 'garlic', 6.5, (q) => Math.min(6, q)], [/peas/, 'pea', 4.2, () => 16],
];
const words = (r) => r.ingredients.map((i) => i.label.toLowerCase());
const has = (r, re) => words(r).some((w) => re.test(w));

/** The sauce it sits in, if it does: which wash, how deep. */
function sauce(r) { if (has(r, /lentil/)) return ['light', 0.42]; if (has(r, /curry paste/)) return has(r, /tomato/) ? ['heat', 0.32] : ['power', 0.3]; if (has(r, /tins? chopped tomato/)) return ['heat', 0.42]; return null; }

const within = { round: (r, k = 1) => ({ has: (x, y, pad) => Math.hypot(x - C, y - C) <= r - pad * k, any: (rand) => { const t = rand() * TAU; const q = Math.sqrt(rand()) * r; return [C + Math.cos(t) * q, C + Math.sin(t) * q]; } }), box: (w, h) => ({ has: (x, y, pad) => Math.abs(x - C) <= w - pad && Math.abs(y - C) <= h - pad, any: (rand) => [C + (rand() * 2 - 1) * w, C + (rand() * 2 - 1) * h] }) };
const slab = (w, h, r) => `M${C - w + r} ${C - h}H${C + w - r}a${r} ${r} 0 0 1 ${r} ${r}V${C + h - r}a${r} ${r} 0 0 1 ${-r} ${r}H${C - w + r}a${r} ${r} 0 0 1 ${-r} ${-r}V${C - h + r}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
const S = (d, wash = null, a = 0) => ({ d, wash, a, ink: 'strong' }); const F = (d) => ({ d, ink: 'fine' });

/** What it is in: its lines, and the space inside to put things. */
const VESSEL = {
  plate: () => ({ shapes: [S(ring(C, C, 106)), F(ring(C, C, 103)), S(ring(C, C, 78))], space: within.round(84, 0.82) }),
  bowl: () => ({ shapes: [S(ring(C, C, 100)), F(ring(C, C, 97)), S(ring(C, C, 88))], fill: ring(C, C, 88), space: within.round(86, 0.9) }),
  pan: () => ({ shapes: [S(`M178 171L222 213a7 7 0 0 1 -10 10L169 181Z`), F('M209 210a4 4 0 1 0 6 6 4 4 0 0 0 -6 -6'), S(ring(112, 112, 96)), F(ring(112, 112, 93)), S(ring(112, 112, 84))], fill: ring(112, 112, 84), shift: [-8, -8], space: within.round(82, 0.9) }),
  pot: () => ({ shapes: [S('M24 98C4 100 4 140 24 142'), S('M31 106C17 108 17 132 31 134'), S('M216 98C236 100 236 140 216 142'), S('M209 106C223 108 223 132 209 134'), S(ring(C, C, 98)), F(ring(C, C, 95)), S(ring(C, C, 87))], fill: ring(C, C, 87), space: within.round(85, 0.9) }),
  tray: () => ({ shapes: [S(slab(112, 86, 14)), F(slab(108, 82, 11)), S(slab(100, 74, 8)), F('M16 104V136M224 104V136')], space: within.box(97, 71) }),
};

function jar(r, rand) {
  const out = []; for (const [x, tall] of [[70, 0], [166, 6]]) {
    const w = 42; const top = 62 - tall; const base = 204; const body = `M${x - w} ${top + 22}C${x - w} ${top + 8} ${x - w + 10} ${top + 10} ${x - w + 10} ${top}H${x + w - 10}C${x + w - 10} ${top + 10} ${x + w} ${top + 8} ${x + w} ${top + 22}V${base - 10}a10 10 0 0 1 -10 10H${x - w + 10}a10 10 0 0 1 -10 -10Z`; out.push(S(body));
    const wave = (y) => [0, 1, 2, 3, 4].map((i) => [x - w + 4 + (i * (w * 2 - 8)) / 4, y + (i % 2 ? 3 : -2)]); const band = (y0, y1, wash, a) => S(`${curve(wave(y0))}L${x + w - 4} ${y1}${curve(wave(y1).reverse()).replace('M', 'L')}Z`, wash, a);
    out.push(band(170, 196, 'light', 0.3), band(132, 166, 'power', 0.22), band(104, 129, 'light', 0.12)); const oats = (y0, y1) => flecks(26, (q) => [x - w + 9 + q() * (w * 2 - 22), y0 + q() * (y1 - y0)], rand, 3.4); out.push(oats(140, 160), oats(177, 190), F(curve([[x - 24, 116], [x - 6, 111], [x + 10, 117], [x + 25, 112]])));
    for (let i = 0; i < 4; i++) out.push(...glyph('banana', x - 25 + i * 16.5, 94 + (i % 2) * 4, 9.5, rand() * 3, rand));
    out.push(S(`M${x - w + 6} ${top - 14}h${w * 2 - 12}v14h${-(w * 2 - 12)}Z`), F(`M${x - w + 6} ${top - 8}h${w * 2 - 12}M${x - w + 6} ${top - 4}h${w * 2 - 12}`));
  } return [F('M14 204H226'), ...out];
}
/** A loaf on its board, two slices off. */
function loaf(r, rand) {
  const top = (x, y, w, h) => `M${x} ${y + h}V${y + h * 0.42}C${x - 6} ${y + h * 0.1} ${x + w * 0.16} ${y} ${x + w * 0.5} ${y}S${x + w + 6} ${y + h * 0.1} ${x + w} ${y + h * 0.42}V${y + h}Z`; const nuts = (x, y, w, h, n) => Array.from({ length: n }, () => ({ d: ring(x + 10 + rand() * (w - 20), y + h * 0.3 + rand() * h * 0.6, 2 + rand() * 2.4), wash: 'power', a: 0.7, ink: 'fine' }));
  const slice = (x, y, turn) => { const c = Math.cos(turn); const s = Math.sin(turn); const p = [[-33, 34], [-34, 2], [-40, -14], [-26, -36], [0, -40], [26, -36], [40, -14], [34, 2], [33, 34], [0, 36]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]); return [S(curve(p, true, 0.13), 'light', 0.4), F(curve(p.map(([u, v]) => [x + (u - x) * 0.86, y + (v - y) * 0.86]), true, 0.13)), ...Array.from({ length: 6 }, () => ({ d: ring(x + (rand() - 0.5) * 42, y + (rand() - 0.4) * 44, 1.6 + rand() * 2), wash: 'power', a: 0.7, ink: 'fine' }))]; };
  return [S('M10 162H230L222 176H18Z'), F('M22 169H190'), S('M84 68C80 42 104 34 150 34S224 42 219 70V162H88Z', 'power', 0.42), S(top(66, 46, 62, 116), 'light', 0.36), F(top(72, 54, 50, 106)), ...nuts(66, 46, 62, 116, 7), F('M140 38C150 48 146 56 156 64M166 36C176 46 170 58 182 66M194 40C202 50 200 58 206 66'), ...slice(52, 184, -0.2), ...slice(126, 194, 0.12)];
}

/** Every shape of a recipe, back to front. */
export function dish(recipe) {
  let i = 0; const rand = () => chance(recipe.id, i++); const kind = VESSEL[recipe.picture] ? recipe.picture : recipe.picture === 'jar' ? 'jar' : recipe.picture === 'slice' ? 'slice' : 'plate';
  if (kind === 'jar') return jar(recipe, rand); if (kind === 'slice') return loaf(recipe, rand);
  const v = VESSEL[kind](); const wet = sauce(recipe); const out = [...v.shapes]; const [sx, sy] = v.shift ?? [0, 0]; const put = []; const g = (name, x, y, r, turn, extra) => out.push(...glyph(name, x + sx, y + sy, r, turn, rand, extra)); const soup = /soup/i.test(recipe.name);
  if (wet && v.fill) { out.push({ d: v.fill, wash: wet[0], a: wet[1], ink: 'strong' }); for (let k = 0; k < 5; k++) { const t = rand() * TAU; const q = 30 + rand() * 40; out.push(F(curve([0, 0.3, 0.6, 0.9].map((e) => [C + sx + Math.cos(t + e) * q, C + sy + Math.sin(t + e) * q * 0.96])))); } }
  if (has(recipe, /lentil/)) out.push(flecks(80, (q) => { const [x, y] = v.space.any(q); return [x + sx, y + sy]; }, rand, 2.2));
  // What everything else sits on or beside: pasta in the middle, rice to a side.
  const bed = has(recipe, /pasta|noodle/) ? 'nest' : has(recipe, /\brice\b/) ? 'rice' : null; const eggs = has(recipe, /^eggs?$/); const flat = /omelette/i.test(recipe.name);
  if (bed === 'nest') out.push(...glyph('nest', C + sx, C + sy, 66, 0, rand));
  if (bed === 'rice') { const all = !wet && !has(recipe, /curry/); const [x, y, r] = all ? [C, C, 74] : [C - 34, C - 20, 44]; const pts = Array.from({ length: 11 }, (_, k) => { const t = (k / 11) * TAU; const q = r * (0.94 + rand() * 0.1); return [x + sx + Math.cos(t) * q, y + sy + Math.sin(t) * q * (all ? 1 : 1.12)]; }); out.push(S(curve(pts, true), 'light', 0.05), flecks(all ? 260 : 130, (q) => { const t = q() * TAU; const e = Math.sqrt(q()) * r * 0.9; return [x + sx + Math.cos(t) * e, y + sy + Math.sin(t) * e]; }, rand, 4.6)); if (!all) put.push({ x, y, r: r * 0.98 }); }
  // Whole things first, set out by hand.
  if (soup) { out.push({ d: curve(Array.from({ length: 26 }, (_, k) => { const t = k * 0.52; const q = 4 + k * 1.9; return [C - 16 + Math.cos(t) * q, C - 14 + Math.sin(t) * q * 0.94]; })), ink: 'strong' }, flecks(16, (q) => [C - 66 + q() * 92, C - 62 + q() * 92], rand, 2.4)); out.push(...glyph('bread', 176, 190, 34, 0.35, rand), ...glyph('bread', 206, 156, 30, 0.9, rand)); return out; }
  if (flat) { g('omelette', C, C + 2, 66, -0.25); g('leaf', C - 34, C + 32, 12, 0.7); g('leaf', C + 30, C + 34, 12, 2.4); g('leaf', C - 2, C + 40, 11, 0.1); return out; }
  const folded = has(recipe, /tortilla/) && (/taco/i.test(recipe.name) ? 'taco' : 'wrap');
  if (folded) { const r = folded === 'taco' ? 44 : 58; for (const [x, y, t] of folded === 'taco' ? [[-32, -34, -0.14], [32, -4, 0.1], [-24, 42, -0.06]] : [[-2, -36, -0.32], [2, 0, -0.32], [6, 36, -0.32]]) g(folded, C + x, C + y, r, t); g('lemon', C + (folded === 'taco' ? 46 : -50), C + (folded === 'taco' ? 50 : 48), 13, 0.4); return out; }
  const wants = []; for (const ing of recipe.ingredients) { const w = ing.label.toLowerCase(); if (/tin.*tomato|bread$/.test(w)) continue; const s = SEEN.find(([re]) => re.test(w)); if (!s || (s[1] === 'thigh' && kind !== 'tray' && !wants.push(...Array.from({ length: 8 }, () => ({ kind: 'chunk', r: 13 }))))) continue; if (s[1] === 'thigh' && kind !== 'tray') continue; const count = Math.max(1, Math.round(s[3](ing.quantity ?? 1))); for (let k = 0; k < Math.min(count, 22); k++) wants.push({ kind: s[1], r: s[2] * (s[4] ? 1 : 0.92 + rand() * 0.16), big: s[4], count, k, wash: /white/.test(w) ? 'light' : undefined }); }
  if (eggs && kind === 'pan') for (let k = 0; k < (bed ? 7 : 4); k++) wants.push({ kind: bed ? 'curd' : 'egg', r: bed ? 9 : 25, big: !bed });
  if (eggs && bed === 'nest' && kind === 'bowl') wants.push({ kind: 'yolk', r: 13, count: 1, k: 0, big: true });
  const fits = (x, y, r) => put.reduce((m, p) => Math.min(m, Math.hypot(p.x - x, p.y - y) - (p.r + r) * 0.84), Infinity);
  for (const w of wants.sort((a, b) => b.r - a.r)) {
    let best = null; const long = ['fillet', 'sausage', 'bacon', 'steak'].includes(w.kind); const reach = w.r * (long ? 0.86 : 0.92);
    if (w.big && w.count === 1) best = { x: C, y: C, s: 1 };
    else if (w.big && w.count === 2 && !put.length) { best = { x: C - (kind === 'tray' ? 46 : 0), y: C - (kind === 'tray' ? 6 : 26), s: 1 }; }
    else for (let k = 0; k < 90; k++) { const [x, y] = v.space.any(rand); if (!v.space.has(x, y, reach)) continue; const s = Math.min(fits(x, y, w.r), w.big ? 1e3 : 26); if (!best || s > best.s) best = { x, y, s }; }
    if (w.big && w.count === 2 && w.k === 1 && put.length) best = { x: put[0].x + (kind === 'tray' ? 88 : 4), y: put[0].y + (kind === 'tray' ? 6 : 52), s: 1 };
    if (!best || best.s < -w.r * 0.3) continue; put.push({ x: best.x, y: best.y, r: w.r * (long ? 0.8 : 1) }); g(w.kind, best.x, best.y, w.r, long ? -0.3 + rand() * 0.5 : w.kind === 'floret' ? rand() * 1.2 - 0.6 : ['bird', 'yolk', 'lemon'].includes(w.kind) ? 0.2 : rand() * TAU, w.wash);
  }
  if (has(recipe, /cheddar|parmesan/)) out.push(flecks(34, (q) => { const [x, y] = v.space.any(q); return [C + (x - C) * 0.8 + sx, C + (y - C) * 0.8 + sy]; }, rand, 6, 'tint', 'light'));
  return out;
}
