// scenes.js - what a camera would look at, drawn. Never made to look
// like a photograph: it stands in until a real picture is linked.
import { html } from '../../vendor/ui.js';

const hedge = (x1, x2, y) => { let d = `M${x1} ${y}`; for (let x = x1; x < x2; x += 6) d += `q3 ${-5 - ((x * 7) % 4)} 6 0`; return d; };
const boards = Array.from({ length: 27 }, (_, i) => `M${i * 6} 38V56`).join('');
const VIEW = {
  front: { faint: 'M0 44H160M0 48H160M22 100 60 58M138 100 100 58M50 100 70 58M110 100 90 58', line: `M60 60V46M100 60V46M60 49H100M60 57H100M68 49v8M76 49v8M84 49v8M92 49v8M58 46h4M98 46h4${hedge(0, 56, 58)}${hedge(102, 158, 58)}`, lamp: [80, 100] },
  garden: { faint: `${boards}M0 86H160M30 100 44 86M80 100V86M130 100 116 86`, line: `M0 38H160M0 56H160M14 56V34L28 26 42 34V56M24 56V42h8v14M122 62V40M122 46l-7-6M122 44l6-6M108 30a10 10 0 0 1 14-12 10 10 0 0 1 16 10 9 9 0 0 1-6 14H114a8 8 0 0 1-6-12z`, lamp: [80, 100] },
  side: { faint: 'M52 100 70 52M108 100 90 52M60 100 75 52M0 78 70 50M160 78 90 50M0 40 70 42M160 40 90 42', line: 'M0 12 70 36V56L0 92M160 20 90 38V54L160 86M70 54h20M72 54V38h16v16M80 38v16M20 74V58l12-4v15zM18 59l15-6M36 67V54l9-3v12zM35 55l11-4', lamp: [80, 96] },
  bell: { faint: 'M54 100 72 54M106 100 88 54M0 50H160', line: `M0 72 66 57V46L0 54M160 72 94 57V46L160 54M66 57h28M68 57V47h24v10M76 47v10M84 47v10M120 46V16q0-4 5-4h5M130 12v3${hedge(4, 64, 46)}${hedge(96, 116, 46)}`, lamp: [80, 98] },
};
/** One view: `of` front, garden, side or bell; `lit` by the light there. */
export function View({ of, night, rain, lit, someone, label }) {
  const v = VIEW[of] ?? VIEW.side; const id = `security-${of}`;
  return html`<svg class="security__view" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" role="img" aria-label=${label} data-night=${night ? 'true' : null}><defs><radialGradient id=${id}><stop offset="0" class="security__glow" stop-opacity="0.5" /><stop offset="1" class="security__glow" stop-opacity="0" /></radialGradient></defs>
    <rect class="security__sky" width="160" height="100" />${night ? html`<path class="security__faint" d="M128 8a5 5 0 1 0 5 7 4 4 0 0 1-5-7zM30 9h.01M52 16h.01M96 7h.01M108 20h.01M12 20h.01" />` : null}
    ${lit && html`<ellipse cx=${v.lamp[0]} cy=${v.lamp[1]} rx="78" ry="52" fill=${`url(#${id})`} />`}<path class="security__faint" d=${v.faint} /><path class="security__line" d=${v.line} />
    ${someone && html`<path class="security__who" d="M80 62a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM70 92V72q0-7 10-7t10 7V92" />`}${rain && html`<path class="security__faint" d=${Array.from({ length: 34 }, (_, i) => `M${(i * 37) % 164} ${(i * 23) % 96}l-2 6`).join('')} />`}</svg>`;
}
