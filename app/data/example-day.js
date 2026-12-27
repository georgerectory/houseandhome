// example-day.js - the example's lists on a day when something is up.
//
// Each takes every list and gives back the ones that differ that day. What
// the running house does meanwhile is in home/situations.js, which also
// says what each is called. Invented, like the rest of the example.
import { addDays, atClock, dowOf } from '../kernel/time.js';

const edit = (list, test, next) => list.map((r) => (test(r) ? { ...r, ...(typeof next === 'function' ? next(r) : next) } : r));
const LONG = 'The very long name somebody typed in one go without a thought for how wide a telephone is, and then added to';
const ONE_WORD = 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch';

const DAYS = {
  away(all, { ago, on, whole, T }) {
    const gone = (day) => day > ago(4) && day < on(3); const kept = all.spend.filter((s) => s.bill_id || s.on_date <= ago(4));
    return {
      meals: [...all.meals.filter((m) => !gone(m.on_date)), ...[-3, -2, -1, 0, 1, 2].map((d) => ({ id: `as-m${d}`, on_date: on(d), meal: 'dinner', recipe_id: null, label: 'Away', servings: 2, status: d < 0 ? 'cooked' : 'planned' }))],
      events: [...edit(all.events, (e) => e.starts_at < atClock(on(3), 0) && e.title !== 'Bins out', { status: 'cancelled' }), whole('Away', -4, 3, ['alex', 'sam'])],
      spend: [...kept, ...[[4, 62.4, 'Petrol', 'Services on the main road', 'transport'], [3, 47.2, 'Food for the cottage', 'Village shop', 'holidays'], [2, 58.5, 'Lunch by the sea', 'The Net Loft', 'holidays'], [1, 21, 'Boat trip', 'Harbour Boats', 'holidays']].map(([d, amount, what, shop, category]) => ({ id: `as-s${d}`, on_date: ago(d), amount, what, shop, category, paid_by: d % 2 ? 'sam' : 'alex', source: 'typed', status: 'active' }))],
      chore_logs: all.chore_logs.filter((l) => l.done_on <= ago(4)), chores: edit(all.chores, (c) => c.last_done_on > ago(4), { last_done_on: ago(4) }), goal_logs: all.goal_logs.filter((l) => l.on_date <= ago(4)), basket: all.basket.filter((b) => b.source === 'occasion'), orders: edit(all.orders, (o) => o.status === 'placed' && o.arrives_on >= T, { arrives_on: on(1) }),
    };
  },
  guest(all, { on, whole, sunday }) {
    return { events: [...edit(all.events, (e) => e.title === 'Lunch with Rosa', { status: 'cancelled' }), whole('Rosa staying', -1, sunday)], meals: edit(all.meals, (m) => m.on_date >= on(-1) && m.on_date <= on(sunday), { servings: 3 }) };
  },
  ill(all, { on, T }) {
    return { chores: edit(all.chores, (c) => c.assigned_to === 'sam', { assigned_to: 'alex' }), meals: edit(all.meals, (m) => m.on_date === T, { recipe_id: null, label: 'Soup', cook: 'alex' }), events: edit(all.events, (e) => e.people.includes('sam') && e.starts_at < atClock(on(2), 0), { status: 'cancelled' }), goal_logs: all.goal_logs.filter((l) => l.goal_id !== 'gym' || l.on_date < on(-1)) };
  },
  nights(all, { on, event }) {
    return { events: [...all.events, ...[-3, -2, -1, 0, 1].map((d) => event('Alex working nights', d, 21.5, 9.5, { people: ['alex'] }))], meals: edit(all.meals, (m) => m.on_date >= on(-3) && m.on_date <= on(1), { cook: 'sam' }) };
  },
  leak(all, { event }) { return { events: [...all.events, event('Plumber, the kitchen sink', 1, 8.5, 1, { kind: 'service', notes: 'Hollis Plumbing' })] }; },
  frost(all, { event }) { return { events: [...all.events, event('Engineer, the boiler', 0, 14, 2, { kind: 'service', notes: 'Hollis Plumbing' })] }; },
  quiet(all, { want }) { return { basket: [...all.basket, want('Battery for the back door, CR2')] }; },
  late(all, { ago }) {
    const water = all.bills.find((b) => b.name === 'Water'); const paid = all.spend.findLast((s) => s.bill_id === water.id); const again = paid.on_date < ago(2) ? addDays(paid.on_date, 2) : paid.on_date;
    return { orders: [...all.orders, { id: 'as-o', shop: 'Lamp and Shade', label: 'Bedside lamp', placed_on: ago(13), arrives_on: ago(6), total: 64, status: 'placed' }], spend: [...all.spend, { ...paid, id: 'as-w', on_date: again }, { id: 'as-l', on_date: ago(13), amount: 64, what: 'Bedside lamp', shop: 'Lamp and Shade', category: 'home', paid_by: 'sam', order_id: 'as-o', source: 'typed', status: 'active' }] };
  },
  clocks(all, { whole }) { return { events: [...all.events, whole('Clocks go forward an hour', 0, 0)] }; },
  leap(all, { T, year }) {
    const ines = { id: 'as-ines', name: 'Ines', initials: 'I', kind: 'contact', relation: 'Friend', birthday: '1996-02-29', card_list: true, presents: true, status: 'active' };
    return { people: [...all.people, ines], gifts: [...all.gifts, { id: 'as-g', person_id: ines.id, occasion: 'birthday', year, idea: 'A good umbrella', price: 24, state: 'wrapped', bought_by: 'sam', hidden_from: null, status: 'active' }], cards: [...all.cards, { id: 'as-c', person_id: ines.id, occasion: 'christmas', year: T.slice(5) < '09-01' ? year - 1 : year, state: 'posted', from_them: true }] };
  },
  christmas(all, { on, event }) {
    const dinner = (d, label, servings) => ({ id: `as-m${d}`, on_date: on(d), meal: 'dinner', recipe_id: null, label, cook: 'alex', servings, status: 'planned' });
    return { meals: [...all.meals.filter((m) => m.on_date < on(0) || m.on_date > on(2)), { ...dinner(0, 'Christmas lunch', 8), id: 'as-lunch', meal: 'lunch' }, dinner(0, 'Cold cuts and cheese', 4), dinner(1, 'Leftovers', 4), dinner(2, 'Leftovers', 2)], events: [...edit(all.events, (e) => e.starts_at < atClock(on(5), 0), { status: 'cancelled' }), event('Christmas lunch, eight of us', 0, 13, 4, { people: ['alex', 'sam'] }), event('Bins out, moved from Friday', 2, 19, 0.5, { kind: 'seasonal' })], orders: edit(all.orders, (o) => o.status === 'placed', { arrives_on: on(4) }) };
  },
  messy(all, { ago, on, event, want, year }) {
    const many = (n, make) => Array.from({ length: n }, (_, i) => ({ id: `as-${make.name || 'x'}${i}`, status: 'active', ...make(i) })); const name = (i, word) => (i % 5 === 0 ? `${word} ${i + 1}. ${LONG}` : i % 5 === 1 ? ONE_WORD : `${word} ${i + 1}`);
    const blank = { notes: null, phone: null, email: null, address: null }; const none = (list, keys) => list.map((r, i) => (i % 4 === 3 ? { ...r, ...Object.fromEntries(keys.map((k) => [k, null])) } : r));
    return {
      people: [...none(all.people, ['phone', 'address', 'notes', 'relation']).map((p) => (p.kind === 'member' ? { ...p, looks_after: [] } : p)), ...many(70, function who(i) { return { ...blank, name: name(i, 'Cousin'), initials: null, kind: 'contact', relation: i % 3 ? null : LONG, birthday: i % 4 ? null : `19${50 + (i % 50)}-${on(i).slice(5) === '02-29' ? '02-28' : on(i).slice(5)}`, card_list: i % 2 === 0, trade: i % 9 === 0, looks_after: [], presents: true }; })],
      products: [...none(all.products, ['typical_price', 'pack_qty', 'unit', 'last_bought_on', 'reorder_interval_days']), ...many(120, function thing(i) { return { name: name(i, 'Tin of something'), aisle: 'Other', shop: i % 3 ? 'Supermarket' : LONG, typical_price: i % 2 ? null : i, pack_qty: null, pack_label: null, unit: null, reorder_interval_days: null, last_bought_on: null, is_staple: i % 6 === 0 }; })],
      basket: [...all.basket, ...Array.from({ length: 60 }, (_, i) => ({ ...want(name(i, 'Something')), id: `as-b${i}`, aisle: i % 2 ? null : 'Other', price: i % 7 ? null : 1234.5, quantity: i % 9 ? 1 : 144, added_by: null }))],
      orders: [...all.orders, ...many(14, function parcel(i) { return { shop: i % 3 ? 'Amazon' : LONG, label: i % 4 ? name(i, 'Parcel') : null, placed_on: ago(i), arrives_on: i % 2 ? on(i) : null, total: i % 3 ? null : 9999.99, status: 'placed' }; })],
      meals: [...all.meals, ...[0, 0, 1, 5].map((d, i) => ({ id: `as-m${i}`, on_date: on(d), meal: 'dinner', recipe_id: i === 2 ? 'gone' : null, label: i === 3 ? null : name(i, 'Dinner'), cook: null, servings: i ? 2 : 14, status: 'planned' }))],
      chores: [...all.chores, ...many(40, function job(i) { return { title: name(i, 'Job'), rooms: [], every_days: i % 5 ? 7 : 365, minutes: i % 4 ? 10 : 480, order: 2, importance: 3, kind: 'clean', months: null, assigned_to: null, last_done_on: null }; })],
      events: [...all.events, ...Array.from({ length: 45 }, (_, i) => event(name(i, 'Something on'), i < 14 ? 0 : i - 14, i % 24, i % 6 ? 1 : 0, { people: i % 2 ? [] : ['alex', 'sam'], notes: i % 7 ? null : LONG }))],
      gifts: [...all.gifts, ...many(30, function gift(i) { return { person_id: all.people[2 + (i % 5)].id, occasion: 'birthday', year, idea: name(i, 'Idea'), price: i % 2 ? null : 40, url: null, state: 'idea', bought_by: null, hidden_from: null }; })],
      goals: [...all.goals, ...many(16, function goal(i) { return { owner: i % 3 ? null : 'alex', title: name(i, 'Goal'), kind: ['weekly', 'count', 'measure', 'once', 'avoid'][i % 5], target: i % 4 ? 3 : 100000, unit: null, start_value: null, starts_on: null, year, private: false, note: i % 5 ? null : LONG }; })],
      bills: [...all.bills, ...Array.from({ length: 24 }, (_, i) => ({ id: `as-bill${i}`, name: name(i, 'Payment'), category: 'other', amount: i % 3 ? null : 12345.67, cadence: i % 2 ? 'monthly' : 'annual', next_due_on: i % 4 ? on(i * 9) : null, starts_on: null, is_active: true, confidence: 'carried_over', provider: null }))],
      records: [...all.records, ...many(40, function kept(i) { return { title: name(i, 'Paper'), kind: ['manual', 'warranty', 'papers', 'where'][i % 4], device: null, starts_on: null, ends_on: i % 6 ? null : on(i - 20), notes: i % 3 ? null : LONG }; })],
      logins: [...all.logins, ...many(30, function login(i) { return { service: name(i, 'Service'), category: i % 3 ? 'Other' : LONG, where_kept: null, two_step: null, reviewed_on: null, notes: null }; })],
      inbox: [...all.inbox, ...Array.from({ length: 20 }, (_, i) => ({ id: `as-i${i}`, text: i % 2 ? `${LONG} ${LONG} ${LONG}` : ONE_WORD, at: atClock(ago(i), 600), by: null, status: 'open' }))],
      spend: [...all.spend, ...Array.from({ length: 60 }, (_, i) => ({ id: `as-s${i}`, on_date: ago(1 + (i % 20)), amount: i % 10 ? 7.5 : 12345.67, what: name(i, 'Card payment'), shop: null, category: 'other', paid_by: null, source: 'typed', status: 'active' }))],
    };
  },
};

/** The example's lists on the day called `as`, or as they are. */
export function onSuchADay(as, all, T) {
  if (!Object.hasOwn(DAYS, as ?? '')) return all; const on = (n) => addDays(T, n); const at = (d, h) => atClock(on(d), Math.round(h * 60));
  const event = (title, d, h, hours, x = {}) => ({ id: `as-e-${title.slice(0, 40)}-${d}-${h}`, title, starts_at: at(d, h), ends_at: at(d, h) + hours * 3600e3, all_day: false, kind: 'other', people: [], status: 'planned', ...x });
  const whole = (title, from, to, people = []) => event(title, from, 0, 0, { all_day: true, ends_at: at(to, 23.98), people }); let sunday = 1; while (dowOf(on(sunday))) sunday += 1;
  return { ...all, ...DAYS[as](all, { T, on, ago: (n) => on(-n), event, whole, sunday, year: +T.slice(0, 4), want: (label) => ({ id: `as-b-${label}`, product_id: null, label, aisle: 'Other', quantity: 1, state: 'wanted', at: atClock(T, 480), source: 'asked', added_by: 'alex' }) }) };
}
export const UNLIKE = Object.keys(DAYS);
