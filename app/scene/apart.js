// apart.js - markers that would sit on each other, eased apart.
//
// Sizes and distances are pixels on the screen. Nothing is moved further
// than `reach` from where it really is, so a marker never leaves its
// room to make space; a crowd past that point may still touch.

/** `list` is [{ x, y, r }]. Gives [[dx, dy]] in the same order. */
export function apart(list, { gap = 2, reach = 30, rounds = 14 } = {}) {
  const at = list.map((p) => [p.x, p.y]);
  for (let k = 0; k < rounds; k++) {
    let still = true;
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
      const want = list[i].r + list[j].r + gap; let dx = at[j][0] - at[i][0]; let dy = at[j][1] - at[i][1]; if (Math.abs(dx) >= want || Math.abs(dy) >= want) continue; let d = Math.hypot(dx, dy); if (d >= want - 0.05) continue;
      // Exactly on top of each other: part them sideways, first one left.
      if (d < 0.01) { dx = 1; dy = 0; d = 1; } const push = (want - Math.hypot(at[j][0] - at[i][0], at[j][1] - at[i][1])) / 2; at[i][0] -= (dx / d) * push; at[i][1] -= (dy / d) * push; at[j][0] += (dx / d) * push; at[j][1] += (dy / d) * push; still = false;
    }
    for (let i = 0; i < at.length; i++) { const dx = at[i][0] - list[i].x; const dy = at[i][1] - list[i].y; const d = Math.hypot(dx, dy); if (d > reach) { at[i][0] = list[i].x + (dx / d) * reach; at[i][1] = list[i].y + (dy / d) * reach; } }
    if (still) break;
  }
  return at.map(([x, y], i) => [x - list[i].x, y - list[i].y]);
}
