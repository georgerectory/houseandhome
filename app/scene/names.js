// names.js - words over the drawing. Kept as real text, so they are as
// sharp as the rest of the page at any distance and grow with it.
//
// A name that would sit on another, or on more than its room, is left
// out: a plan with some names is read, one with all of them on top of
// each other is not.

export function createNames(host) {
  const all = new Map(); let round = 0; let taken = [];
  const make = (key, kind) => { const el = document.createElement('div'); el.className = `draw__name draw__name--${kind}`; el.append(document.createElement('b'), document.createElement('span')); host.append(el); const n = { el, text: null, sub: null, w: 0, h: 0, at: 0, on: false }; all.set(key, n); return n; };
  return {
    /** `busy` is what the words must keep off, as boxes. */
    begin(busy = []) { round += 1; taken = [...busy]; },
    /** A name at a place on the screen, in pixels. `room` is how wide it
     *  may be. True if there was space for it. */
    put(key, { text, sub = '', x, y, kind = 'room', room = Infinity, edge = null, free = false, inside = null }) {
      const n = all.get(key) ?? make(key, kind); if (n.text !== text || n.sub !== sub) { n.el.firstChild.textContent = text; n.el.lastChild.textContent = sub; n.text = text; n.sub = sub; n.w = n.el.offsetWidth; n.h = n.el.offsetHeight; }
      const box = kind === 'call' ? [x - n.w / 2, y - n.h - 30, x + n.w / 2, y - 30] : [x - n.w / 2, y - n.h / 2, x + n.w / 2, y + n.h / 2]; let [dx, dy] = [0, 0]; if (edge) { dx = Math.max(6 - box[0], Math.min(0, edge[0] - 6 - box[2])); const top = edge[2] ?? 6; if (box[1] < top) dy = kind === 'call' ? Math.min(top - box[1], n.h + 60) : top - box[1]; }
      const clear = free || (n.w <= room && (!inside || (box[0] > 2 && box[1] > 2 && box[2] < inside[0] - 2 && box[3] < inside[1] - 2)) && !taken.some((t) => box[0] < t[2] + 4 && box[2] > t[0] - 4 && box[1] < t[3] + 1 && box[3] > t[1] - 1)); n.at = round; if (n.on !== clear) { n.on = clear; n.el.toggleAttribute('data-on', clear); }
      if (clear) { taken.push(box); n.el.style.transform = `translate(${(box[0] + dx).toFixed(1)}px, ${(box[1] + dy).toFixed(1)}px)`; if (kind === 'call') { n.el.style.setProperty('--at', `${(-dx + n.w / 2).toFixed(1)}px`); n.el.toggleAttribute('data-under', dy > 20); } } return clear;
    },
    end() { for (const n of all.values()) if (n.at !== round && n.on) { n.on = false; n.el.toggleAttribute('data-on', false); } },
    /** The letters have changed size, so every width is asked again. */
    again() { for (const n of all.values()) n.text = null; },
    dispose() { for (const n of all.values()) n.el.remove(); all.clear(); },
  };
}
