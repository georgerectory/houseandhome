// allocate.js - the allocation curve, as a pure function.
//
// The database is the AUTHORITY: run_deposit_allocation writes the real
// ledger. This module exists so the front end and the assistant can
// show what a deposit *would* do without writing anything, and so the
// maths is unit-testable without a server.
//
// Two implementations of one rule is exactly the duplication this
// project avoids elsewhere, so it is held honest mechanically:
// tools/parity-check.mjs provisions a real Postgres from
// supabase/schema/, runs both against the same inputs and fails if a
// single micro-pound differs.
//
// The rule:
//   * every open, fundable, costed item gets a share of every deposit
//   * share falls geometrically by PRIORITY RANK, not by cost, so the
//     top item takes the most whether it costs 20 pounds or 4,000
//   * an equal floor share is distributed across all items, which is
//     what guarantees nothing ever reaches zero - a pure geometric tail
//     underflows to nothing once the list gets long
//   * nothing is given more than it still needs: what a cheap thing at
//     the top cannot use goes to the rest, by the same weights
//   * shares sum to the deposit EXACTLY, settled in integer
//     micro-pounds by largest remainder. Only when everything on the
//     list is paid for is any of it left over

export const DEFAULTS = Object.freeze({ decay: 0.85, floorShare: 0.10 });

const MICRO = 1_000_000;
/** Money is compared as whole micro-pounds, as numeric(14,6) does in the
 *  database. Added up as fractions, three thirds of 350 come to
 *  349.99999999999994 and a thing that is paid for never says so. */
const micro = (v) => Math.round(Number(v ?? 0) * MICRO);
const unfunded = (i) => i.targetCost != null && micro(i.allocatedBalance) < micro(i.targetCost);

/**
 * Weight for one rank in a list of n.
 * @param {number} rank 1-based, 1 is the highest priority
 * @param {number} n total items competing
 * @param {number} decay geometric falloff per rank, 0 < decay < 1
 * @param {number} floorShare fraction split equally, 0 <= floorShare < 1
 * @returns {number} share of the deposit, strictly > 0
 */
export function weightForRank(rank, n, decay = DEFAULTS.decay, floorShare = DEFAULTS.floorShare) {
  if (n <= 0) return 0;
  const geoSum = (1 - Math.pow(decay, n)) / (1 - decay);
  return ((1 - floorShare) * Math.pow(decay, rank - 1)) / geoSum + floorShare / n;
}

/**
 * Split a deposit across a ranked list of items.
 *
 * @param {Array<{id:string,title?:string,targetCost?:number,allocatedBalance?:number}>} items
 *        already ordered by priority, highest first
 * @param {number} amount the deposit
 * @param {{decay?:number, floorShare?:number}} [opts]
 * @returns {Array<{id:string,title:string,rank:number,weight:number,amount:number,
 *                  targetCost:number|null,balanceAfter:number,fundedAfter:boolean}>}
 */
export function allocate(items, amount, opts = {}) {
  const decay = opts.decay ?? DEFAULTS.decay;
  const floorShare = opts.floorShare ?? DEFAULTS.floorShare;
  const n = items.length;
  if (!n || !(amount > 0)) return [];

  let left = Math.round(amount * MICRO);
  const rows = items.map((item, i) => ({
    item, rank: i + 1, weight: weightForRank(i + 1, n, decay, floorShare), base: 0,
    need: item.targetCost == null ? Infinity : Math.max(0, micro(item.targetCost) - micro(item.allocatedBalance)),
  }));

  // Whoever would be given more than they need gets what they need and
  // leaves the queue. That raises everybody else's share, so look again.
  let open = rows.filter((r) => r.need > 0);
  for (;;) {
    const all = open.reduce((s, r) => s + r.weight, 0);
    for (const r of open) r.exact = (left * r.weight) / all;
    const full = open.filter((r) => r.need <= r.exact); if (!full.length) break;
    for (const r of full) { r.base = r.need; left -= r.need; }
    open = open.filter((r) => !full.includes(r));
  }

  // Largest-remainder settlement. Without it the floors lose up to n
  // micro-pounds and the ledger stops reconciling to the deposit.
  for (const r of open) { r.base = Math.floor(r.exact); r.frac = r.exact - r.base; left -= r.base; }
  for (const r of [...open].sort((a, b) => (b.frac - a.frac) || (a.rank - b.rank))) { if (left <= 0) break; r.base += 1; left -= 1; }

  return rows.map((r) => {
    const balance = micro(r.item.allocatedBalance) + r.base;
    const target = r.item.targetCost ?? null;
    return {
      id: r.item.id,
      title: r.item.title ?? '',
      rank: r.rank,
      weight: r.weight,
      amount: r.base / MICRO,
      targetCost: target,
      balanceAfter: balance / MICRO,
      fundedAfter: target != null && balance >= micro(target),
    };
  });
}

/**
 * Months until each item is fully funded at a steady contribution.
 * Approximate by construction: it assumes the list does not change,
 * which it always does. Presented as a projection, never a promise.
 */
export function projectFunding(items, monthly, opts = {}, horizonMonths = 120) {
  const state = items.map((i) => ({ ...i, allocatedBalance: i.allocatedBalance ?? 0 }));
  const eta = new Map();
  let open = state.filter(unfunded);

  for (let m = 1; m <= horizonMonths && open.length; m++) {
    for (const row of allocate(open, monthly, opts)) {
      const item = state.find((i) => i.id === row.id);
      item.allocatedBalance = row.balanceAfter;
      if (row.fundedAfter && !eta.has(row.id)) eta.set(row.id, m);
    }
    open = state.filter(unfunded);
  }
  return state.map((i) => ({
    id: i.id,
    title: i.title ?? '',
    targetCost: i.targetCost ?? null,
    monthsToFund: eta.get(i.id) ?? null,
    balanceAfterHorizon: i.allocatedBalance,
  }));
}
