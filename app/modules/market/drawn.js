// drawn.js - one of each kind of thing, in elevation, standing on a
// floor. Bare line while it is being looked for, washed in once we have
// one, so the page fills with colour as the house does.
//
// A shape is [body, detail]: the outline that takes the wash, and the
// thin lines on it. The sheet is 120 by 84 and the floor is at 80.
import { html } from '../../vendor/ui.js';

const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`; const oval = (x, y, a, b = a) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${a * 2} 0a${a} ${b} 0 1 0 ${-a * 2} 0Z`;
const knobs = (...at) => at.map(([x, y]) => oval(x, y, 1.1)).join(''); const across = (x1, x2, ...ys) => ys.map((y) => `M${x1} ${y}H${x2}`).join(''); const down = (y1, y2, ...xs) => xs.map((x) => `M${x} ${y1}V${y2}`).join('');
const legs = (top, ...xs) => xs.map((x) => `M${x} ${top}V80`).join('');

export const SHAPE = {
  sofa: ['M17 44C17 31 22 27 34 27H86C98 27 103 31 103 44ZM5 51a7.5 7.5 0 0 1 15 0V74H7V56.500a7.500 7.500 0 0 1-2-5.500ZM115 51a7.500 7.500 0 0 0-15 0V74h13V56.500a7.500 7.500 0 0 0 2-5.500ZM20 56h80v18H20ZM20 44h80v12H20Z', `M60 27V56M60 56v10M20 66H100${oval(12.5, 51, 3)}${oval(107.5, 51, 3)}M11 74v6M17 74l-1 6M109 74v6M103 74l1 6`],
  armchair: ['M42 42C40 26 46 20 60 20s20 6 18 22ZM30 50a7 7 0 0 1 14 0V74H32V55a7 7 0 0 1-2-5ZM90 50a7 7 0 0 0-14 0V74h12V55a7 7 0 0 0 2-5ZM44 42h32v32H44Z', `M44 56h32M44 65h32${oval(37, 50, 2.6)}${oval(83, 50, 2.6)}M35 74v6M85 74v6`],
  chair: ['M46 22h28l-2 26H48ZM43 48h34v5H43Z', `${down(24, 48, 53, 60, 67)}M47 28h26M46 53l-2 27M74 53l2 27M52 53v20M68 53v20M45 68h30`],
  stool: ['M40 50h40v6H40Z', 'M44 56l-4 24M76 56l4 24M52 56v18M68 56v18M42 70h36'],
  table: ['M14 40h92v5H14ZM22 45h76v7H22Z', `${legs(52, 25, 95)}M28 52v28M92 52v28M34 52v20M86 52v20`],
  side: ['M36 40h48v4H36ZM40 44h40v11H40Z', `${knobs([60, 49.5])}${legs(55, 42, 78)}M47 55v18M73 55v18M43 70h34`],
  desk: ['M16 38h88v5H16ZM20 43h26v33H20ZM74 43h26v33H74ZM46 43h28v9H46Z', `${across(20, 46, 53, 64)}${across(74, 100, 53, 64)}${knobs([33, 48], [33, 58.5], [33, 70], [87, 48], [87, 58.5], [87, 70], [60, 47.5])}M23 76v4M43 76v4M77 76v4M97 76v4`],
  bed: ['M12 26h7v54h-7ZM101 44h7v36h-7ZM19 50h82v18H19ZM19 41c0-3 2-5 5-5h16c3 0 5 2 5 5v9H19Z', 'M19 60h82M45 50v18M12 32h7M101 50h7'],
  wardrobe: ['M31 6h58v5H31ZM34 11h52v65H34Z', `M60 11v65${knobs([57, 46], [63, 46])}M38 16h18v24H38ZM64 16h18v24H64ZM38 46h15M67 46h15M38 46v25h18V52M82 46v25H64V52M37 76v4M83 76v4`],
  chest: ['M29 22h62v4H29ZM32 26h56v49H32Z', `M60 26v13${across(32, 88, 39, 51, 63)}${knobs([46, 32.5], [74, 32.5], [44, 45], [76, 45], [44, 57], [76, 57], [44, 69], [76, 69])}M34 75v5M86 75v5M34 75l4 5M86 75l-4 5`],
  shelves: ['M36 8h48v72H36Z', `${across(36, 84, 24, 42, 60, 75)}${down(12, 24, 41, 45, 50)}${down(29, 42, 66, 71, 76, 80)}M54 14l4 10M40 32v10M45 30v12M49 60V48M53 60V50M57 60V47M72 48h9v12`],
  sideboard: ['M12 36h96v5H12ZM16 41h88v31H16Z', `${down(41, 72, 45, 75)}M45 56h30${knobs([41, 57], [79, 57], [60, 48.5], [60, 64])}M20 46h21v21H20M100 46H79v21h21ZM41 46v21M20 72v8M100 72v8`],
  lamp: ['M44 14h32l9 27H35Z', `M60 41v7${oval(60, 57, 8, 9)}M55 65.500c1 4-3 6-7 9h24c-4-3-8-5-7-9M44 74.500h32V80H44ZM50 14l-5 27M70 14l5 27`],
  standing: ['M46 6h28l7 20H39Z', 'M60 26v49M47 80c0-4 6-5 13-5s13 1 13 5ZM52 6l-3 20M68 6l3 20'],
  pendant: ['M60 26c-14 0-22 9-23 22h46c-1-13-9-22-23-22Z', `M60 0v20M56 20h8v6h-8Z${oval(60, 50, 5, 5)}`],
  rug: ['M30 50h60l20 27H10Z', 'M37 54h46l13 18H24ZM60 57l14 6-14 6-14-6ZM30 50l-20 27M28 47v3M36 47v3M44 47v3M52 47v3M60 47v3M68 47v3M76 47v3M84 47v3M92 47v3M8 80v-3M20 80v-3M32 80v-3M44 80v-3M56 80v-3M68 80v-3M80 80v-3M92 80v-3M104 80v-3M112 80v-3'],
  mirror: [`${oval(60, 42, 22, 30)}`, `${oval(60, 42, 17, 25)}M52 58l14-24M60 60l10-18M57 9c1-3 5-3 6 0M60 4v2`],
  picture: ['M34 18h52v48H34Z', 'M40 24h40v36H40ZM40 52l12-13 8 8 7-6 13 13M60 6L48 18M60 6l12 12'],
  clock: ['M30 74c0-28 8-46 30-46s30 18 30 46ZM24 74h72v6H24Z', `${oval(60, 52, 14)}M60 43v9l6 4M57 24h6v4h-6Z`],
  cutlery: ['M18 34h84v38H18ZM22 22h76l4 12H18Z', `M24 40h72v26H24Z${down(44, 62, 34, 42, 50)}M32 44v5M36 44v5M32 49h4M58 44v18M56 44c4 2 4 8 2 10M66 44v18M64 44c4 2 4 8 2 10M76 52v10M86 52v10${oval(76, 48, 2.4, 4)}${oval(86, 48, 2.4, 4)}M56 72v3h8v-3`],
  pan: ['M28 50h48v24c0 3-2 6-6 6H34c-4 0-6-3-6-6Z', 'M76 56h32v5H76M26 50h52M34 44c0-5 6-3 6-8M48 44c0-5 6-3 6-8M62 44c0-5 6-3 6-8'],
  china: ['M26 60h40c0 11-7 18-15 18H41c-8 0-15-7-15-18ZM76 42h22v6l-3 32H79l-3-32Z', 'M66 63c8-3 11 8-3 9M36 78h20M20 80h52M76 48h22M33 54c0-5 5-3 5-8M46 54c0-5 5-3 5-8'],
  hooks: ['M16 30h88v12H16Z', 'M28 42v6c0 6 9 6 9-1M28 34a2 2 0 1 0 .1 0M50 42v6c0 6 9 6 9-1M50 34a2 2 0 1 0 .1 0M72 42v6c0 6 9 6 9-1M72 34a2 2 0 1 0 .1 0M92 42v6c0 6 9 6 9-1M92 34a2 2 0 1 0 .1 0'],
  stone: ['M34 80V56h52v24ZM28 50h64v6H28ZM40 44c2-12 8-18 20-18s18 6 20 18l4 6H36Z', 'M34 70h52M52 56v14M68 70v10M46 40c4 2 10 2 14 0M62 33l8 5'],
  hearth: ['M22 26h76v7H22ZM27 33h13v47H27ZM80 33h13v47H80ZM40 33h40v10H40Z', 'M44 80V54c0-7 7-11 16-11s16 4 16 11v26M50 74h20M52 74v6M68 74v6M54 74c-3-8 5-9 5-17 6 5 10 10 6 17M16 80h88'],
  curtains: ['M22 14h28c0 22-4 34-14 42l4 24H22ZM98 14H70c0 22 4 34 14 42l-4 24h18Z', `M14 10h92${oval(12, 10, 2.5)}${oval(108, 10, 2.5)}M29 14v36M36 14v34M43 14c0 14-1 24-6 32M91 14v36M84 14v34M77 14c0 14 1 24 6 32M24 56h14M96 56H82M28 58v22M92 58v22`],
  cloth: ['M26 44c10-5 58-5 68 0 4 10 4 24 0 32-10 5-58 5-68 0-4-8-4-22 0-32Z', 'M34 50c12 6 40 6 52 0M34 70c12-6 40-6 52 0M44 53v14M60 55v10M76 53v14'],
  vase: ['M52 34h16c-2 6 12 12 12 26 0 12-6 20-12 20H52c-6 0-12-8-12-20 0-14 14-20 12-26Z', 'M50 34h20M41 56c12 5 26 5 38 0M41 64c12 5 26 5 38 0M58 34C56 22 50 18 44 14M61 34c0-14 2-18 1-28M63 34c2-10 8-14 14-15M44 14c-4 1-5 5-3 8M77 19c4 0 6 4 4 7'],
  tool: ['M34 40h52v8H34ZM56 48h8v32h-8Z', 'M34 44h52M56 54h8M86 40c6 0 8 4 8 8'],
  other: ['M30 44h60v36H30ZM26 36h68v8H26Z', 'M52 52h16v5H52ZM38 44v36M82 44v36'],
};
// The first word that fits, then the drawer it is filed in.
const NAMED = [[/arm ?chair|wing ?back|easy chair/, 'armchair'], [/sofa|settee|couch|settle/, 'sofa'], [/stool|bench|ottoman|footstool|pouffe/, 'stool'], [/chairs?\b/, 'chair'], [/desk|bureau|secretaire/, 'desk'], [/side ?table|bedside|occasional|wine table|console|nightstand|lamp table/, 'side'], [/wardrobe|armoire|linen press/, 'wardrobe'], [/sideboard|dresser|cabinet|cupboard/, 'sideboard'], [/bookcase|book ?shel|shel(f|ves)/, 'shelves'], [/chest|drawers|tallboy|trunk/, 'chest'], [/\bbeds?\b|bedstead/, 'bed'], [/standard lamp|floor lamp|reading lamp/, 'standing'], [/pendant|chandelier|ceiling|lantern/, 'pendant'], [/lamp/, 'lamp'], [/table/, 'table'], [/rug|carpet|runner/, 'rug'], [/curtain|drape/, 'curtains'], [/cushion|blanket|throw|quilt|linen/, 'cloth'], [/mirror/, 'mirror'], [/picture|print|painting|frame/, 'picture'], [/clock/, 'clock'], [/cutlery|canteen/, 'cutlery'], [/\bpans?\b|copper|casserole/, 'pan'], [/china|crockery|plates|mug|glass|tea/, 'china'], [/hooks?|rail|handles?|knobs?|latch/, 'hooks'], [/fire|fender|hearth|grate|mantel/, 'hearth'], [/stone|trough|urn|pots?\b|planter|birdbath|sundial/, 'stone'], [/vase|jug|bowl|ornament|candle/, 'vase']];
const FILED = { seating: 'chair', tables: 'table', storage: 'chest', beds: 'bed', lighting: 'lamp', mirrors_art: 'picture', textiles: 'cloth', kitchen_dining: 'china', hearth: 'hearth', hardware: 'hooks', garden: 'stone', decorative: 'vase' };
export const shapeOf = (kind) => { const n = String(kind?.name ?? '').toLowerCase(); return NAMED.find(([re]) => re.test(n))?.[1] ?? FILED[kind?.category] ?? 'other'; };

/** `have` washes it in. Decoration: the name is always beside it. */
export function Drawn({ kind, have, small }) {
  const [body, detail] = SHAPE[shapeOf(kind)];
  return html`<svg class=${`market-drawn${small ? ' market-drawn--small' : ''}`} viewBox="0 0 120 84" aria-hidden="true" data-have=${have ? '' : null}><path class="market-drawn__body" d=${body} /><path class="market-drawn__on" d=${detail} /></svg>`;
}
