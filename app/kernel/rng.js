// rng.js - repeatable chance.
//
// The simulated house must tell the same story twice: a chart drawn on
// one screen has to match the same hour drawn on another, and a test has
// to be able to say what happened. So nothing here calls Math.random.

/** A 32-bit hash of a string. */
export function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
}

/** One number in [0, 1) that belongs to these words, always the same. */
export const chance = (...parts) => hash(parts.join('|')) / 4294967296;
export const between = (lo, hi, ...parts) => lo + (hi - lo) * chance(...parts);
export const pick = (list, ...parts) => list[Math.floor(chance(...parts) * list.length)];

/** Smooth noise in [-1, 1] over a continuous x. */
export function noise(seed, x) {
  const i = Math.floor(x); const f = x - i; const s = f * f * (3 - 2 * f);
  const a = chance(seed, i); const b = chance(seed, i + 1);
  return (a + (b - a) * s) * 2 - 1;
}
