// The app and the database say the same thing about what a browser may
// write. Either one drifting is a save that fails on somebody's phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TABLES } from '../../app/data/tables.js';
import { example } from '../../app/data/example.js';

const access = readFileSync(new URL('../../supabase/schema/99_access.sql', import.meta.url), 'utf8');
const schema = readFileSync(new URL('../../supabase/schema/98_household.sql', import.meta.url), 'utf8');
const granted = Object.fromEntries([...access.matchAll(/\('(\w+)',\s*'([^']+)'\)/g)].map(([, t, cols]) => [t, cols.split(',').map((c) => c.trim().replaceAll('"', ''))]));

test('every column the app writes is granted, and nothing more', () => {
  for (const [name, spec] of Object.entries(TABLES)) {
    if (!spec.cols.length) { assert.ok(!granted[spec.table] || spec.byHub, `${name} is read only`); continue; }
    assert.deepEqual([...spec.cols].sort(), [...(granted[spec.table] ?? [])].sort(), name);
  }
});

test('closing a row uses columns the app may write', () => { for (const [name, spec] of Object.entries(TABLES)) for (const c of Object.keys(spec.closed ?? {})) assert.ok(spec.cols.includes(c), `${name}.${c}`); });

test('the example has no column the database lacks', () => {
  const extra = { bills: ['name', 'category', 'amount', 'previous_amount', 'cadence', 'next_due_on', 'is_active', 'confidence', 'ends_on', 'deal_ends_on', 'last_used_on', 'provider', 'notes', 'starts_on', 'due_day', 'free_months', 'confirmed_at'],
    rates: ['fuel', 'unit_price', 'standing', 'starts_on', 'ends_on', 'name', 'confidence', 'status'], days: ['on_date', ...granted.home_days], works: ['spent_on', 'amount', 'description', 'vendor', 'confidence'] };
  for (const [name, rows] of Object.entries(example('2027-01-14'))) for (const row of rows) for (const k of Object.keys(row)) assert.ok(k === 'id' || k === TABLES[name].nested || TABLES[name].cols.includes(k) || extra[name]?.includes(k), `${name}.${k}`);
});

test('a login has nowhere to put a password', () => { const t = schema.slice(schema.indexOf('create table if not exists public.home_logins'), schema.indexOf('comment on table public.home_logins')); assert.doesNotMatch(t, /password|pin|secret|recovery/i); });
