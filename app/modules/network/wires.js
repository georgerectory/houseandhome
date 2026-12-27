// wires.js - the joining lines of the map, from where things stand on the
// page. Boxes in, strokes out: { base, ways, things }, each stroke being
// { d, by }, with `cut` for one that is broken and `at` for where the cross
// on it goes. No page in here.
//
// Nothing is drawn across a word: a line runs along the top of a way in,
// down the gutter at the left of each column, and in to each thing.

const n = (v) => Math.round(v * 2) / 2; const R = 9; const LANE = 15;
/** Along and then down, or down and then along, with a turned corner. */
const elbow = (x, y, x2, y2) => { const r = Math.min(R, Math.abs(x2 - x), Math.abs(y2 - y)); return r < 1 ? `M${n(x)} ${n(y)}H${n(x2)}` : `M${n(x)} ${n(y)}V${n(y2 - Math.sign(y2 - y) * r)}Q${n(x)} ${n(y2)} ${n(x + r)} ${n(y2)}H${n(x2)}`; };
const down = (x, y, x2, y2) => { const r = Math.min(R, Math.abs(x2 - x), Math.abs(y2 - y)); return `M${n(x)} ${n(y)}H${n(x2 - r)}Q${n(x2)} ${n(y)} ${n(x2)} ${n(y + r)}V${n(y2)}`; };
const mid = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: b.x + b.w, b: b.y + b.h });

/** Things under their way in: the lane down each column, and a turn off it
 *  to each. `from` is where the line leaves the way in. */
function hang(way, from, wide, out) {
  const tops = way.things.filter((t) => !t.under); const at = new Map(way.things.map((t) => [t.id, t])); const cols = new Map(); if (!tops.length) return;
  for (const t of tops) { const k = [...cols.keys()].find((x) => Math.abs(x - t.x) < 3) ?? t.x; if (!cols.has(k)) cols.set(k, []); cols.get(k).push(t); }
  const lanes = [...cols].sort((a, b) => a[0] - b[0]).map(([x, list]) => ({ x: !wide && Math.abs(x - LANE - from.x) < 6 ? from.x : x - LANE, list, end: Math.max(...list.map((t) => t.y)) })); const flat = wide || lanes.length > 1; const y0 = wide ? from.y : Math.max(from.y, way.foot ?? 0);
  if (wide) from = { ...from, x: Math.min(from.x, lanes[0].x - 2) }; const last = lanes.at(-1); const lead = (lane) => (!flat ? `M${n(from.x)} ${n(from.y)}V` : null);
  lanes.forEach((lane) => {
    const stop = lane.end - R; if (!flat) out.base.push({ d: `${lead(lane)}${n(stop)}`, by: way.by }); else if (lane === last) out.base.push({ d: `${wide ? '' : `M${n(from.x)} ${n(from.y)}V${n(y0)}`}${down(from.x, y0, lane.x, stop)}`, by: way.by }); else out.base.push({ d: `M${n(lane.x)} ${n(y0)}V${n(stop)}`, by: way.by });
    for (const t of lane.list) {
      const turn = elbow(lane.x, t.y - R, t.x - 7, t.y); out.base.push({ d: turn, by: way.by, turn: true, cut: t.cut });
      out.things[t.id] = [{ d: `${!flat ? `M${n(from.x)} ${n(from.y)}V${n(t.y - R)}` : `${wide ? '' : `M${n(from.x)} ${n(from.y)}V${n(y0)}`}${lane.x - from.x < 1 ? `M${n(lane.x)} ${n(y0)}V${n(t.y - R)}` : down(from.x, y0, lane.x, t.y - R)}`}${turn.slice(turn.indexOf('Q') < 0 ? turn.length : turn.indexOf('Q'))}`, by: way.by }];
    }
  });
  // One that passes others on has them hanging from it.
  for (const p of way.things) { const kids = way.things.filter((t) => t.under === p.id); if (!kids.length) continue; const end = Math.max(...kids.map((t) => t.y)); out.base.push({ d: `M${n(p.x)} ${n(p.y + 7)}V${n(end - 6)}`, by: way.by }); for (const k of kids) { const d = elbow(p.x, k.y - 6, k.x - 7, k.y); out.base.push({ d, by: way.by, turn: true, cut: k.cut }); let up = p; const trail = []; while (up) { trail.unshift(...(up.under ? [] : out.things[up.id] ?? [])); up = up.under ? at.get(up.under) : null; } out.things[k.id] = [...trail, ...(p.under ? (out.things[p.id] ?? []).slice(1) : []), { d: elbow(p.x, p.y + 7, k.x - 7, k.y), by: way.by }]; } }
}

/** posts: [{ id, box, ways: [{ id, by, link, cut, box, end, foot, things }] }],
 *  the internet first and the router second. A post after those hangs from
 *  the router as its ways do: `link` says by what. */
export function wires(posts, wide) {
  const out = { base: [], posts: {}, ways: {}, things: {} }; const [net, router, ...hubs] = posts; if (!router) return out; const a = mid(net.box); const b = mid(router.box); const gap = 6;
  const line = { d: wide ? `M${n(a.r + gap)} ${n(a.y)}H${n(router.box.x - gap)}` : `M${n(a.x)} ${n(a.b + gap)}V${n(router.box.y - gap)}`, by: 'line', cut: net.cut, at: wide ? [n((a.r + router.box.x) / 2), n(a.y)] : [n(a.x), n((a.b + router.box.y) / 2)] }; out.base.push(line); out.posts.line = [line];
  /** Everything one post holds: its trunk, and a turn off it to each. */
  const spread = (post, list) => {
    if (!list.length) return; const m = mid(post.box); const x = wide ? list[0].box.x - 24 : m.x; const top = wide ? m.y : m.b + gap; const ys = list.map((w) => mid(w.box).y); const end = Math.max(...ys);
    if (wide) out.base.push({ d: `M${n(m.r + gap)} ${n(m.y)}H${n(x)}`, by: 'cable' });
    // A hub further down stands on the same trunk, which goes through it.
    const stops = wide ? [] : hubs.filter((h) => post === router).map((h) => h.box); let from = top; for (const s of [...stops, null]) { const to = s ? s.y - gap : end - R; if (to > from) out.base.push({ d: `M${n(x)} ${n(from)}V${n(to)}`, by: 'cable' }); if (s) { if (hubs.find((h) => h.box === s).cut) out.base.push({ d: `M${n(x)} ${n(to - 18)}V${n(to)}`, by: 'cable', cut: true, at: [n(x), n(to - 9)] }); from = s.y + s.h + gap; } }
    for (const w of list) {
      const y = mid(w.box).y; const level = Math.abs(y - top) < 2; const turn = level ? `M${n(x)} ${n(y)}H${n(w.box.x - gap)}` : elbow(x, y - R, w.box.x - gap, y); if (!w.on) out.base.push({ d: turn, by: w.link ?? 'cable', cut: w.cut, at: [n((x + w.box.x - gap) / 2 + (level ? 0 : 1.5)), n(y)] });
      const lit = [...(wide ? [{ d: `M${n(m.r + gap)} ${n(m.y)}H${n(x)}${level ? '' : `V${n(y - R)}`}`, by: 'cable' }] : [{ d: `M${n(x)} ${n(top)}V${n(y - R)}`, by: 'cable' }]), ...(w.on ? [] : [{ d: turn, by: w.link ?? 'cable' }])]; (w.on ? out.posts : out.ways)[w.id] = lit;
    }
  };
  const asWay = (h) => ({ id: h.id, box: h.box, link: h.link, cut: h.cut, on: !wide }); spread(router, wide ? [...router.ways, ...hubs.map(asWay)] : router.ways);
  if (!wide) for (const h of hubs) { const to = mid(h.box); const seg = { d: `M${n(b.x)} ${n(b.b + gap)}V${n(h.box.y - gap)}`, by: h.link ?? 'cable' }; out.posts[h.id] = [seg]; if (!router.ways.length) out.base.push(seg); void to; }
  for (const h of hubs) spread(h, h.ways);
  for (const p of posts) for (const w of p.ways ?? []) hang(w, wide ? { x: w.end + gap, y: mid(w.box).y } : { x: mid(w.box).x, y: mid(w.box).b + 4 }, wide, out);
  return out;
}
