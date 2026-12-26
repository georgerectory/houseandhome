// door.js - who is asking.
//
// A person has a passphrase, to sign a device in, and a PIN, to unlock
// something from a panel that is already signed in. Both are kept only
// as salted scrypt hashes. A session is a random token in a cookie the
// page itself cannot read; the hub keeps only its hash.
//
// Five wrong tries and that name waits: a minute, then two, then four,
// up to an hour. It counts by name, so changing address does not help.
// Twenty wrong in one minute, whoever they name, and nobody can try for
// the rest of it: a sign-in is slow on purpose, and the house comes first.
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

const MIN = 60_000; const DAY = 864e5; const LIFE = { person: 180 * DAY, panel: 3650 * DAY };
const digest = (s) => createHash('sha256').update(s).digest('hex');
const stretch = (secret, salt) => scryptSync(String(secret).normalize('NFKC'), salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
const NOBODY = { salt: '00', hash: '0'.repeat(64) };

export function createDoor(keep, now = () => Date.now()) {
  const db = keep.db; const row = db.prepare('select * from secrets where person = ?');
  let wrong = []; const flooded = () => { const t = now(); wrong = wrong.filter((x) => t - x < MIN); return wrong.length >= 20; };
  const setSecret = (name, secret) => { const salt = randomBytes(16).toString('hex'); db.prepare('insert into secrets (person, salt, hash) values (?, ?, ?) on conflict (person) do update set salt = excluded.salt, hash = excluded.hash, tries = 0, locked_until = 0').run(name, salt, stretch(secret, salt).toString('hex')); };
  function check(name, secret) {
    const r = row.get(name); const t = now(); if (r && r.locked_until > t) return { ok: false, wait: Math.ceil((r.locked_until - t) / MIN) };
    // The same work whether or not the name exists, so the time taken
    // does not say who lives here.
    const good = timingSafeEqual(stretch(secret ?? '', (r ?? NOBODY).salt), Buffer.from((r ?? NOBODY).hash, 'hex')); if (!r) return { ok: false };
    if (good) { db.prepare('update secrets set tries = 0, locked_until = 0 where person = ?').run(name); return { ok: true }; }
    const tries = r.tries + 1; const wait = tries >= 5 ? Math.min(60, 2 ** (tries - 5)) : 0; db.prepare('update secrets set tries = ?, locked_until = ? where person = ?').run(tries, t + wait * MIN, name); return { ok: false, wait: wait || undefined };
  }
  return {
    setPassphrase(person, secret) { if (String(secret).length < 10) throw new Error('A passphrase needs at least 10 characters.'); setSecret(person, secret); this.signOutAll(person); },
    setPin(person, pin) { if (!/^\d{6,12}$/.test(pin)) throw new Error('A PIN is 6 to 12 digits.'); setSecret(`${person}#pin`, pin); },
    signIn(person, passphrase, { label = '', panel = false } = {}) {
      if (String(person).includes('#')) return { ok: false }; if (flooded()) return { ok: false, wait: 1, quiet: true }; const c = check(person, passphrase); if (!c.ok) { wrong.push(now()); return c; }
      const token = randomBytes(32).toString('base64url'); const kind = panel ? 'panel' : 'person'; const t = now(); db.prepare('insert into sessions values (?, ?, ?, ?, ?, ?, ?)').run(digest(token), person, kind, String(label).slice(0, 60), t, t, t + LIFE[kind]); return { ok: true, token, kind, seconds: LIFE[kind] / 1000 };
    },
    who(token) { if (!token || token.length > 100) return null; const s = db.prepare('select * from sessions where hash = ?').get(digest(token)); const t = now(); if (!s || s.until < t) return null; if (t - s.seen > 5 * MIN) db.prepare('update sessions set seen = ? where hash = ?').run(t, s.hash); return { person: s.kind === 'panel' ? null : s.person, kind: s.kind, label: s.label }; },
    checkPin: (person, pin) => check(`${person}#pin`, pin),
    knows: (person) => !!row.get(person),
    signOut(token) { if (token) db.prepare('delete from sessions where hash = ?').run(digest(token)); },
    signOutAll: (person) => Number(db.prepare('delete from sessions where person = ?').run(person).changes),
    sessions: () => db.prepare('select person, kind, label, made, seen from sessions order by seen desc').all(),
    /** A long secret for a phone's own shortcut: it can say "home" or
     *  "away" for its person and do nothing else. */
    hereToken(person) { const token = randomBytes(24).toString('base64url'); keep.set(`here:${person}`, digest(token)); return token; },
    isHere(person, token) { const h = keep.get(`here:${person}`); return !!h && !!token && timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(digest(token), 'hex')); },
  };
}
