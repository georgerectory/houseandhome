\set ON_ERROR_STOP on
\pset pager off
begin;

create or replace function pass(t text) returns void language plpgsql as $$ begin raise notice 'PASS %', t; end $$;
create or replace function fail(t text, d text) returns void language plpgsql as $$ begin raise exception 'FAIL % : %', t, d; end $$;
grant execute on function pass(text), fail(text, text) to authenticated;
-- Run something as whoever is asking and say what happened: a count, or
-- 'refused'. No grants are handed out here, unlike the older suites:
-- what is being tested IS the grants.
create or replace function try(q text) returns text language plpgsql as $$
declare n bigint;
begin execute q; get diagnostics n = row_count; return n::text;
exception when insufficient_privilege then return 'refused'; end $$;
create or replace function want(t text, q text, expected text) returns void language plpgsql as $$
declare got text := try(q); begin if got is distinct from expected then perform fail(t, format('%s gave %s, not %s', q, got, expected)); end if; end $$;
create or replace function count_is(t text, q text, expected bigint) returns void language plpgsql as $$
declare n bigint; begin execute q into n; if n is distinct from expected then perform fail(t, format('%s gave %s, not %s', q, n, expected)); end if; end $$;
grant execute on function try(text), want(text, text, text), count_is(text, text, bigint) to authenticated, anon;

insert into households (id, name) values ('aaaaaaaa-0000-0000-0000-000000000001','A'), ('bbbbbbbb-0000-0000-0000-000000000001','B');
insert into home_people (id, household_id, name, kind) values
  ('a0000000-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000001','Alex','member'),
  ('a0000000-0000-0000-0000-000000000002','aaaaaaaa-0000-0000-0000-000000000001','Sam','member'),
  ('a0000000-0000-0000-0000-000000000003','aaaaaaaa-0000-0000-0000-000000000001','Rosa','contact'),
  ('b0000000-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000001','Kit','member');
insert into household_members (household_id, user_id, role, person_id) values
  ('aaaaaaaa-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a','owner','a0000000-0000-0000-0000-000000000001'),
  ('aaaaaaaa-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b','member','a0000000-0000-0000-0000-000000000002'),
  ('aaaaaaaa-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000c','viewer',null),
  ('aaaaaaaa-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000d','panel',null),
  ('aaaaaaaa-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000e','hub',null),
  ('bbbbbbbb-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000f','owner','b0000000-0000-0000-0000-000000000001');
insert into properties (id, household_id, ref, name, status) values ('d0000000-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000001','P-901','Now','active'),
  ('d0000000-0000-0000-0000-000000000002','aaaaaaaa-0000-0000-0000-000000000001','P-902','Let go','candidate');
insert into bills (household_id, property_id, name, amount) values ('aaaaaaaa-0000-0000-0000-000000000001',null,'Phone',10),
  ('aaaaaaaa-0000-0000-0000-000000000001','d0000000-0000-0000-0000-000000000001','Water here',20), ('aaaaaaaa-0000-0000-0000-000000000001','d0000000-0000-0000-0000-000000000002','Water there',30);
insert into home_chores (id, household_id, title) values ('c0000000-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000001','Hoover'), ('c0000000-0000-0000-0000-0000000000b1','bbbbbbbb-0000-0000-0000-000000000001','Theirs');
insert into home_gifts (household_id, person_id, year, idea, price, hidden_from) values
  ('aaaaaaaa-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000002',2027,'Pottery course',95,'a0000000-0000-0000-0000-000000000002'),
  ('aaaaaaaa-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000003',2027,'Kneeler',32,null);
insert into home_goals (id, household_id, owner, title, private) values
  ('e0000000-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001','Alex only',true),
  ('e0000000-0000-0000-0000-000000000002','aaaaaaaa-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000002','Sam, shared',false);
insert into home_goal_logs (household_id, goal_id, value) values ('aaaaaaaa-0000-0000-0000-000000000001','e0000000-0000-0000-0000-000000000001',1), ('aaaaaaaa-0000-0000-0000-000000000001','e0000000-0000-0000-0000-000000000002',1);
insert into home_gifts (household_id, person_id, year, idea, price) values ('aaaaaaaa-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000002',2027,'Slippers',500);
insert into home_present_budgets (household_id, person_id, amount) values ('aaaaaaaa-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000002',150), ('aaaaaaaa-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000003',40);
insert into home_logins (household_id, service, where_kept) values ('aaaaaaaa-0000-0000-0000-000000000001','Bank','Password manager');
insert into home_basket (household_id, label) values ('aaaaaaaa-0000-0000-0000-000000000001','Milk');
insert into home_spend (household_id, amount, what, category, hidden_from) values
  ('aaaaaaaa-0000-0000-0000-000000000001',41.20,'Weekly shop','groceries',null), ('aaaaaaaa-0000-0000-0000-000000000001',95,'Pottery course','presents','a0000000-0000-0000-0000-000000000002');
insert into home_days (household_id, property_id, on_date, gas_kwh) values ('aaaaaaaa-0000-0000-0000-000000000001','d0000000-0000-0000-0000-000000000001','2027-01-13',30), ('aaaaaaaa-0000-0000-0000-000000000001','d0000000-0000-0000-0000-000000000002','2027-01-13',99);
insert into home_tariffs (household_id, property_id, fuel, unit_price, starts_on) values ('aaaaaaaa-0000-0000-0000-000000000001','d0000000-0000-0000-0000-000000000001','gas',0.06,'2027-01-01'), ('aaaaaaaa-0000-0000-0000-000000000001','d0000000-0000-0000-0000-000000000002','gas',0.99,'2027-01-01');
insert into home_drawings (household_id, property_id, name, drawing) values ('aaaaaaaa-0000-0000-0000-000000000001','d0000000-0000-0000-0000-000000000001','Ground floor','{"property":{},"stage":{}}'), ('aaaaaaaa-0000-0000-0000-000000000001','d0000000-0000-0000-0000-000000000002','The other one','{"property":{},"stage":{}}');
insert into home_orders (household_id, shop, total) values ('aaaaaaaa-0000-0000-0000-000000000001','Shop',12.5);

do $$ begin
  -- Every table in public has row-level security, forced, and no table
  -- can be written by a browser except the ones named in 99_access.sql.
  perform count_is('RLS on everything', 'select count(*) from pg_class c where relnamespace = ''public''::regnamespace and relkind in (''r'',''p'') and not (relrowsecurity and relforcerowsecurity)', 0);
  perform count_is('anon holds nothing', 'select count(*) from information_schema.table_privileges where table_schema = ''public'' and grantee = ''anon''', 0);
  perform count_is('anon runs nothing at all', 'select count(*) from pg_proc where pronamespace = ''public''::regnamespace and has_function_privilege(''anon'', oid, ''execute'') and proname not in (''try'',''want'',''count_is'')', 0);
  perform count_is('three functions run with an owner''s rights for a member', 'select count(*) from pg_proc where pronamespace = ''public''::regnamespace and prosecdef and has_function_privilege(''authenticated'', oid, ''execute'')', 3);
  perform count_is('whole-table writes', 'select count(*) from information_schema.table_privileges where table_schema = ''public'' and grantee = ''authenticated'' and privilege_type <> ''SELECT''', 0);
  perform count_is('tables a browser can write', 'select count(distinct table_name) from information_schema.column_privileges where table_schema = ''public'' and grantee = ''authenticated'' and privilege_type in (''INSERT'',''UPDATE'') and table_name not like ''home\_%'' and table_name not in (''consumables'',''recipes'',''recipe_ingredients'',''scheduled_events'',''user_profiles'')', 0);
  perform count_is('household can be given once and never moved', 'select count(*) from information_schema.column_privileges where table_schema = ''public'' and grantee = ''authenticated'' and privilege_type = ''UPDATE'' and column_name in (''household_id'',''id'')', 0);
  perform count_is('nothing can be deleted', 'select count(*) from pg_policies where schemaname = ''public'' and cmd in (''DELETE'',''ALL'')', 0);
  perform pass('access: every table is closed to strangers, and a browser writes only the everyday columns');
end $$;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  perform count_is('owner sees people', 'select count(*) from home_people', 3);
  perform count_is('owner sees the hidden present', 'select count(*) from home_gifts', 3);
  perform count_is('and what is set aside for both', 'select count(*) from home_present_budgets', 2);
  perform count_is('owner sees both goals', 'select count(*) from home_goals', 2);
  perform count_is('bills are this house''s and the household''s', 'select count(*) from home_bills', 2);
  perform want('add to the basket', 'insert into home_basket (household_id, label, added_by) values (''aaaaaaaa-0000-0000-0000-000000000001'',''Bread'',''a0000000-0000-0000-0000-000000000001'')', '1');
  perform want('change it', 'update home_basket set state = ''bought'' where label = ''Bread''', '1');
  perform want('delete it', 'delete from home_basket where label = ''Bread''', 'refused');
  perform want('move it to another household', 'update home_basket set household_id = ''bbbbbbbb-0000-0000-0000-000000000001''', 'refused');
  perform want('point at another household''s job', 'insert into home_chore_logs (household_id, chore_id) values (''aaaaaaaa-0000-0000-0000-000000000001'',''c0000000-0000-0000-0000-0000000000b1'')', 'refused');
  perform want('change a bill', 'update bills set amount = 1', 'refused');
  perform want('fund a pot', 'insert into deposits (household_id) values (''aaaaaaaa-0000-0000-0000-000000000001'')', 'refused');
  perform want('join another household', 'insert into household_members (household_id, user_id) values (''bbbbbbbb-0000-0000-0000-000000000001'',''00000000-0000-0000-0000-00000000000a'')', 'refused');
  perform want('rename the household', 'update households set name = ''x''', 'refused');
  perform want('write a rule for the house', 'insert into home_rules (household_id, key, name, body) values (''aaaaaaaa-0000-0000-0000-000000000001'',''x1'',''x'',''{}'')', 'refused');
  perform want('write in the log', 'insert into home_log (household_id, tbl, row_id, action) values (''aaaaaaaa-0000-0000-0000-000000000001'',''x'',gen_random_uuid(),''added'')', 'refused');
  perform count_is('the log has what it said before', 'select count(*) from home_log where tbl = ''home_basket'' and action = ''changed'' and was ->> ''state'' = ''wanted'' and person_id = ''a0000000-0000-0000-0000-000000000001''', 1);
  perform count_is('the log keeps quiet about presents and goals', 'select count(*) from home_log where tbl in (''home_gifts'',''home_present_budgets'',''home_goals'',''home_goal_logs'')', 0);
  perform count_is('days are this house''s', 'select count(*) from home_use where gas_kwh = 30', 1); perform count_is('and not another''s', 'select count(*) from home_use', 1);
  perform count_is('so are its prices', 'select count(*) from home_rates', 1); perform count_is('and its drawing', 'select count(*) from home_drawn', 1);
  perform want('write down a payment', 'insert into home_spend (household_id, amount, what, category, source, ref) values (''aaaaaaaa-0000-0000-0000-000000000001'',12.5,''Lunch'',''eating_out'',''statement'',''line-0000001'')', '1');
  perform want('read a meter', 'insert into home_readings (household_id, meter, value) values (''aaaaaaaa-0000-0000-0000-000000000001'',''gas'',1234.5)', '1');
  perform count_is('which goes to the house lived in', 'select count(*) from home_meter_readings', 1);
  perform want('say which house it was', 'insert into home_readings (household_id, property_id, meter, value) values (''aaaaaaaa-0000-0000-0000-000000000001'',''d0000000-0000-0000-0000-000000000002'',''gas'',1)', 'refused');
  perform want('tick a thing about moving in', 'insert into home_setup (household_id, key) values (''aaaaaaaa-0000-0000-0000-000000000001'',''change-the-locks'')', '1');
  perform count_is('and find it', 'select count(*) from home_setup_here where state = ''done''', 1);
  perform want('say where the stop tap is', 'insert into home_records (household_id, title, kind) values (''aaaaaaaa-0000-0000-0000-000000000001'',''Stop tap: under the sink'',''where''), (''aaaaaaaa-0000-0000-0000-000000000001'',''Paint in the hall: Example White'',''finish''), (''aaaaaaaa-0000-0000-0000-000000000001'',''Kettle'',''warranty'')', '3');
  perform count_is('which is true of this house', 'select count(*) from home_records r where r.property_id is not null and r.kind in (''where'',''finish'')', 2);
  perform count_is('and a warranty goes with its owner', 'select count(*) from home_records where title = ''Kettle'' and property_id is null', 1);
  perform want('change a price', 'update home_tariffs set unit_price = 0', 'refused'); perform want('change the drawing', 'update home_drawings set name = ''x''', 'refused'); perform want('make up a day', 'insert into home_days (household_id, property_id, on_date) values (''aaaaaaaa-0000-0000-0000-000000000001'',''d0000000-0000-0000-0000-000000000001'',''2027-01-02'')', 'refused');
  perform home_save_recipe('aaaaaaaa-0000-0000-0000-000000000001','f1000000-0000-0000-0000-000000000001','{"name":"Dal","serves":2,"tags":["quick"],"steps":["Boil"]}','[{"label":"Lentils","quantity":200,"unit":"g"},{"label":"Salt","words":"a pinch","basic":true},{"label":"Rice"}]');
  perform home_save_recipe('aaaaaaaa-0000-0000-0000-000000000001','f1000000-0000-0000-0000-000000000001','{"name":"Dal","serves":2,"tags":["quick"],"steps":["Boil"]}','[{"label":"Lentils","quantity":200,"unit":"g"},{"label":"Salt","words":"a pinch","basic":true},{"label":"Rice"}]');
  perform count_is('a recipe sent twice is one, with what goes in it', 'select count(*) from recipe_ingredients where recipe_id = ''f1000000-0000-0000-0000-000000000001'' and status = ''active''', 3);
  perform home_save_recipe('aaaaaaaa-0000-0000-0000-000000000001','f1000000-0000-0000-0000-000000000001','{"serves":4}','[{"label":"Red lentils","quantity":400,"unit":"g"}]');
  perform count_is('a new list takes the place of the old', 'select count(*) from recipe_ingredients where recipe_id = ''f1000000-0000-0000-0000-000000000001'' and status = ''active'' and label = ''Red lentils'' and amount = 400', 1);
  perform count_is('and what was not said is kept', 'select count(*) from recipes where id = ''f1000000-0000-0000-0000-000000000001'' and serves = 4 and tags = array[''quick''] and steps = ''["Boil"]''', 1);
  perform want('save one for next door', 'select home_save_recipe(''bbbbbbbb-0000-0000-0000-000000000001'',gen_random_uuid(),''{"name":"x"}'',null)', 'refused');
  perform count_is('the log keeps quiet about a hidden payment', 'select count(*) from home_log where tbl = ''home_spend''', 2);
  perform pass('access: an owner runs the everyday, and money, plans, rules and the log are out of reach');
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  perform count_is('the present hidden from them', 'select count(*) from home_gifts where idea = ''Pottery course''', 0);
  perform count_is('one meant for them that nobody hid', 'select count(*) from home_gifts where idea = ''Slippers''', 0);
  perform count_is('what is set aside for them', 'select count(*) from home_present_budgets where amount = 150', 0);
  perform want('find that by changing it', 'update home_present_budgets set status = ''closed'' where amount > 100', '0');
  perform want('set one for themselves', 'insert into home_present_budgets (household_id, person_id, amount) values (''aaaaaaaa-0000-0000-0000-000000000001'',''a0000000-0000-0000-0000-000000000002'',5)', 'refused');
  if (home_changed('aaaaaaaa-0000-0000-0000-000000000001', now() - interval '1 hour') -> 'tables') ? 'home_gifts' is not true then perform fail('changes', 'the one present they may see did not count'); end if;
  if not (home_changed('aaaaaaaa-0000-0000-0000-000000000001', now() - interval '1 hour') -> 'plans') ? 'house' then perform fail('changes', 'a change to a bill did not reach Plans'); end if;
  if home_changed('aaaaaaaa-0000-0000-0000-000000000001', null) -> 'plans' <> '[]'::jsonb then perform fail('changes', 'the first look named parts of Plans'); end if;
  perform count_is('the money it would add', 'select coalesce(sum(price),0)::bigint from home_gifts', 32);
  perform count_is('a payment that would give it away', 'select count(*) from home_spend where amount > 50', 0); perform count_is('or what it adds to the total', 'select sum(amount)::bigint from home_spend where category = ''presents''', null);
  perform want('or by changing it', 'update home_spend set what = ''x'' where category = ''presents''', '0');
  perform want('find it by changing it', 'update home_gifts set state = ''bought'' where price > 50', '0');
  perform count_is('someone else''s private goal', 'select count(*) from home_goals where private', 0);
  perform count_is('its log', 'select count(*) from home_goal_logs', 1);
  perform want('log against it', 'insert into home_goal_logs (household_id, goal_id) values (''aaaaaaaa-0000-0000-0000-000000000001'',''e0000000-0000-0000-0000-000000000001'')', 'refused');
  perform want('keep a private goal of one''s own', 'insert into home_goals (household_id, owner, title, private) values (''aaaaaaaa-0000-0000-0000-000000000001'',''a0000000-0000-0000-0000-000000000002'',''Mine'',true)', '1');
  perform want('put a private goal on somebody else', 'insert into home_goals (household_id, owner, title, private) values (''aaaaaaaa-0000-0000-0000-000000000001'',''a0000000-0000-0000-0000-000000000001'',''Theirs'',true)', 'refused');
  if home_context()::text like '%Pottery%' then perform fail('home_context', 'gave the present away'); end if;
  perform pass('access: a hidden present and a private goal cannot be read, counted, changed or found');
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$ begin
  perform count_is('a viewer reads bills', 'select count(*) from home_bills', 2);
  perform count_is('an unlinked account sees nothing hidden from anybody', 'select count(*) from home_gifts where hidden_from is not null', 0);
  perform count_is('nor any budget', 'select count(*) from home_present_budgets', 0);
  perform want('a viewer adds nothing', 'insert into home_basket (household_id, label) values (''aaaaaaaa-0000-0000-0000-000000000001'',''Cake'')', 'refused');
  perform want('a viewer saves no recipe', 'select home_save_recipe(''aaaaaaaa-0000-0000-0000-000000000001'',''f1000000-0000-0000-0000-000000000001'',''{"name":"x"}'',null)', 'refused');
  perform want('a viewer changes nothing', 'update home_basket set state = ''dropped''', '0');
  perform pass('access: a viewer looks and changes nothing');
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
do $$ declare t text; begin
  foreach t in array array['bills','home_bills','work_items','properties','pots','ra_variables','home_gifts','home_present_budgets','home_cards','home_goals','home_goal_logs','home_logins','home_records','home_log','home_inbox','households','home_people','home_orders','home_days','home_spend','home_readings','home_tariffs','home_drawings','home_setup','home_use','home_work_spend'] loop
    perform count_is('a wall panel and ' || t, 'select count(*) from ' || t, 0);
  end loop;
  perform count_is('a wall panel is told who lives here, not the address book', 'select count(*) from home_for_panel(''aaaaaaaa-0000-0000-0000-000000000001'',''home_people'')', 2);
  perform count_is('and nothing about them but a name', 'select count(*) from home_for_panel(''aaaaaaaa-0000-0000-0000-000000000001'',''home_people'') j where j ?| array[''birthday'',''phone'',''email'',''address'',''notes'']', 0);
  perform count_is('and what is on its way, not what it cost', 'select count(*) from home_for_panel(''aaaaaaaa-0000-0000-0000-000000000001'',''home_orders'') j where j ->> ''shop'' = ''Shop'' and not j ? ''total''', 1);
  perform count_is('of this household only', 'select count(*) from home_for_panel(''bbbbbbbb-0000-0000-0000-000000000001'',''home_people'')', 0);
  perform count_is('and where the water is turned off, but not the colour of the hall', 'select count(*) from home_for_panel(''aaaaaaaa-0000-0000-0000-000000000001'',''home_records'')', 1);
  perform count_is('a wall panel sees the list', 'select count(*) from home_basket where state = ''wanted''', 1);
  perform want('a wall panel ticks a job', 'insert into home_chore_logs (household_id, chore_id) values (''aaaaaaaa-0000-0000-0000-000000000001'',''c0000000-0000-0000-0000-000000000001'')', '1');
  perform want('a wall panel adds to the list', 'insert into home_basket (household_id, label) values (''aaaaaaaa-0000-0000-0000-000000000001'',''Tea'')', '1');
  perform want('a wall panel does not edit it', 'update home_basket set state = ''dropped''', '0');
  perform pass('access: a wall panel shows the day and the house, and no money, contacts, logins, goals or presents');
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
do $$ begin
  perform count_is('the hub sees no bills', 'select count(*) from bills', 0);
  perform want('the hub adds a day''s meter totals', 'insert into home_days (household_id, property_id, on_date, electricity_kwh) values (''aaaaaaaa-0000-0000-0000-000000000001'',''d0000000-0000-0000-0000-000000000001'',''2027-01-14'',7.2)', '1');
  if home_changed('aaaaaaaa-0000-0000-0000-000000000001', now() - interval '1 hour') -> 'plans' <> '[]'::jsonb then perform fail('changes', 'told the hub that plans had moved'); end if;
  if home_changed('aaaaaaaa-0000-0000-0000-000000000001', now() - interval '1 hour') -> 'tables' ?| array['bills','home_gifts','home_goals','home_present_budgets','home_spend','home_readings'] then perform fail('changes', 'told the hub about money or presents'); end if;
  perform want('the hub ticks nobody''s jobs', 'insert into home_chore_logs (household_id, chore_id) values (''aaaaaaaa-0000-0000-0000-000000000001'',''c0000000-0000-0000-0000-000000000001'')', 'refused');
  perform pass('access: the hub adds meter totals and reads the register, and nothing else');
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
do $$ declare t text; begin
  for t in select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' and table_name like 'home\_%' loop
    perform count_is('next door and ' || t, format('select count(*) from %I where household_id = ''aaaaaaaa-0000-0000-0000-000000000001''', t), 0);
  end loop;
  perform want('next door writes into ours', 'insert into home_basket (household_id, label) values (''aaaaaaaa-0000-0000-0000-000000000001'',''Bricks'')', 'refused');
  perform pass('access: another household sees and changes nothing of ours');
end $$;

reset role;
-- Moving on: what is true of one house stays with it.
do $$ declare hh uuid := 'aaaaaaaa-0000-0000-0000-000000000001'; old uuid := 'd0000000-0000-0000-0000-000000000001'; nxt uuid := 'd0000000-0000-0000-0000-000000000002'; begin
  update properties set status = 'sold' where id = old;
  perform count_is('with no house, no stop tap', 'select count(*) from home_records_here where kind = ''where''', 0); perform count_is('but the kettle came along', 'select count(*) from home_records_here where title = ''Kettle''', 1);
  insert into home_records (household_id, title, kind) values (hh, 'Stop tap: in the garage', 'where'); insert into home_setup (household_id, key) values (hh, 'keys-day'), (hh, 'locks');
  update properties set status = 'owned' where id = nxt;
  perform count_is('what was written before it was theirs is this house''s', 'select count(*) from home_records_here where title = ''Stop tap: in the garage''', 1); perform count_is('the ticks as well', 'select count(*) from home_setup_here', 2); perform count_is('and nothing of the last one', 'select count(*) from home_records_here where title like ''Stop tap: under%''', 0);
  update properties set status = 'candidate' where id = nxt; insert into home_records (household_id, title, kind) values (hh, 'Stop tap: by the road', 'where'); update properties set status = 'owned' where id = old;
  perform count_is('with no day for the keys, it is about where they live now', 'select count(*) from home_records_here where title = ''Stop tap: by the road''', 0); perform count_is('and the first house has its own back', 'select count(*) from home_records_here where kind = ''where''', 1);
  update properties set status = 'active' where id = old;
  perform pass('household: a stop tap belongs to a house, and a kettle to whoever owns it');
end $$;

do $$ declare c jsonb; bad text; begin
  -- The app reads through these grants, and the policies decide the rows.
  -- A table made after the grant was written used to be missed by it.
  select string_agg(relname, ', ') into bad from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r','v') and not has_table_privilege('authenticated', oid, 'select');
  if bad is not null then perform fail('grants', 'a signed-in page cannot read ' || bad); end if;
  select string_agg(relname, ', ') into bad from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r','v') and has_any_column_privilege('anon', oid, 'select, insert, update');
  if bad is not null then perform fail('grants', 'somebody not signed in can reach ' || bad); end if;
  select string_agg(relname, ', ') into bad from pg_class where relnamespace = 'public'::regnamespace and ((relkind = 'r' and not (relrowsecurity and relforcerowsecurity)) or (relkind = 'v' and not coalesce(array_to_string(reloptions, ',') ~ 'security_invoker=(on|true)', false)));
  if bad is not null then perform fail('grants', 'nothing guards ' || bad); end if;
  perform pass('access: a signed-in page can read every table, each guarded, and nobody else can read any');
  c := home_context('aaaaaaaa-0000-0000-0000-000000000001');
  if (c ->> 'to_buy')::int <> 2 or jsonb_array_length(c -> 'people') <> 2 then perform fail('home_context', c::text); end if;
  begin update home_log set action = 'added'; perform fail('home_log', 'was edited'); exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; end;
  perform pass('household: one call grounds a conversation, and the log cannot be edited by anybody');
end $$;
rollback;
