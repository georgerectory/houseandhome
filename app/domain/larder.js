// larder.js - the ordinary things a home for two buys again and again, to
// start a list from. No price is given and none is known. How often is a
// first guess, put right by saying when something runs out.
const L = (aisle, ...things) => things.map(([name, days, first = false]) => ({ name, aisle, days, first }));
/** `first` is ticked to begin with. The names are the ones the recipes in
 *  data/cookbook.js cook from, so what a dinner needs is found here. */
export const LARDER = [
  ...L('Fresh', ['Bananas', 6, true], ['Broccoli', 7], ['Garlic', 21, true], ['Lemons', 14], ['Onions', 14, true], ['Peppers', 7], ['Potatoes', 14, true], ['Spinach', 7], ['Tomatoes', 7, true]),
  ...L('Bakery', ['Bread', 4, true], ['Tortilla wraps', 14]),
  ...L('Meat and fish', ['Bacon', 14], ['Beef mince', 14], ['Chicken thighs', 7], ['Salmon fillets', 14]),
  ...L('Dairy and eggs', ['Butter', 14, true], ['Cheddar', 14, true], ['Eggs', 10, true], ['Greek yoghurt', 7], ['Milk', 5, true]),
  ...L('Frozen', ['Frozen peas', 45], ['Frozen prawns', 30]),
  ...L('Cupboard', ['Chickpeas', 40], ['Chopped tomatoes', 21, true], ['Coconut milk', 30], ['Curry paste', 60], ['Honey', 91], ['Noodles', 30], ['Oats', 30], ['Olive oil', 61, true], ['Pasta', 21, true], ['Red lentils', 61], ['Rice', 45, true], ['Soy sauce', 91]),
  ...L('Drinks', ['Coffee', 30, true], ['Tea bags', 40, true]),
  ...L('Household', ['Bin bags', 91, true], ['Dishwasher tablets', 30], ['Kitchen roll', 28, true], ['Laundry liquid', 61, true], ['Washing-up liquid', 40, true]),
  ...L('Bathroom', ['Hand soap', 61, true], ['Shampoo', 61, true], ['Toilet rolls', 21, true], ['Toothpaste', 45, true]),
];
const KEEPS = { Fresh: 7, Bakery: 7, 'Meat and fish': 3, 'Dairy and eggs': 10 };
/** Two names for one thing, for finding what is already kept. */
export const sameName = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
const stem = (s) => String(s ?? '').trim().toLowerCase().replace(/(es|s)$/, '');
/** The aisle for something typed by hand, or null. */
export const aisleOf = (label) => LARDER.find((t) => stem(t.name) === stem(label))?.aisle ?? null;
/** A row to keep for it. `usual` is bought again and again; without it the
 *  thing is only known, so that a recipe can find its aisle. */
export const asProduct = (t, usual = true) => ({ name: t.name, aisle: t.aisle, keeps_days: KEEPS[t.aisle] ?? null, is_staple: usual, reorder_interval_days: usual ? t.days : null });
/** What of it is not one of this household's usuals yet. */
export const notYet = (products) => LARDER.filter((t) => !products.some((p) => p.status !== 'closed' && p.is_staple && sameName(p.name, t.name)));
