// parity-check.mjs - prove the JS engines and the SQL ones agree.
//
// Two implementations of one rule is a liability unless something
// mechanically forbids them drifting. This is that something: it drives
// the SQL through psql and the JS through the module, on the same
// inputs, and fails on any difference at all.
import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { allocate } from '../app/engine/allocate.js';
import { shoppingList } from '../app/engine/demand.js';
import { rank } from '../app/engine/priority.js';
import { readinessReport } from '../app/engine/readiness.js';
import { roadAheadParity } from './parity-road-ahead.mjs';
import { marketplaceParity } from './parity-marketplace.mjs';

const PGBIN = process.env.PGBIN || '/usr/lib/postgresql/16/bin';
const DB = process.env.PARITY_DB || 'househome_parity';
const SOCK = process.env.PGSOCK || '/var/tmp';
const PORT = process.env.PGPORT || '5433';

const asRoot = process.getuid && process.getuid() === 0;

// Provision the parity database from the schema rather than assuming one
// is already there. A gate that depends on a hand-made database passes on
// one machine and fails on the next, which is worse than not having it.
function sh(cmd) {
  const c = asRoot ? ['su', ['postgres', '-c', cmd]] : ['bash', ['-c', cmd]];
  return execFileSync(c[0], c[1], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function provision() {
  const stage = join(tmpdir(), `parity-schema-${randomUUID()}`);
  execFileSync('mkdir', ['-p', stage]);
  execFileSync('bash', ['-c',
    `cp ${new URL('../supabase/schema', import.meta.url).pathname}/*.sql ${stage}/ && chmod -R a+rX ${stage}`]);
  writeFileSync(join(stage, '00_shim.sql'), `
create schema if not exists auth;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create or replace function auth.uid() returns uuid
  language sql stable as $fn$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $fn$;
do $blk$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
end $blk$;
create table if not exists auth.users (
  id uuid primary key, instance_id uuid, aud text, role text, email text unique,
  encrypted_password text, email_confirmed_at timestamptz,
  created_at timestamptz default now(), updated_at timestamptz default now(),
  raw_app_meta_data jsonb, raw_user_meta_data jsonb);
`, { mode: 0o644 });

  sh(`${PGBIN}/psql -h ${SOCK} -p ${PORT} -U postgres -q -c "drop database if exists ${DB}" -c "create database ${DB}"`);
  sh(`${PGBIN}/psql -h ${SOCK} -p ${PORT} -U postgres -d ${DB} -q -v ON_ERROR_STOP=1 -f ${stage}/00_shim.sql`);
  // Read the directory rather than list the files. A hard-coded list is a
  // second home for "which schema files exist", and the day somebody adds
  // one and forgets this line, the parity gate applies a schema the SQL
  // gate does not - which is exactly the drift both gates are for.
  const files = readdirSync(stage)
    .filter((f) => f.endsWith('.sql') && f !== '00_shim.sql')
    .sort();
  for (const f of files) {
    sh(`${PGBIN}/psql -h ${SOCK} -p ${PORT} -U postgres -d ${DB} -q -v ON_ERROR_STOP=1 -f ${stage}/${f}`);
  }
  sh(`${PGBIN}/psql -h ${SOCK} -p ${PORT} -U postgres -d ${DB} -q -c "insert into households (id,name) values ('11111111-1111-1111-1111-111111111111','Parity') on conflict do nothing"`);
  execFileSync('rm', ['-rf', stage]);
}

provision();
// SQL goes through a file rather than -c: multi-line statements do not
// survive shell quoting intact, and a silently mangled query would make
// this check pass for the wrong reason.
function psql(sql) {
  const f = join(tmpdir(), `parity-${randomUUID()}.sql`);
  writeFileSync(f, sql, { mode: 0o644 });
  try {
    const inner = `${PGBIN}/psql -h ${SOCK} -p ${PORT} -U postgres -d ${DB} -qAt -F '|' -f ${f}`;
    const cmd = asRoot ? ['su', ['postgres', '-c', inner]] : ['bash', ['-c', inner]];
    return execFileSync(cmd[0], cmd[1], { encoding: 'utf8' }).trim();
  } finally {
    unlinkSync(f);
  }
}

const CASES = [
  { name: 'even split, small list', n: 5, amount: 100 },
  { name: 'typical backlog', n: 20, amount: 500 },
  { name: 'long tail - the floor share must hold', n: 120, amount: 250 },
  { name: 'awkward amount', n: 17, amount: 333.33 },
  { name: 'single item takes everything', n: 1, amount: 75 },
  { name: 'tiny deposit across many items', n: 60, amount: 5 },
  { name: 'cheap things at the top fill, and the rest is shared on', n: 30, amount: 500, cost: (g) => (g <= 4 ? 5 + g * 3.33 : 400) },
  { name: 'everything paid for, with some left over', n: 6, amount: 500, cost: (g) => g * 11.5 },
];
const price = (c, g) => (c.cost ? Math.round(c.cost(g) * 100) / 100 : 1000);

let failures = 0;

for (const c of CASES) {
  // The delete guard is doing its job here, so the fixture reset has to
  // opt in explicitly - exactly as a deliberate cleanup would. Without
  // this the rows accumulate and each case silently runs a longer list
  // than it claims.
  psql(`begin;
        set local house.allow_work_item_delete = 'on';
        delete from allocations;
        delete from deposits;
        delete from work_items where household_id='11111111-1111-1111-1111-111111111111';
        commit;`);
  psql(`insert into work_items (household_id, title, kind, cost_expected, cost_confidence, priority)
        values ${Array.from({ length: c.n }, (_, i) => `('11111111-1111-1111-1111-111111111111', 'P${i + 1}', 'renovation', ${price(c, i + 1)}, 'confirmed', ${i + 1})`).join(', ')};`);

  const raw = psql(`select work_item_id, rank, amount from allocation_preview('11111111-1111-1111-1111-111111111111', ${c.amount}) order by rank;`);
  const sqlRows = raw ? raw.split('\n').map((l) => {
    const [id, rank, amount] = l.split('|');
    return { id, rank: Number(rank), amount: Number(amount) };
  }) : [];

  const order = psql(`select id from work_items where household_id='11111111-1111-1111-1111-111111111111' and funding_stream = 'pot' and status not in ('done','dropped') order by priority, id;`);
  const ids = order ? order.split('\n') : [];
  const jsRows = allocate(ids.map((id, i) => ({ id, targetCost: price(c, i + 1), allocatedBalance: 0 })), c.amount);

  const sqlTotal = sqlRows.reduce((s, r) => s + r.amount, 0);
  const jsTotal = jsRows.reduce((s, r) => s + r.amount, 0);

  let diffs = 0;
  if (sqlRows.length !== jsRows.length) {
    diffs++;
    console.log(`  row count differs: sql=${sqlRows.length} js=${jsRows.length}`);
  } else {
    for (let i = 0; i < sqlRows.length; i++) {
      const a = sqlRows[i], b = jsRows[i];
      if (a.id !== b.id || Math.round(a.amount * 1e6) !== Math.round(b.amount * 1e6)) {
        if (diffs < 3) console.log(`  rank ${a.rank}: sql=${a.amount} js=${b.amount}`);
        diffs++;
      }
    }
  }

  const due = Math.min(c.amount, ids.reduce((s, _, i) => s + price(c, i + 1), 0)); const exact = Math.abs(sqlTotal - due) < 1e-9 && Math.abs(jsTotal - due) < 1e-9 && jsRows.every((r) => r.amount <= r.targetCost);
  const noZero = sqlRows.every((r) => r.amount > 0) && jsRows.every((r) => r.amount > 0);

  if (diffs === 0 && exact && noZero) {
    console.log(`PASS parity: ${c.name} (n=${c.n}, £${c.amount}) - identical, sums exactly, no zero shares`);
  } else {
    failures++;
    console.log(`FAIL parity: ${c.name} - diffs=${diffs} exactSum=${exact} noZeroShares=${noZero}`);
  }
}

// ---------------------------------------------------------------
// MONTH AFTER MONTH. One deposit cannot show whether both sides agree
// that a thing is PAID FOR: that is a balance built up in thirds of a
// pound meeting a round price. The page once added fractions, stopped at
// 349.99999999999994 of 350, and never said so. Every month here is one
// preview, written back as the balance the next month starts from.
// ---------------------------------------------------------------
{
  const hh = '11111111-1111-1111-1111-111111111111'; const COSTS = [350, 100, 33.33, 0.07, 1250.5, 66.67, 400]; const AMOUNT = 116.67;
  psql(`begin;
        set local house.allow_work_item_delete = 'on';
        delete from allocations; delete from deposits;
        delete from work_items where household_id='${hh}';
        insert into work_items (household_id, title, kind, cost_expected, cost_confidence, priority)
        values ${COSTS.map((c, i) => `('${hh}', 'M${i + 1}', 'renovation', ${c}, 'confirmed', ${i + 1})`).join(', ')};
        commit;`);
  const ids = psql(`select id from work_items where household_id='${hh}' order by priority;`).split('\n'); const had = new Map(ids.map((id) => [id, 0]));
  let wrong = 0; let months = 0; let paid = 0;
  while (paid < COSTS.length && months < 40) {
    months += 1; const js = allocate(ids.map((id, i) => ({ id, targetCost: COSTS[i], allocatedBalance: had.get(id) })), AMOUNT);
    const sql = new Map(psql(`select work_item_id, balance_after, funded_after from allocation_preview('${hh}', ${AMOUNT}) order by rank;
      update work_items w set allocated_balance = a.balance_after from allocation_preview('${hh}', ${AMOUNT}) a where a.work_item_id = w.id;`).split('\n').map((l) => { const [id, after, funded] = l.split('|'); return [id, { after: Number(after), funded: funded === 't' }]; }));
    for (const r of js) { const x = sql.get(r.id); if (!x || Math.round(x.after * 1e6) !== Math.round(r.balanceAfter * 1e6) || x.funded !== r.fundedAfter) { if (wrong < 3) console.log(`  month ${months} ${r.title || r.id}: sql=${x?.after} ${x?.funded} js=${r.balanceAfter} ${r.fundedAfter}`); wrong += 1; } had.set(r.id, r.balanceAfter); }
    paid = js.filter((r) => r.fundedAfter).length;
  }
  if (!wrong && paid === COSTS.length) console.log(`PASS parity: \u00a3${AMOUNT} a month until all ${COSTS.length} are paid for (${months} months) - the same balances, paid for in the same month`);
  else { failures++; console.log(`FAIL parity: month after month - diffs=${wrong} paid=${paid} of ${COSTS.length} after ${months}`); }
}

// ---------------------------------------------------------------
// DEMAND PARITY. engine/demand.js mirrors the shopping_list view, and
// it exists for the same reason allocate.js does: the fixture
// generator has to produce view-shaped rows so the front-end gate can
// run offline. Same liability, same remedy.
//
// The case is built to exercise every branch at once: a live job, a
// parked job, a purchase nothing requires, one already owned, one
// hired, and one closed.
// ---------------------------------------------------------------
const HH = '11111111-1111-1111-1111-111111111111';
psql(`begin;
      set local house.allow_work_item_delete = 'on';
      delete from knowledge_links where household_id='${HH}';
      delete from allocations; delete from deposits;
      delete from work_items where household_id='${HH}';
      commit;`);

psql(`insert into work_items (id, household_id, title, kind, status, horizon, phase,
        acquisition, cost_expected, cost_confidence) values
  ('aaaa0000-0000-0000-0000-000000000001','${HH}','Live job','renovation','planned','next','strip_out','new',null,'drafted'),
  ('aaaa0000-0000-0000-0000-000000000002','${HH}','Parked job','renovation','idea','someday','extension','new',null,'drafted'),
  ('bbbb0000-0000-0000-0000-000000000001','${HH}','Needed now','purchase','planned','next','strip_out','new',380,'drafted'),
  ('bbbb0000-0000-0000-0000-000000000002','${HH}','Digger hire','purchase','idea','someday','extension','hire',750,'drafted'),
  ('bbbb0000-0000-0000-0000-000000000003','${HH}','Bedding','purchase','planned','now','move_in','new',100,'confirmed'),
  ('bbbb0000-0000-0000-0000-000000000004','${HH}','Already owned','purchase','planned','now','move_in','owned',60,'drafted'),
  ('bbbb0000-0000-0000-0000-000000000005','${HH}','Bought already','purchase','done','now','move_in','new',40,'actual');
insert into knowledge_links (household_id, from_type, from_id, to_type, to_id, kind) values
  ('${HH}','work_item','aaaa0000-0000-0000-0000-000000000001','work_item','bbbb0000-0000-0000-0000-000000000001','requires_material'),
  ('${HH}','work_item','aaaa0000-0000-0000-0000-000000000002','work_item','bbbb0000-0000-0000-0000-000000000002','requires_material');`);

const sqlDemand = psql(`select id, demand_state, cost_in_scope, is_hire
  from shopping_list where household_id='${HH}' order by id;`)
  .split('\n').filter(Boolean).map((l) => {
    const [id, state, cost, hire] = l.split('|');
    return { id, state, cost: Number(cost), hire: hire === 't' };
  });

const rowsRaw = psql(`select id, kind, status, horizon, acquisition, coalesce(cost_expected::text,'')
  from work_items where household_id='${HH}' order by id;`);
const linksRaw = psql(`select from_id, to_id from knowledge_links
  where household_id='${HH}' and kind='requires_material' and valid_to is null;`);

const jsItems = rowsRaw.split('\n').filter(Boolean).map((l) => {
  const [id, kind, status, horizon, acquisition, cost] = l.split('|');
  return { id, kind, status, horizon, acquisition, cost_expected: cost === '' ? null : Number(cost) };
});
const jsLinks = linksRaw.split('\n').filter(Boolean).map((l) => {
  const [from_id, to_id] = l.split('|');
  return { from_id, to_id, from_type: 'work_item', to_type: 'work_item',
    kind: 'requires_material', valid_to: null };
});
const jsDemand = shoppingList(jsItems, jsLinks)
  .map((r) => ({ id: r.id, state: r.demand_state, cost: r.cost_in_scope, hire: r.is_hire }))
  .sort((a, b) => a.id.localeCompare(b.id));

let demandDiffs = 0;
if (sqlDemand.length !== jsDemand.length) {
  demandDiffs++;
  console.log(`  row count differs: sql=${sqlDemand.length} js=${jsDemand.length}`);
} else {
  for (let i = 0; i < sqlDemand.length; i++) {
    const a = sqlDemand[i], b = jsDemand[i];
    if (a.id !== b.id || a.state !== b.state
      || Math.round(a.cost * 100) !== Math.round(b.cost * 100) || a.hire !== b.hire) {
      console.log(`  ${a.id}: sql=${a.state}/${a.cost}/${a.hire} js=${b.state}/${b.cost}/${b.hire}`);
      demandDiffs++;
    }
  }
}
// Every branch must actually have been exercised, or the case proves
// only that two implementations agree about nothing happening.
const seen = new Set(sqlDemand.map((r) => r.state));
const allBranches = ['live', 'dormant', 'standalone', 'closed'].every((x) => seen.has(x));

if (demandDiffs === 0 && allBranches) {
  console.log(`PASS parity: demand states (${sqlDemand.length} rows) - identical across live, dormant, standalone and closed`);
} else {
  failures++;
  console.log(`FAIL parity: demand - diffs=${demandDiffs} allBranches=${allBranches} saw=${[...seen].join(',')}`);
}

// ---------------------------------------------------------------
// PRIORITY PARITY. engine/priority.js mirrors recompute_priorities()
// and, unlike allocate.js, had no gate - so it had already drifted: it
// wrote `idx + 1` and ignored priority_override entirely, meaning any
// item pinned by hand ranked one way in the database and another in
// the front end. The case includes an override for that reason.
// ---------------------------------------------------------------
psql(`begin;
      set local house.allow_work_item_delete = 'on';
      delete from knowledge_links where household_id='${HH}';
      delete from allocations; delete from deposits;
      delete from work_items where household_id='${HH}';
      commit;`);

psql(`delete from rooms where household_id='${HH}' and key='parity-room';
insert into rooms (id, household_id, key, name, room_weight) values
  ('cccc0000-0000-0000-0000-000000000001','${HH}','parity-room','Parity room', 4);
insert into work_items (household_id, room_id, title, kind, theme, benefit_type,
                        status, horizon, priority_override) values
  ('${HH}','cccc0000-0000-0000-0000-000000000001','High','renovation','make_safe','safety','planned','now',null),
  ('${HH}','cccc0000-0000-0000-0000-000000000001','Middle','renovation','make_dry','habitability','planned','now',null),
  ('${HH}','cccc0000-0000-0000-0000-000000000001','Low','decoration','cosmetic','enjoyment','planned','now',null),
  ('${HH}','cccc0000-0000-0000-0000-000000000001','Pinned','decoration','cosmetic','enjoyment','planned','now',1);
select public.recompute_priorities('${HH}');`);

const sqlRank = psql(`select w.title, w.priority_score, w.priority
  from work_items w where w.household_id='${HH}' order by w.title;`)
  .split('\n').filter(Boolean).map((l) => {
    const [title, score, priority] = l.split('|');
    return { title, score: Number(score), priority: Number(priority) };
  });

// The REAL ids, because the tie-break is `order by score desc, id` on
// both sides and feeding JS anything else compares a different
// sequence. The two orderings agree across the uuid charset, which is
// agreement by accident unless the test actually uses uuids.
const wRaw = psql(`select w.id, w.title, r.room_weight, t.theme_weight, b.benefit_weight,
    coalesce(w.priority_override::text,'')
  from work_items w
  left join rooms r on r.id = w.room_id
  left join themes t on t.key = w.theme
  left join benefit_types b on b.key = w.benefit_type
  where w.household_id='${HH}' order by w.title;`);
const jsIn = wRaw.split('\n').filter(Boolean).map((l) => {
  const [id, title, rw, tw, bw, ov] = l.split('|');
  return {
    id, title,
    roomWeight: Number(rw), themeWeight: Number(tw), benefitWeight: Number(bw),
    priority_override: ov === '' ? null : Number(ov),
  };
});
const jsRank = rank(jsIn)
  .map((r) => ({ title: r.title, score: r.score, priority: r.priority }))
  .sort((a, b) => a.title.localeCompare(b.title));

// An empty comparison passes vacuously - the same failure mode that
// made three RLS tests meaningless earlier in this session. Prove the
// rows exist before proving they agree.
let prioDiffs = 0;
if (sqlRank.length !== 4) {
  console.log(`  expected 4 rows, got ${sqlRank.length} - the fixture did not insert`);
  prioDiffs++;
}
if (sqlRank.length !== jsRank.length) {
  console.log(`  row count differs: sql=${sqlRank.length} js=${jsRank.length}`);
  prioDiffs++;
}
for (let i = 0; i < sqlRank.length; i++) {
  const a = sqlRank[i], b = jsRank[i];
  if (!b || a.title !== b.title || a.score !== b.score || a.priority !== b.priority) {
    console.log(`  ${a.title}: sql=score ${a.score}/priority ${a.priority} js=score ${b?.score}/priority ${b?.priority}`);
    prioDiffs++;
  }
}
const sawOverride = sqlRank.some((r) => r.title === 'Pinned' && r.priority === 1);
if (prioDiffs === 0 && sawOverride) {
  console.log(`PASS parity: priority (${sqlRank.length} rows) - identical, and priority_override wins in both`);
} else {
  failures++;
  console.log(`FAIL parity: priority - diffs=${prioDiffs} overrideHonoured=${sawOverride}`);
}

// ---------------------------------------------------------------
// READINESS PARITY. engine/readiness.js mirrors work_item_readiness.
//
// The case exercises every label at once, and the ORDER they are
// decided in is the part worth holding: a job that is both blocked and
// unfunded must come back blocked in both engines. If the two ever
// disagreed there, the site would tell somebody to go and spend money
// that changes nothing.
// ---------------------------------------------------------------
const RH = '22222222-2222-2222-2222-222222222222';
psql(`begin;
      set local house.allow_work_item_delete = 'on';
      delete from knowledge_links where household_id='${RH}';
      delete from work_items where household_id='${RH}';
      commit;`);
psql(`insert into households (id, name) values ('${RH}','Parity readiness')
        on conflict (id) do nothing;
insert into work_items (id, household_id, title, kind, status, horizon,
        acquisition, cost_expected, allocated_balance, cost_confidence) values
  ('cccc0000-0000-0000-0000-000000000001','${RH}','Ready','renovation','planned','now','new',0,0,'drafted'),
  ('cccc0000-0000-0000-0000-000000000002','${RH}','Funded','renovation','planned','now','new',500,500,'drafted'),
  ('cccc0000-0000-0000-0000-000000000003','${RH}','Unfunded','renovation','planned','now','new',500,0,'drafted'),
  ('cccc0000-0000-0000-0000-000000000004','${RH}','After the rewire','renovation','planned','now','new',500,0,'drafted'),
  ('cccc0000-0000-0000-0000-000000000005','${RH}','Needs lime','renovation','planned','now','new',0,0,'drafted'),
  ('cccc0000-0000-0000-0000-000000000006','${RH}','An idea','renovation','idea','someday','new',0,0,'drafted'),
  ('cccc0000-0000-0000-0000-000000000007','${RH}','Finished','renovation','done','now','new',0,0,'actual'),
  ('cccc0000-0000-0000-0000-000000000008','${RH}','Held up','renovation','blocked','now','new',0,0,'drafted'),
  ('dddd0000-0000-0000-0000-000000000001','${RH}','The rewire','renovation','planned','now','new',0,0,'drafted'),
  ('dddd0000-0000-0000-0000-000000000002','${RH}','Lime','purchase','planned','now','new',300,0,'drafted');
insert into knowledge_links (household_id, from_type, from_id, to_type, to_id, kind) values
  ('${RH}','work_item','dddd0000-0000-0000-0000-000000000001','work_item','cccc0000-0000-0000-0000-000000000004','must_precede'),
  ('${RH}','work_item','cccc0000-0000-0000-0000-000000000005','work_item','dddd0000-0000-0000-0000-000000000002','requires_material');`);

const sqlReady = psql(`select id, readiness from work_item_readiness
  where household_id='${RH}' order by id;`)
  .split('\n').filter(Boolean).map((l) => {
    const [id, readiness] = l.split('|');
    return { id, readiness };
  });

const rItemsRaw = psql(`select id, title, kind, status, acquisition,
    coalesce(cost_expected::text,''), coalesce(allocated_balance::text,'')
  from work_items where household_id='${RH}' order by id;`);
const rLinksRaw = psql(`select from_id, to_id, kind from knowledge_links
  where household_id='${RH}' and valid_to is null;`);
const rItems = rItemsRaw.split('\n').filter(Boolean).map((l) => {
  const [id, title, kind, status, acquisition, cost, alloc] = l.split('|');
  return { id, title, kind, status, acquisition,
    cost_expected: cost === '' ? null : Number(cost),
    allocated_balance: alloc === '' ? null : Number(alloc) };
});
const rLinks = rLinksRaw.split('\n').filter(Boolean).map((l) => {
  const [from_id, to_id, kind] = l.split('|');
  return { from_id, to_id, kind, from_type: 'work_item', to_type: 'work_item', valid_to: null };
});
const jsReady = readinessReport(rItems, rLinks)
  .map((r) => ({ id: r.id, readiness: r.readiness }))
  .sort((a, b) => a.id.localeCompare(b.id));

let readyDiffs = 0;
if (sqlReady.length !== jsReady.length) {
  readyDiffs++;
  console.log(`  row count differs: sql=${sqlReady.length} js=${jsReady.length}`);
} else {
  for (let i = 0; i < sqlReady.length; i++) {
    if (sqlReady[i].readiness !== jsReady[i].readiness) {
      console.log(`  ${sqlReady[i].id}: sql=${sqlReady[i].readiness} js=${jsReady[i].readiness}`);
      readyDiffs++;
    }
  }
}
const labels = new Set(sqlReady.map((r) => r.readiness));
const wanted = ['ready', 'waiting_on_work', 'waiting_on_materials',
  'waiting_on_money', 'not_decided', 'closed', 'blocked'];
const allLabels = wanted.every((x) => labels.has(x));
if (readyDiffs === 0 && allLabels) {
  console.log(`PASS parity: readiness (${sqlReady.length} rows) - identical across all ${wanted.length} labels`);
} else {
  failures++;
  console.log(`FAIL parity: readiness - diffs=${readyDiffs} allLabels=${allLabels} saw=${[...labels].join(',')}`);
}

// ROAD AHEAD PARITY. The listing assessor lives in appraise.js for the
// page and in ra_appraise() for any Claude with the connector; its cases
// are in parity-road-ahead.mjs.
const road = roadAheadParity(psql, HH);
failures += road.failures;

// Marketplace: the band, the grade, the guard, the queue and the alert
// ration, in engine/marketplace.js and in 95_/96_marketplace_*.sql.
const market = marketplaceParity(psql, HH);
failures += market.failures;

console.log('');
console.log(failures === 0 ? `Parity: all ${CASES.length + 3 + road.cases + market.cases} cases identical` : `Parity: ${failures} case(s) failed`);
process.exit(failures === 0 ? 0 : 1);
