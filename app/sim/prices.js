// prices.js - what energy and water cost, and from when.
//
// The prices are real ones: Ofgem's cap, the average across Britain paid
// by Direct Debit, for each quarter, and Severn Trent's metered charges
// for water in and out, both read December 2026. Water before April 2026
// is worked back from that year's rise of 5.4%. The house is invented.
const CAP = [ // from, to, electricity a kWh and a day, gas a kWh and a day
  ['2025-10-01', '2025-12-31', 0.2635, 0.5368, 0.0629, 0.3403], ['2026-01-01', '2026-03-31', 0.2769, 0.5475, 0.0593, 0.3509], ['2026-04-01', '2026-06-30', 0.2467, 0.5721, 0.0574, 0.2909],
  ['2026-07-01', '2026-09-30', 0.2611, 0.5719, 0.0733, 0.2904], ['2026-10-01', '2026-12-31', 0.2632, 0.5483, 0.0797, 0.2968], ['2027-01-01', '2027-03-31', 0.3269, 0.5477, 0.1096, 0.2965],
];
const WATER = [['2025-04-01', '2026-03-31', 0.00388, 0.2876], ['2026-04-01', '2027-03-31', 0.00409, 0.3032]];
const line = (fuel, name) => ([starts_on, ends_on, unit_price, standing]) => ({ fuel, unit_price, standing, starts_on, ends_on, name });
/** One row for each fuel and stretch, oldest first. */
export const PRICES = [...CAP.map(([a, b, e, es]) => line('electricity', 'Variable, by Direct Debit')([a, b, e, es])), ...CAP.map(([a, b, , , g, gs]) => line('gas', 'Variable, by Direct Debit')([a, b, g, gs])), ...WATER.map(line('water', 'Metered, in and out'))];
/** The prices in force on a day, or the nearest there are: { electricity:
 *  { unit, standing }, gas, water: { perLitre, standing } }. */
export function tariffOn(day) {
  const [e, g, w] = ['electricity', 'gas', 'water'].map((fuel) => { const all = PRICES.filter((p) => p.fuel === fuel); return all.findLast((p) => p.starts_on <= day) ?? all[0]; });
  return { electricity: { unit: e.unit_price, standing: e.standing }, gas: { unit: g.unit_price, standing: g.standing }, water: { perLitre: w.unit_price, standing: w.standing } };
}
