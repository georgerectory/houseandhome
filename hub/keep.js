// keep.js - what the hub remembers through a power cut. One SQLite file
// in the hub's own folder, copied every night, fourteen nights kept.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readdirSync, rmSync, existsSync, chmodSync, statSync } from 'node:fs';
import { join } from 'node:path';

export function openKeep(folder) {
  mkdirSync(folder, { recursive: true, mode: 0o700 }); const file = join(folder, 'hub.db'); const db = new DatabaseSync(file); try { chmodSync(file, 0o600); } catch { /* not our file system */ }
  db.exec(`pragma journal_mode = wal; pragma synchronous = normal; pragma foreign_keys = on;
    create table if not exists secrets (person text primary key, salt text not null, hash text not null, kind text not null default 'person', tries integer not null default 0, locked_until integer not null default 0) strict;
    create table if not exists sessions (hash text primary key, person text not null, kind text not null, label text, made integer not null, seen integer not null, until integer not null) strict;
    create table if not exists states (device text primary key, state text not null, at integer not null) strict;
    create table if not exists readings (key text not null, at integer not null, value real not null, primary key (key, at)) strict, without rowid;
    create table if not exists days (key text not null, day text not null, value real not null, primary key (key, day)) strict, without rowid;
    create table if not exists log (id integer primary key autoincrement, at integer not null, kind text not null, body text not null) strict;
    create index if not exists log_at on log (at);
    create table if not exists facts (key text primary key, value text not null) strict;
    create trigger if not exists log_fixed before update on log begin select raise(abort, 'The log is only ever added to.'); end;`);
  const made = new Map(); const P = (sql) => { let s = made.get(sql); if (!s) { s = db.prepare(sql); made.set(sql, s); } return s; };
  const all = (fn) => { db.exec('begin immediate'); try { fn(); db.exec('commit'); } catch (e) { db.exec('rollback'); throw e; } };
  return {
    db, close: () => db.close(),
    get: (key, other = null) => { const r = P('select value from facts where key = ?').get(key); return r ? JSON.parse(r.value) : other; },
    set: (key, value) => { P('insert into facts values (?, ?) on conflict (key) do update set value = excluded.value').run(key, JSON.stringify(value)); },
    states: () => Object.fromEntries(P('select device, state from states').all().map((r) => [r.device, JSON.parse(r.state)])),
    saveStates: (list) => all(() => { for (const [id, s] of list) P('insert into states values (?, ?, ?) on conflict (device) do update set state = excluded.state, at = excluded.at').run(id, JSON.stringify(s), s.heard ?? 0); }),
    /** Minute readings, and running totals for the day. */
    saveReadings: (rows, days) => all(() => { for (const [k, t, v] of rows) P('insert or replace into readings values (?, ?, ?)').run(k, t, v); for (const [k, d, v] of days) P('insert into days values (?, ?, ?) on conflict (key, day) do update set value = excluded.value').run(k, d, v); }),
    readings: (since) => P('select key, at, value from readings where at >= ? order by at').all(since),
    days: () => P('select key, day, value from days').all(),
    note: (at, kind, body) => { P('insert into log (at, kind, body) values (?, ?, ?)').run(at, kind, JSON.stringify(body)); },
    notes: (since, limit = 500) => P('select at, kind, body from log where at >= ? order by id desc limit ?').all(since, limit).map((r) => ({ ...JSON.parse(r.body), at: r.at, kind: r.kind })),
    /** Fifteen days of minutes and two years of log; totals for ever. */
    tidy: (now) => { P('delete from readings where at < ?').run(now - 15 * 864e5); P('delete from log where at < ?').run(now - 730 * 864e5); P('delete from sessions where until < ?').run(now); },
    /** When the newest backup was finished, or null. */
    saved: () => { try { const to = join(folder, 'backups'); return Math.max(0, ...readdirSync(to).filter((n) => n.endsWith('.db')).map((n) => statSync(join(to, n)).mtimeMs)) || null; } catch { return null; } },
    backup: (day) => { const to = join(folder, 'backups'); mkdirSync(to, { recursive: true, mode: 0o700 }); const f = join(to, `hub-${day}.db`); if (!existsSync(f)) { db.exec(`vacuum into '${f.replaceAll("'", "''")}'`); chmodSync(f, 0o600); } for (const old of readdirSync(to).filter((n) => /^hub-\d{4}-\d\d-\d\d\.db$/.test(n)).sort().slice(0, -14)) rmSync(join(to, old)); return f; },
  };
}
