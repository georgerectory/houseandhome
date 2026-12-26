// viewer/tags.js - what stands where, named on the solid house. A dot on
// the true spot and the name beside it, moved until no two touch. When
// there is no room left for a name its dot stays, and coming closer or
// turning the house makes room.
import { html, useEffect, useRef } from '../../../vendor/ui.js';
import { laid } from './tag-room.js';

const HIGH = 1.1;
export function Tags({ list, levels, seat }) {
  const box = useRef(null); const lines = useRef(null);
  useEffect(() => {
    const sheet = box.current; const spans = [...sheet.querySelectorAll('span')]; const marks = [...lines.current.querySelectorAll('g')]; const size = spans.map((s) => ({ w: s.offsetWidth, h: s.offsetHeight })); const up = new Map(levels.map((l) => [l.id, l.elevation])); let slots = new Map(); let was = '';
    seat.current = (v) => {
      // A frame can still be drawn after the names have left the page.
      if (!sheet.isConnected) return; const W = sheet.clientWidth; const H = sheet.clientHeight; const points = list.map((p, i) => ({ id: p.thing.id, ...size[i], ...(v.onScreen(p.x, p.y, up.get(p.level) + HIGH) ?? { x: -99, y: -99 }) })); const now = points.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join() + W; if (now === was) return; was = now;
      // The compass and the button keep their corners.
      const out = laid(points, { W, H, keep: [{ x: 0, y: 0, w: 150, h: 52 }, { x: W - 150, y: H - 62, w: 150, h: 62 }] }, slots); slots = new Map([...out].map(([id, o]) => [id, o.slot]));
      points.forEach((p, i) => { const o = out.get(p.id); const s = spans[i]; const [line, dot] = marks[i].children; const gone = !o; marks[i].style.display = gone ? 'none' : ''; s.style.visibility = o?.slot == null ? 'hidden' : 'visible'; if (gone) return; dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); line.style.display = o.slot == null ? 'none' : ''; if (o.slot == null) return; s.style.transform = `translate(${Math.round(o.x)}px, ${Math.round(o.y)}px)`; for (const [k, val] of [['x1', p.x], ['y1', p.y], ['x2', o.x + p.w / 2], ['y2', o.y + p.h / 2]]) line.setAttribute(k, val); });
    };
    return () => { seat.current = null; };
  }, [list, levels]);
  return html`<div class="drawings-tags" ref=${box} aria-hidden="true"><svg ref=${lines}>${list.map((p) => html`<g key=${p.thing.id}><line /><circle r="4.5" data-loose=${p.sure ? null : 'true'} /></g>`)}</svg>${list.map((p) => html`<span key=${p.thing.id}>${p.thing.name}</span>`)}</div>`;
}
