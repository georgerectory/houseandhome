// tables.js - the household's collections, and the table behind each.
//
// `closed` is what "remove" means here. `cols` are the only columns the
// app may write, and match the grants in supabase/schema/99_access.sql;
// tests/unit/tables.test.mjs holds the two together. `from` is a view to
// read instead, where the plain table would say too much.
import { now } from './now.js';
// `panel` lists are read through home_for_panel() on a wall panel.
export const TABLES = {
  people: { table: 'home_people', panel: true, closed: { status: 'closed' }, cols: ['name', 'initials', 'kind', 'relation', 'birthday', 'phone', 'email', 'address', 'card_list', 'presents', 'trade', 'have_back', 'looks_after', 'notes', 'status'], defaults: () => ({ kind: 'contact', status: 'active', card_list: false }) },
  products: { table: 'consumables', closed: { status: 'closed' }, numbers: ['typical_price', 'pack_qty', 'stock'], cols: ['name', 'aisle', 'pack_label', 'pack_qty', 'unit', 'typical_price', 'reorder_interval_days', 'last_bought_on', 'shop', 'shop_ref', 'stock', 'keeps_days', 'is_staple', 'status'], defaults: () => ({ status: 'active', aisle: 'Other', shop: 'Supermarket' }) },
  prices: { table: 'home_prices', closed: { status: 'closed' }, numbers: ['price', 'pack_qty'], cols: ['product_id', 'shop', 'price', 'pack_qty', 'pack_label', 'seen_on', 'url', 'status'] },
  basket: { table: 'home_basket', closed: { state: 'dropped' }, times: ['at'], numbers: ['quantity', 'price'], cols: ['product_id', 'label', 'aisle', 'quantity', 'price', 'state', 'until', 'source', 'added_by', 'order_id', 'at'], defaults: () => ({ state: 'wanted', quantity: 1, source: 'asked', at: now() }) },
  orders: { table: 'home_orders', panel: true, closed: { status: 'cancelled' }, numbers: ['total'], cols: ['shop', 'label', 'placed_on', 'arrives_on', 'total', 'status'], defaults: () => ({ status: 'placed' }) },
  recipes: { table: 'recipes', closed: { status: 'closed' }, cols: ['name', 'picture', 'serves', 'prep_minutes', 'cook_minutes', 'tags', 'steps', 'note', 'source', 'liked', 'status'], nested: 'ingredients', nestedSelect: 'ingredients:recipe_ingredients(label, quantity:amount, unit, words:quantity, product_id:consumable_id, basic, sort, status)', saves: 'home_save_recipe' },
  meals: { table: 'home_meals', closed: { status: 'dropped' }, cols: ['on_date', 'meal', 'recipe_id', 'label', 'cook', 'servings', 'status'], defaults: () => ({ meal: 'dinner', servings: 2, status: 'planned' }) },
  chores: { table: 'home_chores', closed: { status: 'closed' }, cols: ['title', 'rooms', 'every_days', 'minutes', 'order', 'importance', 'kind', 'months', 'assigned_to', 'last_done_on', 'status'], defaults: () => ({ status: 'active', rooms: [], every_days: 7, minutes: 10, order: 2, importance: 3, kind: 'clean' }) },
  chore_logs: { table: 'home_chore_logs', closed: { undone: true }, cols: ['chore_id', 'done_on', 'done_by', 'skipped', 'undone'] },
  events: { table: 'scheduled_events', from: 'home_events', closed: { status: 'cancelled' }, times: ['starts_at', 'ends_at'], cols: ['title', 'starts_at', 'ends_at', 'all_day', 'kind', 'location', 'people', 'blocks', 'notes', 'status', 'repeats', 'repeats_until', 'skips'], defaults: () => ({ kind: 'other', people: [], all_day: false, status: 'planned', skips: [] }) },
  occasions: { table: 'home_occasions', closed: { status: 'closed' }, cols: ['title', 'month', 'day', 'kind', 'presents', 'cards', 'status'], defaults: () => ({ kind: 'other', status: 'active' }) },
  gifts: { table: 'home_gifts', closed: { status: 'closed' }, numbers: ['price'], cols: ['person_id', 'occasion', 'year', 'idea', 'price', 'url', 'state', 'bought_by', 'hidden_from', 'status'], defaults: () => ({ state: 'idea', status: 'active' }) },
  budgets: { table: 'home_present_budgets', closed: { status: 'closed' }, numbers: ['amount'], cols: ['person_id', 'amount', 'status'], defaults: () => ({ status: 'active' }) },
  cards: { table: 'home_cards', closed: { status: 'closed' }, cols: ['person_id', 'occasion', 'year', 'state', 'from_them', 'status'], defaults: () => ({ state: 'to_write', status: 'active' }) },
  goals: { table: 'home_goals', closed: { status: 'closed' }, numbers: ['target', 'start_value'], cols: ['owner', 'title', 'kind', 'target', 'unit', 'start_value', 'starts_on', 'year', 'private', 'note', 'sort', 'status'], defaults: () => ({ kind: 'once', target: 1, private: false, status: 'active' }) },
  goal_logs: { table: 'home_goal_logs', closed: { undone: true }, numbers: ['value'], cols: ['goal_id', 'on_date', 'value', 'undone'] },
  bills: { table: 'bills', from: 'home_bills', closed: null, numbers: ['amount', 'previous_amount'], cols: [] },
  logins: { table: 'home_logins', closed: { status: 'closed' }, cols: ['service', 'category', 'where_kept', 'two_step', 'reviewed_on', 'notes', 'status'], defaults: () => ({ status: 'active' }) },
  records: { table: 'home_records', from: 'home_records_here', panel: true, closed: { status: 'closed' }, cols: ['title', 'kind', 'device', 'starts_on', 'ends_on', 'url', 'notes', 'status'], defaults: () => ({ status: 'active' }) },
  inbox: { table: 'home_inbox', closed: { status: 'closed' }, times: ['at'], cols: ['text', 'at', 'by', 'status'], defaults: () => ({ status: 'open', at: now() }) },
  spend: { table: 'home_spend', closed: { status: 'closed' }, numbers: ['amount'], cols: ['on_date', 'amount', 'what', 'shop', 'category', 'paid_by', 'order_id', 'bill_id', 'source', 'ref', 'hidden_from', 'status'], defaults: () => ({ category: 'other', source: 'typed', status: 'active' }) },
  readings: { table: 'home_readings', from: 'home_meter_readings', closed: { status: 'closed' }, numbers: ['value'], cols: ['meter', 'on_date', 'value', 'unit', 'estimated', 'new_meter', 'note', 'status'], defaults: () => ({ unit: 'kwh', estimated: false, new_meter: false, status: 'active' }) },
  setup: { table: 'home_setup', from: 'home_setup_here', closed: { state: 'open' }, cols: ['key', 'state', 'on_date', 'by'], defaults: () => ({ state: 'done' }) },
  // Read only: rates are written in conversation, days by the house's own
  // computer, and what the work cost with the job it was for.
  rates: { table: 'home_tariffs', from: 'home_rates', closed: null, numbers: ['unit_price', 'standing'], cols: [] },
  days: { table: 'home_days', from: 'home_use', closed: null, numbers: ['electricity_kwh', 'gas_kwh', 'water_l', 'cost', 'indoors_c', 'outdoors_c', 'humidity', 'degree_days', 'data_gb', 'online_share'], cols: [], byHub: true },
  works: { table: 'spend_events', from: 'home_work_spend', closed: null, numbers: ['amount'], cols: [] },
};
