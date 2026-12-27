// plans.js - the rows behind Plans: the house being worked on, the road
// to the next one, and the second-hand hunt.
//
// Read only. These are written in conversation, and the database refuses
// a browser that tries. Three sets, each fetched the first time a screen
// asks and kept until the reader changes house. Signing out loads the
// page afresh, so nothing read here outlives the person who read it:
//
//   const { data, error, busy } = usePlans('house' | 'road' | 'market')
//
// Example mode reads the invented sets in data/fixtures; live mode reads
// Supabase. The shapes are the same, and a failed read is an error to
// show, never an empty list.
import { signal, effect, untracked, useEffect } from '../vendor/ui.js';
import { ROAD_SHAPE, columns } from './road-shape.js';
import { wantedRef, chooseProperty, scopeTo, ACTIVE_ONLY_VIEWS, onlyActive } from './property-choice.js';
import * as prefs from './prefs.js';
import { database, mode } from './session.js';
import { plansMoved } from './store.js';
import { whole } from './whole.js';
import { BLANK, emptied } from './as.js';

const sets = { house: signal({ busy: false, data: null, error: null }), road: signal({ busy: false, data: null, error: null }), market: signal({ busy: false, data: null, error: null }) };
const none = signal({ busy: false, data: null, error: null });
const fixture = async (name) => { const r = await fetch(new URL(`../../data/fixtures/${name}.json`, import.meta.url)); if (!r.ok) throw new Error(`The example did not load (${r.status}).`); const d = await r.json(); return BLANK ? emptied(d) : d; };
const reading = {
  async house() { if (mode.value === 'live' && !BLANK) return readHouse(await database()); const d = await fixture('demo'); const list = d.properties ?? (d.property ? [d.property] : []); const choice = chooseProperty(list, wantedRef()); return scopeTo(d, choice, choice.properties.find((p) => p.status === 'active')?.id ?? d.property?.id); },
  async road() { return mode.value === 'live' && !BLANK ? readRoad(await database()) : fixture('road-ahead'); },
  async market() { return mode.value === 'live' && !BLANK ? readMarket(await database()) : fixture('marketplace'); },
};
export async function loadPlans(which, { again = false } = {}) {
  const s = sets[which]; if (!again && (s.value.busy || s.value.data)) return s.value; s.value = { busy: true, data: s.value.data, error: null };
  try { s.value = { busy: false, data: await reading[which](), error: null }; } catch (e) { s.value = { busy: false, data: null, error: e.message }; } return s.value;
}
/** What was changed in conversation while a page is open is read again
 *  behind it. If that fails, what is on the screen stays and the next
 *  look, or the next visit, tries again. */
const stale = new Set();
async function again(which) {
  const s = sets[which]; if (!s.value.data || s.value.busy) return; const was = s.value;
  try { const data = await reading[which](); if (s.value === was) s.value = { busy: false, data, error: null }; stale.delete(which); } catch { stale.add(which); }
}
effect(() => { const moved = plansMoved.value; untracked(() => { for (const w of new Set([...moved, ...stale])) if (sets[w]) again(w); }); });
/** Which house Plans is about. Remembered on this device. */
export function chooseHouse(ref) { prefs.set('hh-property', ref); loadPlans('house', { again: true }); }
export function usePlans(which) { const s = sets[which] ?? none; useEffect(() => { if (!which) return; if (stale.has(which)) again(which); else loadPlans(which); }, [which]); return s.value.busy || s.value.data || s.value.error ? s.value : { busy: true, data: null, error: null }; }

async function readHouse(sb) {
  // THE HOUSE. Exactly one property is active, committed or owned, and
  // every default view shows it plus the household's own rows. The views
  // filter in Postgres (in_default_scope); the base tables are filtered
  // here by the same rule, so a candidate being worked up alongside
  // never leaks into the roadmap, the budget or the shopping list.
  //
  // A CANDIDATE can be chosen with the switcher (core/property-choice.js).
  // Its base-table rows are filtered here by its own id; the derived
  // views are computed in Postgres for the active house only, so they
  // are emptied below rather than shown against the wrong house.
  const { data: houses, error: propertyError } = await sb.from('properties')
    .select('id, ref, name, status, address_line, postcode, offer_status, guide_price, walk_away_price, building_key, map_lat, map_lon')
    .in('status', ['active', 'committed', 'owned', 'candidate']).order('ref');
  if (propertyError) throw new Error(`Could not read the database - properties: ${propertyError.message}`);
  const choice = chooseProperty(houses ?? [], wantedRef());
  const { property } = choice;
  const scoped = (q) => (property
    ? q.or(`property_id.is.null,property_id.eq.${property.id}`)
    : q.is('property_id', null));

  const [rooms, items, bills, assets, storage, inventory, settings, prices,
    carried, accounts, shopping, totals, stock, review, links, docs, theme, ready, diary, rollup, facts, secondHand, notes] = await Promise.all([
    whole(scoped(sb.from('rooms').select('*')).order('id')),
    whole(scoped(sb.from('work_items').select('*')).order('priority').order('id')),
    whole(scoped(sb.from('bills').select('*').eq('is_active', true)).order('id')),
    whole(sb.from('assets').select('*').order('id')),
    whole(sb.from('storage_locations').select('*').order('id')),
    whole(sb.from('inventory_items').select('*').order('id')),
    sb.from('allocation_settings').select('*').maybeSingle(),
    whole(sb.from('price_references').select('*').order('id')),
    // Only what is still unreviewed: a line that has been dealt with has
    // left the prompt sheet, and showing it again would ask the owner to
    // decide something they have already decided.
    whole(sb.from('carried_finance').select('*').eq('review_status', 'pending').order('id')),
    whole(sb.from('accounts').select('*').eq('is_active', true).order('id')),
    // THE DERIVED VIEWS. These were written, tested and then never read
    // by the site, which queried the base tables and re-derived a worse
    // answer client-side. shopping_list knows which purchases are
    // dormant, which are hire and which are already owned; the page
    // summing work_items directly knew none of it and totalled all
    // three into one number.
    sb.from('shopping_list').select('*'),
    sb.from('shopping_totals').select('*'),
    sb.from('stock_plan').select('*').not('status', 'in', '(complete,dropped)'),
    sb.from('review_queue').select('*').order('review_score', { ascending: false }),
    // The edges. Without them the client cannot see why anything is on
    // the list, which is what made the view necessary in the first place.
    whole(sb.from('knowledge_links').select('*').is('valid_to', null).order('id')),
    // THE DOCUMENT. Sections in reading order, so plan.html can render
    // the handbook rather than linking to a PDF that nothing can query
    // and nothing keeps in step. Only the house in view's own handbook:
    // household-wide documents (Road Ahead's plan, the Rectory kit's
    // text) are reference for Claude through the connector, not reading
    // for this page, and with no house in view there is no handbook.
    property
      ? whole(sb.from('document_sections').select('*').eq('property_id', property.id).order('sort_order').order('id'))
      : Promise.resolve({ data: [], error: null }),
    sb.from('theme_book').select('*').order('sort_order'),
    // WHY each job cannot be started yet, derived from the same edges
    // that drive the shopping list. The roadmap says what matters most;
    // this says what is actually doable.
    sb.from('work_item_readiness').select('*'),
    // The diary. Milestones, events and the auction countdown in one
    // list, with days_until already counted - see whats_next in
    // 89_road_ahead_logic.sql for why that is not the page's job.
    sb.from('whats_next').select('*').order('days_until'),
    // What the open work costs, summed in Postgres (86_costs.sql) by
    // phase, trade, room and tag, with the share resting on unconfirmed
    // figures: the pages show these sums, they never re-add work items.
    property
      ? sb.from('cost_rollup').select('*').eq('property_id', property.id)
      : Promise.resolve({ data: [], error: null }),
    // What is known about the house that is not yet a room or a job.
    property
      ? whole(sb.from('house_facts').select('*').eq('property_id', property.id).order('created_at').order('id'))
      : Promise.resolve({ data: [], error: null }),
    // What the Marketplace profiles on a shopping line come to second
    // hand (96_marketplace_hunt.sql): a benchmark beside the estimate.
    sb.from('mp_line_benchmark').select('*'),
    // What was decided, warned about or asked on a job, still standing.
    whole(sb.from('work_notes').select('id, work_item_id, kind, body, tags, status, created_at').eq('status', 'active').not('work_item_id', 'is', null).order('id')),
  ]);
  const { data: pot, error: potError } = await sb.from('pots')
    .select('*').eq('is_active', true).maybeSingle();

  // A failed query returns null data, which renders identically to an
  // empty database: "No work items yet." That is the worst possible
  // failure mode for a system whose whole job is to be honest about what
  // it knows, so a broken read is raised rather than swallowed.
  const failed = Object.entries({
    rooms, items, bills, assets, storage, inventory, settings, prices, carried,
    accounts, shopping, totals, stock, review, links, docs, theme, ready, diary, rollup, facts, secondHand, notes, pot: { error: potError },
  }).filter(([, r]) => r?.error).map(([name, r]) => `${name}: ${r.error.message}`);
  if (failed.length) {
    throw new Error(`Could not read the database - ${failed.join('; ')}`);
  }

  // Pages read room_name off an item; resolve it once here rather than
  // making every page join, and rather than asking PostgREST for an
  // embedded select that RLS would have to re-check per row.
  const roomById = new Map((rooms.data ?? []).map((r) => [r.id, r]));
  const storageById = new Map((storage.data ?? []).map((sl) => [sl.id, sl]));
  const withRoom = (i) => ({
    ...i,
    room_key: roomById.get(i.room_id)?.key ?? null,
    room_name: roomById.get(i.room_id)?.name ?? null,
  });

  const out = {
    meta: { generated: new Date().toISOString().slice(0, 10), note: 'Live data.' },
    property: property ?? null,
    properties: choice.properties,
    propertyIsDefault: choice.isDefault,
    pot: pot ?? null,
    rooms: rooms.data ?? [],
    items: (items.data ?? []).map(withRoom),
    bills: bills.data ?? [],
    // room_key as well as room_name: the floor plan resolves a fixture to
    // a room on the plan through the key, so an asset without one is
    // unplaceable even when its room is perfectly well known.
    assets: (assets.data ?? []).map((a) => ({
      ...a,
      room_key: roomById.get(a.room_id)?.key ?? null,
      room_name: roomById.get(a.room_id)?.name ?? null,
    })),
    storage: (storage.data ?? []).map((s) => ({
      ...s, room_key: roomById.get(s.room_id)?.key ?? null,
    })),
    // Pages show what is IN a storage location by its name, so resolve
    // the link here rather than leaving every inventory row claiming it
    // is stored nowhere.
    inventory: (inventory.data ?? []).map((v) => ({
      ...v,
      storage: storageById.get(v.storage_location_id)?.name ?? null,
    })),
    allocation_settings: settings.data ?? { decay: 0.85, floor_share: 0.10 },
    price_references: prices.data ?? [],
    // An ARCHIVE, not a ledger. Deliberately not fed into any selector
    // below: nothing here may reach a total, a projection or an
    // allocation until a person has confirmed it.
    carried_finance: carried.data ?? [],
    accounts: accounts.data ?? [],
    shopping_list: shopping.data ?? [],
    shopping_totals: totals.data ?? [],
    stock_plan: stock.data ?? [],
    review_queue: review.data ?? [],
    knowledge_links: links.data ?? [],
    document_sections: docs.data ?? [],
    theme_book: theme.data ?? [],
    work_item_readiness: ready.data ?? [],
    whats_next: diary.data ?? [],
    cost_rollup: rollup.data ?? [],
    house_facts: facts.data ?? [],
    mp_line_benchmark: secondHand.data ?? [],
    work_notes: notes.data ?? [],
  };
  // Views computed for the active house have nothing to say about a
  // candidate; left out, never shown against the wrong house.
  for (const k of ACTIVE_ONLY_VIEWS) out[k] = onlyActive(out[k], choice);
  return out;
}


async function readRoad(sb) {
  const active = (t, part) => sb.from(t).select(columns(part)).eq('status', 'active');
  // listing_id rather than listing_code: the code is resolved below.
  const withListingId = (part) => ROAD_SHAPE[part].map((c) => (c === 'listing_code' ? 'listing_id' : c)).join(', ');
  const parts = {
    variables: whole(active('ra_variables', 'variables').order('key').order('id')),
    scenarios: active('ra_scenarios', 'scenarios'),
    roads: active('ra_roads', 'roads').eq('kind', 'road').order('sort_order'),
    rules: active('ra_rules', 'rules').order('code'),
    register: whole(sb.from('ra_register').select(columns('register')).order('code')),
    comparables: whole(sb.from('ra_comparables').select(withListingId('comparables')).order('id')),
    evidence: whole(sb.from('ra_evidence').select(columns('evidence')).like('used_in', 'L%').order('code').order('id')),
    pipeline: whole(sb.from('ra_pipeline').select(columns('pipeline')).order('due_on').order('listing_id').order('step_key')),
    next: sb.from('whats_next').select(columns('next')).gte('days_until', 0).order('days_until').limit(12),
    ledger: sb.from('ra_model_vs_ledger').select(columns('ledger')),
    houses: active('ra_auction_houses', 'houses').order('code'),
    calendar: sb.from('ra_auction_calendar').select(columns('calendar')).neq('status', 'cancelled').order('on_date'),
    results: sb.from('ra_auction_results').select(withListingId('results')).order('sold_on', { ascending: false }),
    playbook: active('ra_playbook', 'playbook').order('sort_order'),
    decisions: whole(sb.from('ra_decision_history').select(columns('decisions')).order('code')),
    signals: whole(active('ra_signal_record', 'signals').order('code')),
    changes: sb.from('ra_changes').select(columns('changes')).order('changed_at', { ascending: false }).limit(200),
    contradictions: sb.from('open_contradictions').select(columns('contradictions')).order('created_at'),
    calibrate: sb.from('ra_calibration_agenda').select(columns('calibrate')).order('place'),
    revisit: sb.from('ra_judgements_to_revisit').select(columns('revisit')).order('said_on'),
    runs: sb.from('ra_accepted_runs').select(columns('runs')).eq('run_name', 'main'),
  };
  const names = Object.keys(parts);
  const results = await Promise.all(Object.values(parts));
  // A broken read is raised, never rendered as an empty register.
  const failed = results.map((r, i) => (r.error ? `${names[i]}: ${r.error.message}` : null)).filter(Boolean);
  if (failed.length) throw new Error(`Could not read Road Ahead - ${failed.join('; ')}`);
  const data = Object.fromEntries(names.map((n, i) => [n, results[i].data ?? []]));
  const codeById = new Map(data.register.map((r) => [r.id, r.code]));
  const byCode = ({ listing_id: id, ...row }) => ({ listing_code: codeById.get(id) ?? null, ...row });
  data.comparables = data.comparables.map(byCode);
  data.results = data.results.map(byCode);
  return { meta: { generated: new Date().toISOString().slice(0, 10), note: 'Live data.' }, ...data };
}


async function readMarket(sb) {
  const parts = {
    mp_brief: sb.from('mp_brief').select('*').maybeSingle(),
    mp_board: sb.from('mp_board').select('*').order('sort_order'),
    mp_find_ledger: sb.from('mp_find_ledger').select('*').order('seen_on', { ascending: false }),
    mp_totals: sb.from('mp_totals').select('*').order('tier_rank'),
    mp_searches: sb.from('mp_searches').select('*').order('sort_order'),
    mp_grounds: sb.from('mp_grounds').select('*').eq('status', 'active').order('sort_order'),
    mp_makers: sb.from('mp_makers').select('*').eq('status', 'active').order('name'),
    mp_checks: sb.from('mp_checks').select('*').eq('status', 'active').order('sort_order'),
    mp_price_evidence: whole(sb.from('mp_price_evidence').select('*')),
    mp_threshold_review: sb.from('mp_threshold_review').select('*'),
    mp_line_benchmark: sb.from('mp_line_benchmark').select('*'),
    mp_new_buys: sb.from('mp_new_buys').select('*').in('status', ['planned', 'bought']).order('sort_order'),
    mp_budget_position: sb.from('mp_budget_position').select('*').maybeSingle(),
    mp_budget_vs_benchmarks: sb.from('mp_budget_vs_benchmarks').select('*').order('sort_order'),
    // Only what decides whether a large piece may be bought yet.
    houses: sb.from('properties').select('status').in('status', ['committed', 'owned']),
  };
  const names = Object.keys(parts);
  const results = await Promise.all(Object.values(parts));
  // A broken read is raised, never rendered as an empty hunt.
  const failed = results.map((r, i) => (r.error ? `${names[i]}: ${r.error.message}` : null)).filter(Boolean);
  if (failed.length) throw new Error(`Could not read Marketplace - ${failed.join('; ')}`);
  const single = new Set(['mp_brief', 'mp_budget_position']);
  const data = Object.fromEntries(names.map((n, i) => [n, results[i].data ?? (single.has(n) ? null : [])]));
  const has = (s) => data.houses.some((h) => h.status === s);
  const today = new Date().toISOString().slice(0, 10);
  return {
    meta: { generated: today, today, note: 'Live data.' },
    house_state: has('owned') ? 'moved' : has('committed') ? 'exchanged' : 'none',
    ...data,
  };
}

