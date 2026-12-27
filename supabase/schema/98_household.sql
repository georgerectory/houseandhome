-- ------------------------------------------------------------------
-- 98_household.sql - The everyday rows: people, shopping, meals, jobs,
-- dates, presents, goals, records; and the house's own devices, rules
-- and scenes.
--
-- These are the only tables the app writes. Everything else in this
-- database is written in conversation, through the connector, and
-- 99_access.sql refuses a browser that tries.
--
-- The app's side of this file is app/data/tables.js. A test reads both
-- and fails if a column the app writes is not granted here.
--
-- Nothing is deleted: a row closes with a status. What a change replaced
-- is kept in home_log.
-- ------------------------------------------------------------------

-- ---------------------------------------------------------------
-- People. The two who live here, family, friends and trades, in one
-- list: a birthday, a phone number and who did the job are all facts
-- about a person. `kind = 'member'` is somebody who lives here, and is
-- who jobs, goals and rows point at, signed in or not.
-- ---------------------------------------------------------------
create table if not exists public.home_people (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null check (length(trim(name)) > 0),
  initials     text,
  kind         text not null default 'contact' check (kind in ('member','contact')),
  relation     text,
  birthday     date,
  phone        text,
  email        text,
  address      text,
  card_list    boolean not null default false,
  presents     boolean not null default false,
  trade        boolean not null default false,
  have_back    boolean,
  looks_after  text[] not null default '{}',
  notes        text,
  status       text not null default 'active' check (status in ('active','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on column public.home_people.looks_after is
  'What somebody who lives here looks after: room:kitchen, device:boiler, list:shopping.';
comment on column public.home_people.have_back is
  'A trade: true, false, or empty when nobody has said.';
create index if not exists home_people_household_idx on public.home_people (household_id, kind, status);

-- Which person an account is. Roles: 'owner' and 'member' may change the
-- everyday rows; 'viewer' looks; 'panel' is an iPad on a wall and 'hub'
-- is the box in the cupboard, and neither is a person, so neither sees
-- money, plans, contacts, logins, goals or presents.
alter table public.household_members add column if not exists person_id uuid references public.home_people (id) on delete set null;
alter table public.household_members drop constraint if exists household_members_role_check;
alter table public.household_members add constraint household_members_role_check
  check (role in ('owner','member','viewer','panel','hub'));

-- ---------------------------------------------------------------
-- Who is asking. is_household_member() guards every table written
-- before this file, so leaving the two machines out of it there keeps
-- them out of all of it, including any table added later.
-- ---------------------------------------------------------------
create or replace function public.is_household_member(p_household_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.household_members m
     where m.household_id = p_household_id
       and m.user_id = auth.uid()
       and m.role not in ('panel','hub')
  );
$$;
revoke execute on function public.is_household_member(uuid) from public, anon;
grant execute on function public.is_household_member(uuid) to authenticated;

-- The rest read the caller's own membership row through its own policy,
-- so they need no special rights.
create or replace function public.my_role(p_household_id uuid)
returns text language sql stable set search_path = public as $$
  select m.role from public.household_members m
   where m.household_id = p_household_id and m.user_id = auth.uid();
$$;
create or replace function public.my_person(p_household_id uuid)
returns uuid language sql stable set search_path = public as $$
  select m.person_id from public.household_members m
   where m.household_id = p_household_id and m.user_id = auth.uid();
$$;
comment on function public.my_person(uuid) is
  'Which person the caller is. NULL for a panel, a hub or an unlinked account, and a private row is then hidden: it fails closed.';
revoke execute on function public.my_role(uuid) from public, anon;
revoke execute on function public.my_person(uuid) from public, anon;
grant execute on function public.my_role(uuid) to authenticated;
grant execute on function public.my_person(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Shopping. A product is something bought again and again; a price is
-- one shop's offer on a day; the basket is what is wanted; an order is
-- what was asked for and has not turned up yet.
-- ---------------------------------------------------------------
alter table public.consumables
  add column if not exists aisle      text not null default 'Other',
  add column if not exists pack_label text,
  add column if not exists pack_qty   numeric(12,3) check (pack_qty is null or pack_qty > 0),
  add column if not exists unit       text,
  add column if not exists shop       text not null default 'Supermarket',
  add column if not exists shop_ref   text,
  add column if not exists stock      numeric(12,3),
  add column if not exists keeps_days integer check (keeps_days is null or keeps_days > 0),
  add column if not exists status     text not null default 'active';
alter table public.consumables drop constraint if exists consumables_status_check;
alter table public.consumables add constraint consumables_status_check check (status in ('active','closed'));
comment on column public.consumables.shop_ref is
  'The shop''s own code for the thing (an Amazon ASIN), so a basket can be filled by link. Never an account or a card.';

create table if not exists public.home_prices (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  product_id   uuid not null references public.consumables (id) on delete cascade,
  shop         text not null,
  price        numeric(10,2) not null check (price >= 0),
  pack_qty     numeric(12,3) not null check (pack_qty > 0),
  pack_label   text,
  seen_on      date not null default current_date,
  url          text check (url is null or url ~ '^https://'),
  status       text not null default 'active' check (status in ('active','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists home_prices_product_idx on public.home_prices (product_id, seen_on desc);

create table if not exists public.home_orders (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  shop         text not null,
  label        text,
  placed_on    date not null default current_date,
  arrives_on   date,
  total        numeric(10,2) check (total is null or total >= 0),
  status       text not null default 'placed' check (status in ('placed','arrived','cancelled')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists home_orders_open_idx on public.home_orders (household_id, status, arrives_on);

create table if not exists public.home_basket (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  product_id   uuid references public.consumables (id) on delete set null,
  label        text not null check (length(trim(label)) > 0),
  aisle        text,
  quantity     numeric(10,2) not null default 1 check (quantity > 0),
  price        numeric(10,2) check (price is null or price >= 0),
  state        text not null default 'wanted' check (state in ('wanted','not_now','ordered','bought','dropped')),
  until        date,
  source       text not null default 'asked',
  added_by     uuid references public.home_people (id) on delete set null,
  order_id     uuid references public.home_orders (id) on delete set null,
  at           timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists home_basket_state_idx on public.home_basket (household_id, state, at desc);

-- ---------------------------------------------------------------
-- Food. `method` was one block of prose; steps are what a cook reads
-- one at a time, each with its own minutes.
-- ---------------------------------------------------------------
alter table public.recipes
  add column if not exists picture text,
  add column if not exists steps   jsonb not null default '[]'::jsonb,
  add column if not exists note    text,
  add column if not exists liked   boolean,
  add column if not exists status  text not null default 'active';
alter table public.recipes drop constraint if exists recipes_status_check;
alter table public.recipes add constraint recipes_status_check check (status in ('active','closed'));
alter table public.recipes drop constraint if exists recipes_steps_check;
alter table public.recipes add constraint recipes_steps_check check (jsonb_typeof(steps) = 'array');

alter table public.recipe_ingredients
  add column if not exists amount numeric(12,3),
  add column if not exists unit   text,
  add column if not exists basic  boolean not null default false,
  add column if not exists sort   smallint not null default 0;
comment on column public.recipe_ingredients.amount is
  'A number, so servings can change it. `quantity` is the older free text and is only read when this is empty.';

create table if not exists public.home_meals (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  on_date      date not null,
  meal         text not null default 'dinner' check (meal in ('breakfast','lunch','dinner')),
  recipe_id    uuid references public.recipes (id) on delete set null,
  label        text,
  cook         uuid references public.home_people (id) on delete set null,
  servings     smallint not null default 2 check (servings between 1 and 40),
  status       text not null default 'planned' check (status in ('planned','cooked','dropped')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists home_meals_date_idx on public.home_meals (household_id, on_date);

-- ---------------------------------------------------------------
-- Jobs. The job is the standing fact; a log line is each time it was
-- done or put off. When it is next needed is worked out, never stored.
-- `rooms` are purposes ('kitchen', 'bathroom'), not one house's rooms,
-- so the same jobs move house with the household.
-- ---------------------------------------------------------------
create table if not exists public.home_chores (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title        text not null check (length(trim(title)) > 0),
  rooms        text[] not null default '{}',
  every_days   numeric(6,1) not null default 7 check (every_days > 0),
  minutes      smallint not null default 10 check (minutes > 0),
  "order"      smallint not null default 2 check ("order" between 1 and 5),
  importance   smallint not null default 3 check (importance between 1 and 5),
  kind         text not null default 'clean' check (kind in ('clean','look after','outside','admin')),
  months       smallint[],
  assigned_to  uuid references public.home_people (id) on delete set null,
  last_done_on date,
  status       text not null default 'active' check (status in ('active','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists home_chores_household_idx on public.home_chores (household_id, status);

create table if not exists public.home_chore_logs (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  chore_id     uuid not null references public.home_chores (id) on delete cascade,
  done_on      date not null default current_date,
  done_by      uuid references public.home_people (id) on delete set null,
  skipped      boolean not null default false,
  undone       boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists home_chore_logs_idx on public.home_chore_logs (chore_id, done_on desc);

-- ---------------------------------------------------------------
-- Dates. The diary table already existed for the works; it gains who
-- is going, whether it takes the day, and whether it comes round again.
-- A repeat is one row: app/domain/when.js works out its days.
-- ---------------------------------------------------------------
alter table public.scheduled_events
  add column if not exists people uuid[] not null default '{}',
  add column if not exists blocks boolean,
  add column if not exists repeats text check (repeats in ('day','week','fortnight','month','year')),
  add column if not exists repeats_until date,
  add column if not exists skips date[] not null default '{}';
comment on column public.scheduled_events.skips is 'Days a repeat does not happen on, though it otherwise would.';
comment on column public.scheduled_events.blocks is
  'True or false when somebody has said whether this takes up the day; empty leaves it to its length.';

create table if not exists public.home_occasions (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title        text not null,
  month        smallint not null check (month between 1 and 12),
  day          smallint not null check (day between 1 and 31),
  kind         text not null default 'other' check (kind in ('christmas','anniversary','other')),
  presents     boolean not null default false,
  cards        boolean not null default false,
  status       text not null default 'active' check (status in ('active','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- A present is never shown to the person it is for, and can be hidden
-- from anybody else. The policy in 99_access.sql does the hiding, so no
-- list, total, search or download can give it away.
create table if not exists public.home_gifts (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  person_id    uuid references public.home_people (id) on delete set null,
  occasion     text not null default 'birthday',
  year         smallint not null,
  idea         text not null,
  price        numeric(10,2) check (price is null or price >= 0),
  url          text check (url is null or url ~ '^https://'),
  state        text not null default 'idea' check (state in ('idea','ordered','bought','wrapped','given')),
  bought_by    uuid references public.home_people (id) on delete set null,
  hidden_from  uuid references public.home_people (id) on delete set null,
  status       text not null default 'active' check (status in ('active','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists home_gifts_idx on public.home_gifts (household_id, year, person_id);

-- What is set aside for somebody's presents. Its own table, because a
-- policy hides rows and never a column: they must not read it.
create table if not exists public.home_present_budgets (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  person_id    uuid not null references public.home_people (id) on delete cascade,
  amount       numeric(10,2) not null check (amount >= 0),
  status       text not null default 'active' check (status in ('active','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index if not exists home_present_budgets_one on public.home_present_budgets (person_id) where status = 'active';

create table if not exists public.home_cards (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  person_id    uuid not null references public.home_people (id) on delete cascade,
  occasion     text not null default 'christmas',
  year         smallint not null,
  state        text not null default 'to_write' check (state in ('to_write','written','posted','none')),
  from_them    boolean not null default false,
  status       text not null default 'active' check (status in ('active','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (household_id, person_id, occasion, year)
);

-- ---------------------------------------------------------------
-- Goals. PRIVATE is the default. One marked private is its owner's
-- alone: the other member cannot read it, count it or find it.
-- ---------------------------------------------------------------
create table if not exists public.home_goals (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  owner        uuid references public.home_people (id) on delete set null,
  title        text not null check (length(trim(title)) > 0),
  kind         text not null default 'once' check (kind in ('once','weekly','count','measure','avoid')),
  target       numeric(12,2),
  unit         text,
  start_value  numeric(12,2),
  starts_on    date,
  year         smallint,
  private      boolean not null default true,
  note         text,
  sort         smallint not null default 0,
  status       text not null default 'active' check (status in ('active','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists home_goals_idx on public.home_goals (household_id, owner, status);

create table if not exists public.home_goal_logs (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  goal_id      uuid not null references public.home_goals (id) on delete cascade,
  on_date      date not null default current_date,
  value        numeric(12,2),
  undone       boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists home_goal_logs_idx on public.home_goal_logs (goal_id, on_date desc);

-- ---------------------------------------------------------------
-- Records, and WHERE a login is kept. There is no column for a password
-- and there must never be one: a password manager holds those.
-- ---------------------------------------------------------------
create table if not exists public.home_logins (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  service      text not null,
  category     text not null default 'Other',
  where_kept   text,
  two_step     boolean,
  reviewed_on  date,
  notes        text,
  status       text not null default 'active' check (status in ('active','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on table public.home_logins is
  'An index of accounts: what exists and where its password is kept. Never the password, a PIN, a recovery code or a hint to one.';

create table if not exists public.home_records (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  property_id  uuid references public.properties (id) on delete cascade,
  asset_id     uuid references public.assets (id) on delete set null,
  title        text not null,
  kind         text not null default 'other',
  device       text,
  starts_on    date,
  ends_on      date,
  url          text check (url is null or url ~ '^https://'),
  notes        text,
  status       text not null default 'active' check (status in ('active','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (starts_on is null or ends_on is null or starts_on <= ends_on)
);
create index if not exists home_records_ends_idx on public.home_records (household_id, status, ends_on);

-- Anything said to the app that it could not file. Read at the start of
-- the next conversation, dealt with there, and closed.
create table if not exists public.home_inbox (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  text         text not null check (length(text) between 1 and 2000),
  at           timestamptz not null default now(),
  "by"         uuid references public.home_people (id) on delete set null,
  outcome      text,
  status       text not null default 'open' check (status in ('open','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- A bill can go up, go unused, and come to the end of its deal. The end
-- of a DEAL is not the end of the bill: ends_on is that.
alter table public.bills
  add column if not exists previous_amount numeric(12,2) check (previous_amount is null or previous_amount >= 0),
  add column if not exists deal_ends_on    date,
  add column if not exists last_used_on    date,
  add column if not exists free_months     smallint[] not null default '{}' check (free_months <@ array[1,2,3,4,5,6,7,8,9,10,11,12]::smallint[]);
comment on column public.bills.free_months is 'Months nothing is taken, as with council tax paid in ten.';

-- ---------------------------------------------------------------
-- The house itself. The register of what is fitted or planned, the
-- rules and the scenes. Written in conversation and read by the app and
-- the hub. A rule written here is a PROPOSAL until somebody standing in
-- the house accepts it on the hub, which is the only thing that runs it.
-- No address, key, code or token of any device belongs here: those stay
-- on the hub.
-- ---------------------------------------------------------------
create table if not exists public.home_devices (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  property_id  uuid not null references public.properties (id) on delete cascade,
  asset_id     uuid references public.assets (id) on delete set null,
  key          text not null check (key ~ '^[a-z0-9-]{2,60}$'),
  kind         text not null,
  name         text not null,
  room         text,
  level        text,
  x            numeric(8,3),
  y            numeric(8,3),
  h            numeric(8,3),
  status       text not null default 'planned' check (status in ('planned','in_use','spare','closed')),
  source       text not null default 'simulated' check (source ~ '^[a-z0-9_-]{2,30}$'),
  facts        jsonb not null default '{}'::jsonb check (jsonb_typeof(facts) = 'object'),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (property_id, key)
);

create table if not exists public.home_rules (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  property_id  uuid references public.properties (id) on delete cascade,
  key          text not null check (key ~ '^[a-z0-9-]{2,60}$'),
  kind         text not null default 'rule' check (kind in ('rule','scene')),
  name         text not null,
  body         jsonb not null check (jsonb_typeof(body) = 'object'),
  why          text,
  status       text not null default 'proposed' check (status in ('proposed','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (household_id, property_id, kind, key)
);
comment on table public.home_rules is
  'Rules and scenes offered to the house. The hub shows them for approval at home; accepting one is recorded there, never here, so nobody holding this database can make the house do anything.';

-- One line a day for each meter, so a year can be seen from anywhere
-- without asking the house. Added by the hub.
create table if not exists public.home_days (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  property_id  uuid not null references public.properties (id) on delete cascade,
  on_date      date not null,
  electricity_kwh numeric(10,3) check (electricity_kwh >= 0),
  gas_kwh      numeric(10,3) check (gas_kwh >= 0),
  water_l      numeric(10,1) check (water_l >= 0),
  cost         numeric(10,2),
  indoors_c    numeric(4,1),
  outdoors_c   numeric(4,1),
  online_share numeric(4,3) check (online_share between 0 and 1),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (property_id, on_date)
);
alter table public.home_days
  add column if not exists data_gb     numeric(9,2) check (data_gb >= 0),
  add column if not exists humidity    numeric(4,1) check (humidity between 0 and 100),
  add column if not exists degree_days numeric(5,2) check (degree_days >= 0),
  add column if not exists by_use      jsonb not null default '{}'::jsonb;
alter table public.home_days drop constraint if exists home_days_by_use_check;
alter table public.home_days add constraint home_days_by_use_check check (jsonb_typeof(by_use) = 'object');
comment on column public.home_days.by_use is
  'Electricity by what it was for (kitchen, laundry, heating, lights, screens, network, other), in kWh. Never by device: which one was on says who was in.';

-- ---------------------------------------------------------------
-- What was spent. One line for each payment, typed, or read from a bank
-- statement on the device that opened it: the date, the amount, who was
-- paid and what for. No account, card or balance has a place here. A
-- minus is money back. `ref` marks a statement's line, so the same line
-- read twice is one line. One that would give away a present is hidden
-- from the person it is for, as the present is.
-- ---------------------------------------------------------------
create table if not exists public.home_spend (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  on_date      date not null default current_date,
  amount       numeric(12,2) not null check (amount <> 0),
  what         text not null check (length(trim(what)) > 0),
  shop         text,
  category     text not null default 'other' check (category in ('groceries','eating_out','home','transport','fun','clothes','care',
                 'presents','holidays','pets','bills','works','other')),
  paid_by      uuid references public.home_people (id) on delete set null,
  order_id     uuid references public.home_orders (id) on delete set null,
  bill_id      uuid references public.bills (id) on delete set null,
  source       text not null default 'typed' check (source in ('typed','statement')),
  ref          text check (ref is null or ref ~ '^[a-z0-9-]{8,80}$'),
  hidden_from  uuid references public.home_people (id) on delete set null,
  status       text not null default 'active' check (status in ('active','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists home_spend_when_idx on public.home_spend (household_id, on_date desc);
create unique index if not exists home_spend_once on public.home_spend (household_id, ref) where ref is not null;

-- ---------------------------------------------------------------
-- What a meter said when somebody read it, for a house with no computer
-- of its own yet, and to check the one that has. `new_meter` is the first
-- reading of a meter that was changed. Which house it belongs to is
-- filled in here and never by the page; none means where the household
-- lives now, before any house here is theirs.
-- ---------------------------------------------------------------
create table if not exists public.home_readings (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  property_id  uuid references public.properties (id) on delete cascade,
  meter        text not null check (meter in ('electricity','electricity_night','gas','water')),
  on_date      date not null default current_date,
  value        numeric(12,3) not null check (value >= 0),
  unit         text not null default 'kwh' check (unit in ('kwh','m3','ft3')),
  estimated    boolean not null default false,
  new_meter    boolean not null default false,
  note         text,
  status       text not null default 'active' check (status in ('active','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists home_readings_when_idx on public.home_readings (household_id, meter, on_date desc);

-- What the work cost is shown beside it, so a page is told when it moves.
alter table public.spend_events add column if not exists updated_at timestamptz not null default now();
drop trigger if exists spend_events_updated_at on public.spend_events;
create trigger spend_events_updated_at before update on public.spend_events for each row execute function public.set_updated_at();

-- What a unit cost, and from when, so last winter is priced as it was.
-- Written in conversation, like every rate.
create table if not exists public.home_tariffs (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  property_id  uuid references public.properties (id) on delete cascade,
  fuel         text not null check (fuel in ('electricity','electricity_night','gas','water')),
  unit_price   numeric(10,5) not null check (unit_price >= 0),
  standing     numeric(8,4) not null default 0 check (standing >= 0),
  starts_on    date not null,
  ends_on      date check (ends_on is null or ends_on >= starts_on),
  name         text,
  confidence   text not null default 'drafted' references public.confidence_levels (key),
  status       text not null default 'active' check (status in ('active','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on column public.home_tariffs.unit_price is 'Pounds for one kWh, or for one litre of water in and out. standing is pounds a day.';

-- ---------------------------------------------------------------
-- The drawing of the real house: its walls, rooms and furniture, and
-- roughly where it is, for sunrise. Never in the repository, which
-- anybody can read. Made in conversation from a floor plan or a tape
-- measure. A new one takes over; the old one stays.
-- ---------------------------------------------------------------
create table if not exists public.home_drawings (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  property_id  uuid not null references public.properties (id) on delete cascade,
  name         text not null,
  drawing      jsonb not null check (drawing ? 'property' and drawing ? 'stage'),
  place        jsonb check (place is null or (jsonb_typeof(place -> 'lat') = 'number' and jsonb_typeof(place -> 'lon') = 'number')),
  in_use       boolean not null default true,
  confidence   text not null default 'drafted' references public.confidence_levels (key),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index if not exists home_drawings_one on public.home_drawings (property_id) where in_use;

-- ---------------------------------------------------------------
-- Moving in. What there is to find out and do is in the app
-- (app/domain/moving.js); most of it is ticked by the fact turning up in
-- its own list. This holds only what no list can show: done, or not ours.
-- ---------------------------------------------------------------
create table if not exists public.home_setup (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  property_id  uuid references public.properties (id) on delete cascade,
  key          text not null check (key ~ '^[a-z0-9-]{2,60}$'),
  state        text not null default 'done' check (state in ('done','not_ours','open')),
  on_date      date not null default current_date,
  by           uuid references public.home_people (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index if not exists home_setup_one on public.home_setup (household_id, property_id, key) nulls not distinct;

-- Which house a reading, a tick or a fact about the house belongs to is
-- not the page's to say. Where the stop tap is, what the paint is called
-- and what the boiler's label says are true of one house; a warranty goes
-- with whoever owns the thing.
create or replace function public.home_this_house()
returns trigger language plpgsql set search_path = public as $$
begin
  -- Two ifs: only one of the tables has a kind to ask about.
  if tg_table_name = 'home_records' then if not public.is_of_house(new.kind) then return new; end if; end if;
  new.property_id := coalesce(new.property_id, public.active_property_id(new.household_id)); return new;
end $$;
create or replace function public.is_of_house(kind text)
returns boolean language sql immutable set search_path = public as $$ select kind in ('where','finish','number') $$;
revoke execute on function public.is_of_house(text) from public, anon;
grant execute on function public.is_of_house(text) to authenticated;
revoke execute on function public.home_this_house() from public, anon, authenticated;
drop trigger if exists home_readings_house on public.home_readings;
create trigger home_readings_house before insert on public.home_readings for each row execute function public.home_this_house();
drop trigger if exists home_setup_house on public.home_setup;
create trigger home_setup_house before insert on public.home_setup for each row execute function public.home_this_house();
drop trigger if exists home_records_house on public.home_records;
create trigger home_records_house before insert or update of kind on public.home_records for each row execute function public.home_this_house();

-- Somebody who said which day they get the keys was writing about the next
-- house, whether or not it was the household's yet. When it becomes so, it
-- is given what they wrote. With no such day, what was written is about
-- where they lived before, and stays there.
create or replace function public.home_adopt()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status not in ('active','committed','owned') or old.status in ('active','committed','owned')
     or not exists (select 1 from public.home_setup s where s.household_id = new.household_id and s.property_id is null and s.key = 'keys-day' and s.state = 'done') then return new; end if;
  update public.home_setup s set property_id = new.id where s.household_id = new.household_id and s.property_id is null
     and not exists (select 1 from public.home_setup o where o.property_id = new.id and o.key = s.key);
  update public.home_readings r set property_id = new.id where r.household_id = new.household_id and r.property_id is null;
  update public.home_records r set property_id = new.id where r.household_id = new.household_id and r.property_id is null and public.is_of_house(r.kind);
  return new;
end $$;
revoke execute on function public.home_adopt() from public, anon, authenticated;
drop trigger if exists properties_adopt on public.properties;
create trigger properties_adopt after update of status on public.properties for each row execute function public.home_adopt();

-- ---------------------------------------------------------------
-- What changed, who changed it and what it said before. Written by a
-- trigger, so nothing can forget to, and nobody can edit it. A line
-- about a present or a goal is marked secret and shown to no browser.
-- ---------------------------------------------------------------
create table if not exists public.home_log (
  id           bigint generated always as identity primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  at           timestamptz not null default now(),
  user_id      uuid,
  person_id    uuid,
  tbl          text not null,
  row_id       uuid not null,
  action       text not null check (action in ('added','changed')),
  was          jsonb,
  secret       boolean not null default false
);
create index if not exists home_log_row_idx on public.home_log (tbl, row_id, at desc);
create index if not exists home_log_recent_idx on public.home_log (household_id, at desc);

create or replace function public.home_log_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare before jsonb; after jsonb; gone jsonb;
begin
  after := to_jsonb(new) - 'updated_at' - 'created_at';
  if tg_op = 'UPDATE' then
    before := to_jsonb(old) - 'updated_at' - 'created_at';
    select jsonb_object_agg(b.key, b.value) into gone
      from jsonb_each(before) b where b.value is distinct from after -> b.key;
    if gone is null then return new; end if;
  end if;
  insert into public.home_log (household_id, user_id, person_id, tbl, row_id, action, was, secret)
  values (new.household_id, auth.uid(),
          (select m.person_id from public.household_members m where m.user_id = auth.uid() and m.household_id = new.household_id),
          tg_table_name, new.id, case tg_op when 'INSERT' then 'added' else 'changed' end, gone,
          tg_table_name in ('home_gifts','home_present_budgets','home_goals','home_goal_logs') or after ->> 'hidden_from' is not null or before ->> 'hidden_from' is not null);
  return new;
end $$;
revoke execute on function public.home_log_write() from public, anon, authenticated;

create or replace function public.home_log_fixed()
returns trigger language plpgsql set search_path = public as $$
begin raise exception 'The household log is only ever added to.'; end $$;
revoke execute on function public.home_log_fixed() from public, anon, authenticated;
drop trigger if exists home_log_fixed on public.home_log;
create trigger home_log_fixed before update on public.home_log for each row execute function public.home_log_fixed();

do $$
declare t text;
begin
  foreach t in array array['home_people','home_prices','home_orders','home_basket','home_meals','home_chores','home_chore_logs',
    'home_occasions','home_gifts','home_present_budgets','home_cards','home_goals','home_goal_logs','home_logins','home_records','home_inbox',
    'home_devices','home_rules','home_days','home_spend','home_readings','home_tariffs','home_drawings','home_setup'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_updated_at', t);
  end loop;
  foreach t in array array['home_people','home_prices','home_orders','home_basket','home_meals','home_chores','home_chore_logs',
    'home_occasions','home_gifts','home_present_budgets','home_cards','home_goals','home_goal_logs','home_logins','home_records','home_inbox',
    'home_devices','home_rules','consumables','recipes','scheduled_events','home_spend','home_readings','home_tariffs'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_log', t);
    execute format('create trigger %I after insert or update on public.%I for each row execute function public.home_log_write()', t || '_log', t);
  end loop;
end $$;

-- ---------------------------------------------------------------
-- A row may only point at its own household. A foreign key proves the
-- other row exists; it does not prove whose it is.
-- ---------------------------------------------------------------
create or replace function public.home_same_household()
returns trigger language plpgsql security definer set search_path = public as $$
declare spec text; col text; tbl text; ref uuid; theirs uuid;
begin
  foreach spec in array tg_argv loop
    col := split_part(spec, ':', 1); tbl := split_part(spec, ':', 2);
    ref := (to_jsonb(new) ->> col)::uuid;
    if ref is null then continue; end if;
    execute format('select household_id from public.%I where id = $1', tbl) into theirs using ref;
    if theirs is distinct from new.household_id then
      raise exception '% points at another household', col using errcode = '42501';
    end if;
  end loop;
  return new;
end $$;
revoke execute on function public.home_same_household() from public, anon, authenticated;

do $$
declare r record;
begin
  for r in select * from (values
    ('home_prices',        array['product_id:consumables']),
    ('home_basket',        array['product_id:consumables','added_by:home_people','order_id:home_orders']),
    ('recipe_ingredients', array['recipe_id:recipes','consumable_id:consumables']),
    ('home_meals',         array['recipe_id:recipes','cook:home_people']),
    ('home_chores',        array['assigned_to:home_people']),
    ('home_chore_logs',    array['chore_id:home_chores','done_by:home_people']),
    ('home_gifts',         array['person_id:home_people','bought_by:home_people','hidden_from:home_people']),
    ('home_present_budgets', array['person_id:home_people']),
    ('home_cards',         array['person_id:home_people']),
    ('home_goals',         array['owner:home_people']),
    ('home_goal_logs',     array['goal_id:home_goals']),
    ('home_records',       array['property_id:properties','asset_id:assets']),
    ('home_inbox',         array['by:home_people']),
    ('home_devices',       array['property_id:properties','asset_id:assets']),
    ('home_rules',         array['property_id:properties']),
    ('home_days',          array['property_id:properties']),
    ('home_spend',         array['paid_by:home_people','order_id:home_orders','bill_id:bills','hidden_from:home_people']),
    ('home_readings',      array['property_id:properties']),
    ('home_tariffs',       array['property_id:properties']),
    ('home_drawings',      array['property_id:properties']),
    ('home_setup',         array['property_id:properties','by:home_people']),
    ('household_members',  array['person_id:home_people'])) v(t, refs)
  loop
    execute format('drop trigger if exists %I on public.%I', r.t || '_same_household', r.t);
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.home_same_household(%s)',
      r.t || '_same_household', r.t, (select string_agg(quote_literal(x), ',') from unnest(r.refs) x));
  end loop;
end $$;

-- ---------------------------------------------------------------
-- Two phones, one list. A page asks this every minute which of its lists
-- have changed, and reads only those. It runs with the caller's rights,
-- so a present somebody may not see does not show up as a change. The
-- twenty seconds cover a change that was being saved during the last look.
-- `plans` names the parts of Plans that moved, which only a conversation
-- changes: the house and its money, the search for one, the second-hand
-- hunt. A wall panel and the hub are not told: Plans is not theirs.
-- ---------------------------------------------------------------
create or replace function public.home_changed(hh uuid, since timestamptz)
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare t text; part text; hit boolean; out text[] := '{}'; plans text[] := '{}';
begin
  if since is not null then
    foreach t in array array['home_people','consumables','home_prices','home_basket','home_orders','recipes','home_meals','home_chores','home_chore_logs',
      'scheduled_events','home_occasions','home_gifts','home_present_budgets','home_cards','home_goals','home_goal_logs','bills','home_logins','home_records','home_inbox',
      'home_spend','home_readings','home_tariffs','home_days','home_setup','spend_events'] loop
      execute format('select exists (select 1 from public.%I where household_id = $1 and updated_at > $2)', t) into hit using hh, since - interval '20 seconds';
      if hit then out := out || t; end if;
    end loop;
    for part, t in select v.part, unnest(v.tables) from (values
        ('house',  array['properties','rooms','work_items','work_notes','house_facts','assets','storage_locations','inventory_items','stock_targets','stock_acquisitions',
                         'quotes','bills','pots','accounts','knowledge_links','document_sections','palettes','milestones','scheduled_events','building_stages','mp_finds']),
        ('road',   array['ra_variables','ra_scenarios','ra_roads','ra_rules','ra_listings','ra_comparables','ra_evidence','ra_pipeline_steps','ra_auction_houses',
                         'ra_auction_calendar','ra_auction_results','ra_playbook','ra_signals','decisions','contradictions','scheduled_events']),
        ('market', array['mp_brief','mp_profiles','mp_finds','mp_searches','mp_grounds','mp_makers','mp_checks','mp_price_obs','mp_new_buys','mp_benchmarks','properties'])) v(part, tables)
    loop
      exit when not public.is_household_member(hh); continue when part = any (plans);
      execute format('select exists (select 1 from public.%I where household_id = $1 and updated_at > $2)', t) into hit using hh, since - interval '20 seconds';
      if hit then plans := plans || part; end if;
    end loop;
  end if;
  return jsonb_build_object('at', now(), 'tables', to_jsonb(out), 'plans', to_jsonb(plans));
end $$;
revoke execute on function public.home_changed(uuid, timestamptz) from public, anon;
grant execute on function public.home_changed(uuid, timestamptz) to authenticated;

-- ---------------------------------------------------------------
-- What the app reads where the plain table would say too much: a bill
-- or a date belonging to a house that was let go is not this
-- household's any more. in_default_scope() is that rule's one home.
-- ---------------------------------------------------------------
create or replace view public.home_bills with (security_invoker = true) as
  select b.id, b.household_id, b.property_id, b.name, b.provider, b.category, b.amount, b.previous_amount, b.cadence, b.due_day,
         b.next_due_on, b.is_variable, b.is_active, b.cost_class, b.starts_on, b.ends_on, b.deal_ends_on, b.last_used_on,
         b.confidence, b.confirmed_at, b.notes, b.free_months
    from public.bills b
   where public.in_default_scope(b.household_id, b.property_id);

-- ---------------------------------------------------------------
-- What a wall panel is told of the two lists that say more than a panel
-- should. A policy hides rows and never a column, so it reads neither
-- table: this names, column by column, what may be on a wall.
-- ---------------------------------------------------------------
create or replace function public.home_for_panel(hh uuid, list text)
returns setof jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'initials', p.initials, 'kind', p.kind, 'looks_after', p.looks_after, 'status', p.status)
    from public.home_people p where list = 'home_people' and p.household_id = hh and p.kind = 'member' and p.status = 'active' and public.my_role(hh) is not null
  union all
  select jsonb_build_object('id', o.id, 'shop', o.shop, 'label', o.label, 'placed_on', o.placed_on, 'arrives_on', o.arrives_on, 'status', o.status)
    from public.home_orders o where list = 'home_orders' and o.household_id = hh and o.status = 'placed' and public.my_role(hh) is not null
  union all
  -- Only what somebody standing in water needs: where it is turned off.
  select jsonb_build_object('id', r.id, 'title', r.title, 'kind', r.kind, 'status', r.status)
    from public.home_records r where list = 'home_records' and r.household_id = hh and r.status = 'active' and r.kind = 'where' and public.my_role(hh) is not null
     and r.property_id is not distinct from public.active_property_id(hh)
     and split_part(r.title, ':', 1) ~* '(stop ?(tap|cock)|gas .*(lever|tap|valve)|fuse ?(board|box)|consumer unit|carbon monoxide|^co alarm|^heating|^hot water|^thermostat)';
$$;
revoke execute on function public.home_for_panel(uuid, text) from public, anon;
grant execute on function public.home_for_panel(uuid, text) to authenticated;

create or replace view public.home_events with (security_invoker = true) as
  select e.id, e.household_id, e.property_id, e.title, e.kind, e.starts_at, e.ends_at, e.all_day, e.location, e.people, e.blocks, e.notes, e.status,
         e.repeats, e.repeats_until, e.skips
    from public.scheduled_events e
   where public.in_default_scope(e.household_id, e.property_id);

-- ---------------------------------------------------------------
-- Readings, prices, days and ticks of the house lived in now. One that
-- was let go keeps its own, and they are not added to this one's.
-- ---------------------------------------------------------------
create or replace view public.home_meter_readings with (security_invoker = true) as
  select r.id, r.household_id, r.meter, r.on_date, r.value, r.unit, r.estimated, r.new_meter, r.note, r.status
    from public.home_readings r where r.property_id is not distinct from public.active_property_id(r.household_id);
create or replace view public.home_rates with (security_invoker = true) as
  select t.id, t.household_id, t.fuel, t.unit_price, t.standing, t.starts_on, t.ends_on, t.name, t.confidence, t.status
    from public.home_tariffs t where t.property_id is not distinct from public.active_property_id(t.household_id);
create or replace view public.home_use with (security_invoker = true) as
  select d.id, d.household_id, d.on_date, d.electricity_kwh, d.gas_kwh, d.water_l, d.cost, d.indoors_c, d.outdoors_c, d.humidity, d.degree_days, d.data_gb, d.online_share, d.by_use
    from public.home_days d where d.property_id = public.active_property_id(d.household_id);
create or replace view public.home_setup_here with (security_invoker = true) as
  select s.id, s.household_id, s.key, s.state, s.on_date, s.by
    from public.home_setup s where s.property_id is not distinct from public.active_property_id(s.household_id);
create or replace view public.home_records_here with (security_invoker = true) as
  select r.id, r.household_id, r.title, r.kind, r.device, r.starts_on, r.ends_on, r.url, r.notes, r.status
    from public.home_records r where not public.is_of_house(r.kind) or r.property_id is not distinct from public.active_property_id(r.household_id);
create or replace view public.home_drawn with (security_invoker = true) as
  select d.id, d.household_id, d.property_id, d.name, d.drawing, d.place, d.confidence, d.updated_at
    from public.home_drawings d where d.in_use and d.property_id = public.active_property_id(d.household_id);
-- What the work on the house has cost, beside everything else spent.
create or replace view public.home_work_spend with (security_invoker = true) as
  select e.id, e.household_id, e.spent_on, e.amount, e.description, e.vendor, e.confidence
    from public.spend_events e left join public.work_items w on w.id = e.work_item_id
   where public.in_default_scope(e.household_id, w.property_id);

-- ---------------------------------------------------------------
-- A recipe and what goes in it are saved together or not at all, so a
-- phone that loses its signal half way leaves no recipe with nothing in
-- it. Sent twice it is one recipe. With no list given, what goes in it is
-- left alone; a list given takes the place of the one before, line for
-- line, and lines left over are blanked and never read.
-- ---------------------------------------------------------------
alter table public.recipe_ingredients add column if not exists status text not null default 'active';
alter table public.recipe_ingredients drop constraint if exists recipe_ingredients_status_check;
alter table public.recipe_ingredients add constraint recipe_ingredients_status_check check (status in ('active','closed'));
create or replace function public.home_save_recipe(hh uuid, recipe uuid, fields jsonb, goes_in jsonb default null)
returns void language plpgsql security invoker set search_path = public as $$
declare x jsonb; n int := 0; line uuid; have uuid[];
begin
  if goes_in is not null and (jsonb_typeof(goes_in) <> 'array' or jsonb_array_length(goes_in) > 80) then raise exception 'A recipe has a list of up to 80 things in it.' using errcode = '22023'; end if;
  if exists (select 1 from recipes r where r.id = recipe and r.household_id = hh) then
    update recipes r set name = coalesce(fields ->> 'name', r.name),
      picture = case when fields ? 'picture' then fields ->> 'picture' else r.picture end, serves = case when fields ? 'serves' then (fields ->> 'serves')::int else r.serves end,
      prep_minutes = case when fields ? 'prep_minutes' then (fields ->> 'prep_minutes')::int else r.prep_minutes end, cook_minutes = case when fields ? 'cook_minutes' then (fields ->> 'cook_minutes')::int else r.cook_minutes end,
      tags = case when jsonb_typeof(fields -> 'tags') = 'array' then array(select jsonb_array_elements_text(fields -> 'tags')) else r.tags end, steps = case when jsonb_typeof(fields -> 'steps') = 'array' then fields -> 'steps' else r.steps end,
      note = case when fields ? 'note' then fields ->> 'note' else r.note end, source = case when fields ? 'source' then fields ->> 'source' else r.source end,
      liked = case when fields ? 'liked' then (fields ->> 'liked')::boolean else r.liked end, status = coalesce(fields ->> 'status', r.status)
     where r.id = recipe;
    if not found then raise exception 'You may not change that recipe.' using errcode = '42501'; end if;
  else
    insert into recipes (id, household_id, name, picture, serves, prep_minutes, cook_minutes, tags, steps, note, source, liked, status)
    values (recipe, hh, fields ->> 'name', fields ->> 'picture', (fields ->> 'serves')::int, (fields ->> 'prep_minutes')::int, (fields ->> 'cook_minutes')::int,
      case when jsonb_typeof(fields -> 'tags') = 'array' then array(select jsonb_array_elements_text(fields -> 'tags')) else '{}' end, case when jsonb_typeof(fields -> 'steps') = 'array' then fields -> 'steps' else '[]' end,
      fields ->> 'note', fields ->> 'source', (fields ->> 'liked')::boolean, coalesce(fields ->> 'status', 'active'));
  end if;
  if goes_in is null then return; end if;
  have := array(select i.id from recipe_ingredients i where i.recipe_id = recipe order by (i.status = 'closed'), i.sort, i.id);
  for x in select value from jsonb_array_elements(goes_in) loop
    n := n + 1; line := have[n];
    if line is null then
      insert into recipe_ingredients (household_id, recipe_id, consumable_id, label, quantity, amount, unit, basic, sort)
      values (hh, recipe, (x ->> 'product_id')::uuid, x ->> 'label', x ->> 'words', (x ->> 'quantity')::numeric, x ->> 'unit', coalesce((x ->> 'basic')::boolean, false), n);
    else
      update recipe_ingredients i set consumable_id = (x ->> 'product_id')::uuid, label = x ->> 'label', quantity = x ->> 'words', amount = (x ->> 'quantity')::numeric, unit = x ->> 'unit', basic = coalesce((x ->> 'basic')::boolean, false), sort = n, status = 'active' where i.id = line;
    end if;
  end loop;
  update recipe_ingredients i set status = 'closed' where i.recipe_id = recipe and i.id = any (have[n + 1:]) and i.status <> 'closed';
end $$;
revoke execute on function public.home_save_recipe(uuid, uuid, jsonb, jsonb) from public, anon;
grant execute on function public.home_save_recipe(uuid, uuid, jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------
-- home_context: the household at the start of a conversation. What was
-- left in the inbox, what is close, and what is running out, in one
-- call. brain_context() is the same thing for the house hunt.
-- ---------------------------------------------------------------
create or replace function public.home_context(p_household uuid default null)
returns jsonb language sql stable set search_path = public as $$
  with h as (select coalesce(p_household, public.current_household()) as id), d as (select public.london_today() as today)
  select jsonb_build_object(
    'inbox', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'text', i.text, 'at', i.at, 'by', p.name) order by i.at)
        from home_inbox i left join home_people p on p.id = i."by", h where i.household_id = h.id and i.status = 'open'), '[]'::jsonb),
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by p.created_at)
        from home_people p, h where p.household_id = h.id and p.kind = 'member' and p.status = 'active'), '[]'::jsonb),
    'to_buy', (select count(*) from home_basket b, h where b.household_id = h.id and b.state = 'wanted'),
    'orders_out', coalesce((select jsonb_agg(jsonb_build_object('shop', o.shop, 'label', o.label, 'arrives_on', o.arrives_on) order by o.arrives_on)
        from home_orders o, h where o.household_id = h.id and o.status = 'placed'), '[]'::jsonb),
    'running_low', coalesce((select jsonb_agg(c.name order by c.last_bought_on + c.reorder_interval_days)
        from consumables c, h, d where c.household_id = h.id and c.status = 'active' and c.last_bought_on is not null and c.reorder_interval_days is not null
         and c.last_bought_on + c.reorder_interval_days <= d.today + 3), '[]'::jsonb),
    'next_two_weeks', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('title', e.title, 'starts_at', e.starts_at, 'all_day', e.all_day, 'repeats', e.repeats)) order by e.starts_at)
        from home_events e, h, d where e.household_id = h.id and e.status in ('planned','confirmed') and e.starts_at < d.today + 14
         and (e.starts_at >= d.today or (e.repeats is not null and coalesce(e.repeats_until, d.today) >= d.today))), '[]'::jsonb),
    'ending_soon', coalesce((select jsonb_agg(jsonb_build_object('title', r.title, 'kind', r.kind, 'ends_on', r.ends_on) order by r.ends_on)
        from home_records r, h, d where r.household_id = h.id and r.status = 'active' and r.ends_on between d.today - 30 and d.today + 60), '[]'::jsonb),
    'deals_ending', coalesce((select jsonb_agg(jsonb_build_object('name', b.name, 'deal_ends_on', b.deal_ends_on, 'confidence', b.confidence) order by b.deal_ends_on)
        from home_bills b, h, d where b.household_id = h.id and b.is_active and b.deal_ends_on <= d.today + 60), '[]'::jsonb),
    'counts', (select jsonb_build_object(
        'products', (select count(*) from consumables c where c.household_id = h.id and c.status = 'active'),
        'recipes',  (select count(*) from recipes r where r.household_id = h.id and r.status = 'active'),
        'chores',   (select count(*) from home_chores c where c.household_id = h.id and c.status = 'active'),
        'goals',    (select count(*) from home_goals g where g.household_id = h.id and g.status = 'active'),
        'devices',  (select count(*) from home_devices v where v.household_id = h.id and v.status = 'in_use'),
        'rules_offered', (select count(*) from home_rules r where r.household_id = h.id and r.status = 'proposed')) from h));
$$;
revoke execute on function public.home_context(uuid) from public, anon;
grant execute on function public.home_context(uuid) to authenticated;
