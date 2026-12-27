-- ------------------------------------------------------------------
-- 99_access.sql - Who may see and change what. Applied last, on purpose:
-- it has the final word over every grant made before it.
--
--   anon                     nothing, anywhere.
--   panel, hub               the house and the everyday lists. No money,
--                            plans, contacts, logins, records, goals,
--                            presents or log.
--   viewer                   reads what a member reads. Changes nothing.
--   member, owner            read everything of their household, less
--                            another person's private goals and presents
--                            hidden from them. Change the everyday rows,
--                            and only the columns named here.
--   nobody, from a browser   changes money, plans, properties, listings,
--                            the log or who belongs to a household. Those
--                            are written in conversation, through the
--                            connector, as the table owner.
-- ------------------------------------------------------------------

-- ---------------------------------------------------------------
-- 1. No browser writes, anywhere, to start from.
--
-- 90_policies.sql granted insert and update on every table. The pages
-- never used them, and a stolen session could have moved a budget with
-- them. Row-level security says WHICH rows; this says none at all.
-- ---------------------------------------------------------------
revoke insert, update, delete, truncate, references, trigger on all tables in schema public from authenticated;
revoke all on all tables in schema public from anon;
-- Every table and view, those made after 90 included. What each person
-- sees of them is the policies' business.
grant select on all tables in schema public to authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
-- Everybody's right to run a new function is a default of the whole
-- database: taking it away for one schema, as above, does nothing alone.
alter default privileges revoke execute on functions from public;

-- Your own display name is yours to change; your household is not.
grant update (display_name) on public.user_profiles to authenticated;

-- Membership is given by the owner through the connector. The old policy
-- let anybody holding an account add themselves to a household whose id
-- they knew, as its owner.
drop policy if exists household_members_insert on public.household_members;
drop policy if exists households_update on public.households;

-- These change planning rows, so they belong to the connector too.
revoke execute on function public.run_deposit_allocation(uuid) from authenticated;
revoke execute on function public.recompute_priorities(uuid) from authenticated;
revoke execute on function public.reconcile_allocated_balances(uuid) from authenticated;
revoke execute on function public.refresh_brain_links(uuid) from authenticated;
revoke execute on function public.ra_assess(uuid, text, text) from authenticated;
revoke execute on function public.ra_assess_inputs(uuid, jsonb, text) from authenticated;
revoke execute on function public.ra_promote_listing(uuid, text, boolean) from authenticated;

-- ---------------------------------------------------------------
-- 2. The everyday tables.
-- ---------------------------------------------------------------
do $$
declare t text; p record;
begin
  foreach t in array array['home_people','home_prices','home_orders','home_basket','home_meals','home_chores','home_chore_logs',
    'home_occasions','home_gifts','home_present_budgets','home_cards','home_goals','home_goal_logs','home_logins','home_records','home_inbox',
    'home_devices','home_rules','home_days','home_log','home_spend','home_readings','home_tariffs','home_drawings','home_setup'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;

  -- Start clean, so an older policy cannot sit beside a stricter one:
  -- policies are ORed, and the weakest wins.
  for p in select tablename, policyname from pg_policies where schemaname = 'public'
            and (tablename like 'home\_%' or tablename in ('consumables','recipes','recipe_ingredients','scheduled_events')) loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;

  -- Lists a wall panel needs: any role in the household reads them.
  foreach t in array array['consumables','recipes','recipe_ingredients','scheduled_events','home_prices','home_basket',
    'home_meals','home_chores','home_chore_logs','home_occasions','home_devices','home_rules'] loop
    execute format('create policy %I on public.%I for select to authenticated using (public.my_role(household_id) is not null)', t || '_read', t);
  end loop;

  -- Lists only a person reads.
  foreach t in array array['home_people','home_orders','home_cards','home_logins','home_records','home_inbox',
    'home_readings','home_tariffs','home_drawings','home_setup'] loop
    execute format('create policy %I on public.%I for select to authenticated using (public.is_household_member(household_id))', t || '_read', t);
  end loop;

  -- Changing them takes a person with a say.
  foreach t in array array['consumables','recipes','recipe_ingredients','scheduled_events','home_people','home_prices','home_orders','home_basket',
    'home_meals','home_chores','home_occasions','home_cards','home_logins','home_records','home_inbox',
    'home_readings','home_setup'] loop
    execute format('create policy %I on public.%I for insert to authenticated with check (public.my_role(household_id) in (''owner'',''member''))', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.my_role(household_id) in (''owner'',''member'')) with check (public.my_role(household_id) in (''owner'',''member''))', t || '_update', t);
  end loop;
end $$;

-- A panel is told who lives here and what is on its way by
-- home_for_panel(), and reads neither table: a visitor at the wall does
-- not get the address book, a birthday or what an order cost. What a day's
-- energy cost is for the people here, and the hub that adds it up.
create policy home_days_read on public.home_days for select to authenticated
  using (public.is_household_member(household_id) or public.my_role(household_id) = 'hub');

-- A panel may tick a job, add to the list and leave a note; the hub may
-- say that something is running low. Neither may edit what is there,
-- except to take back a tick.
create policy home_chore_logs_insert on public.home_chore_logs for insert to authenticated
  with check (public.my_role(household_id) in ('owner','member','panel'));
create policy home_chore_logs_update on public.home_chore_logs for update to authenticated
  using (public.my_role(household_id) in ('owner','member','panel')) with check (public.my_role(household_id) in ('owner','member','panel'));
create policy home_basket_machine_insert on public.home_basket for insert to authenticated
  with check (public.my_role(household_id) in ('panel','hub') and state = 'wanted');
create policy home_inbox_panel_insert on public.home_inbox for insert to authenticated
  with check (public.my_role(household_id) = 'panel' and status = 'open');
create policy home_days_hub_insert on public.home_days for insert to authenticated
  with check (public.my_role(household_id) = 'hub');
create policy home_days_hub_update on public.home_days for update to authenticated
  using (public.my_role(household_id) = 'hub') with check (public.my_role(household_id) = 'hub');

-- PRESENTS. Nobody reads one meant for them, or hidden from them. An
-- account that is not linked to a person sees only what is hidden from
-- nobody, and no budget.
create policy home_gifts_read on public.home_gifts for select to authenticated
  using (public.is_household_member(household_id) and person_id is distinct from public.my_person(household_id) and (hidden_from is null or hidden_from <> public.my_person(household_id)));
create policy home_gifts_insert on public.home_gifts for insert to authenticated
  with check (public.my_role(household_id) in ('owner','member') and person_id is distinct from public.my_person(household_id) and (hidden_from is null or hidden_from <> public.my_person(household_id)));
create policy home_gifts_update on public.home_gifts for update to authenticated
  using (public.my_role(household_id) in ('owner','member') and person_id is distinct from public.my_person(household_id) and (hidden_from is null or hidden_from <> public.my_person(household_id)))
  with check (public.my_role(household_id) in ('owner','member') and person_id is distinct from public.my_person(household_id) and (hidden_from is null or hidden_from <> public.my_person(household_id)));

create policy home_present_budgets_read on public.home_present_budgets for select to authenticated
  using (public.is_household_member(household_id) and person_id <> public.my_person(household_id));
create policy home_present_budgets_insert on public.home_present_budgets for insert to authenticated
  with check (public.my_role(household_id) in ('owner','member') and person_id <> public.my_person(household_id));
create policy home_present_budgets_update on public.home_present_budgets for update to authenticated
  using (public.my_role(household_id) in ('owner','member') and person_id <> public.my_person(household_id))
  with check (public.my_role(household_id) in ('owner','member') and person_id <> public.my_person(household_id));

-- A PAYMENT that would give a present away is hidden the same way, and so
-- it is left out of that person's totals. The page always says that
-- presents kept from the reader are never counted, whether or not there
-- are any.
create policy home_spend_read on public.home_spend for select to authenticated
  using (public.is_household_member(household_id) and (hidden_from is null or hidden_from <> public.my_person(household_id)));
create policy home_spend_insert on public.home_spend for insert to authenticated
  with check (public.my_role(household_id) in ('owner','member') and (hidden_from is null or hidden_from <> public.my_person(household_id)));
create policy home_spend_update on public.home_spend for update to authenticated
  using (public.my_role(household_id) in ('owner','member') and (hidden_from is null or hidden_from <> public.my_person(household_id)))
  with check (public.my_role(household_id) in ('owner','member') and (hidden_from is null or hidden_from <> public.my_person(household_id)));

-- GOALS. A private one is its owner's alone, and cannot be made anybody
-- else's from a browser. Its log follows it: the subquery runs under
-- the goal's own policy.
create policy home_goals_read on public.home_goals for select to authenticated
  using (public.is_household_member(household_id) and (not private or owner = public.my_person(household_id)));
create policy home_goals_insert on public.home_goals for insert to authenticated
  with check (public.my_role(household_id) in ('owner','member') and (not private or owner = public.my_person(household_id)));
create policy home_goals_update on public.home_goals for update to authenticated
  using (public.my_role(household_id) in ('owner','member') and (not private or owner = public.my_person(household_id)))
  with check (public.my_role(household_id) in ('owner','member') and (not private or owner = public.my_person(household_id)));
create policy home_goal_logs_read on public.home_goal_logs for select to authenticated
  using (exists (select 1 from public.home_goals g where g.id = goal_id));
create policy home_goal_logs_insert on public.home_goal_logs for insert to authenticated
  with check (public.my_role(household_id) in ('owner','member') and exists (select 1 from public.home_goals g where g.id = goal_id));
create policy home_goal_logs_update on public.home_goal_logs for update to authenticated
  using (public.my_role(household_id) in ('owner','member') and exists (select 1 from public.home_goals g where g.id = goal_id))
  with check (public.my_role(household_id) in ('owner','member') and exists (select 1 from public.home_goals g where g.id = goal_id));

create policy home_log_read on public.home_log for select to authenticated
  using (public.is_household_member(household_id) and not secret);

-- ---------------------------------------------------------------
-- 3. Which columns. `household_id` and `id` can be given once, when a
-- row is made, and never moved. app/data/tables.js lists the same ones.
-- ---------------------------------------------------------------
do $$
declare r record;
begin
  for r in select * from (values
    ('home_people',        'name, initials, kind, relation, birthday, phone, email, address, card_list, presents, trade, have_back, looks_after, notes, status'),
    ('consumables',        'name, aisle, pack_label, pack_qty, unit, typical_price, reorder_interval_days, last_bought_on, shop, shop_ref, stock, keeps_days, is_staple, status'),
    ('home_prices',        'product_id, shop, price, pack_qty, pack_label, seen_on, url, status'),
    ('home_basket',        'product_id, label, aisle, quantity, price, state, until, source, added_by, order_id, at'),
    ('home_orders',        'shop, label, placed_on, arrives_on, total, status'),
    ('recipes',            'name, picture, serves, prep_minutes, cook_minutes, tags, steps, note, source, liked, status'),
    ('recipe_ingredients', 'recipe_id, consumable_id, label, quantity, amount, unit, basic, sort, status'),
    ('home_meals',         'on_date, meal, recipe_id, label, cook, servings, status'),
    ('home_chores',        'title, rooms, every_days, minutes, "order", importance, kind, months, assigned_to, last_done_on, status'),
    ('home_chore_logs',    'chore_id, done_on, done_by, skipped, undone'),
    ('scheduled_events',   'title, starts_at, ends_at, all_day, kind, location, people, blocks, notes, status, repeats, repeats_until, skips'),
    ('home_occasions',     'title, month, day, kind, presents, cards, status'),
    ('home_gifts',         'person_id, occasion, year, idea, price, url, state, bought_by, hidden_from, status'),
    ('home_present_budgets', 'person_id, amount, status'),
    ('home_cards',         'person_id, occasion, year, state, from_them, status'),
    ('home_goals',         'owner, title, kind, target, unit, start_value, starts_on, year, private, note, sort, status'),
    ('home_goal_logs',     'goal_id, on_date, value, undone'),
    ('home_logins',        'service, category, where_kept, two_step, reviewed_on, notes, status'),
    ('home_records',       'title, kind, device, starts_on, ends_on, url, notes, status'),
    ('home_inbox',         'text, at, "by", status'),
    ('home_spend',         'on_date, amount, what, shop, category, paid_by, order_id, bill_id, source, ref, hidden_from, status'),
    ('home_readings',      'meter, on_date, value, unit, estimated, new_meter, note, status'),
    ('home_setup',         'key, state, on_date, by'),
    ('home_days',          'property_id, on_date, electricity_kwh, gas_kwh, water_l, cost, indoors_c, outdoors_c, online_share, data_gb, humidity, degree_days, by_use')) v(t, cols)
  loop
    execute format('grant select on public.%I to authenticated', r.t);
    execute format('grant insert (id, household_id, %s) on public.%I to authenticated', r.cols, r.t);
    execute format('grant update (%s) on public.%I to authenticated', r.cols, r.t);
  end loop;
end $$;
grant select on public.home_devices, public.home_rules, public.home_log, public.home_bills, public.home_events,
  public.home_tariffs, public.home_drawings, public.home_meter_readings, public.home_rates, public.home_use, public.home_setup_here, public.home_records_here, public.home_drawn, public.home_work_spend to authenticated;
revoke all on public.home_log from anon;

-- ---------------------------------------------------------------
-- 3. Nothing to call when signed out either.
--
-- Postgres lets everybody run a new function until told otherwise. The
-- tables refused already, so these answered nothing; now they do not
-- answer. Whoever could call one by name keeps it.
-- ---------------------------------------------------------------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, has_function_privilege('authenticated', p.oid, 'execute') as kept
             from pg_proc p where p.pronamespace = 'public'::regnamespace loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    if f.kept then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
