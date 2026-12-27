// check-secrets.mjs - the rail that keeps private data out of a public
// repository.
//
// This repository is public. Two kinds of thing must never be committed
// to it, and neither is caught by the front-end lint:
//
//   1. Carried-over financial extracts. These are real figures from
//      another system, crossing as a file because two Supabase accounts
//      cannot be connected at once. They are gitignored - but a
//      gitignore is a default, not a guarantee: `git add -f` overrides
//      it, and so does a rule someone edits later.
//
//   2. The service_role key, which bypasses row-level security entirely.
//      The publishable key is safe to commit and is; that one is not.
//
// This checks what git ACTUALLY TRACKS, not what is on disk, because the
// question is only ever "could this be pushed" - and what it is about to
// track: a new file not yet added is one `git add` from being pushed, and
// a gate run before the commit is the one that has to see it. An ignored
// file is left out; forcing one in makes it tracked, and caught.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { privateMarkers } from './road-ahead-lib.mjs';

const failures = [];

const git = (...args) => execFileSync('git', ['ls-files', '-z', ...args], { encoding: 'utf8' }).split('\0').filter(Boolean);
function pushable() {
  try {
    return { tracked: new Set(git()), files: [...new Set([...git(), ...git('--others', '--exclude-standard')])] };
  } catch {
    // Not a git checkout: nothing can be pushed from here.
    return { tracked: null, files: null };
  }
}

const { tracked, files } = pushable();

if (files === null) {
  console.log('Secrets: not a git checkout, nothing to check.');
} else {
  // 1. Carried-over blobs, and Road Ahead's kit extract and exports.
  const blobs = files.filter((f) => /^data\/(carried|road-ahead)\/.+/.test(f) && !f.endsWith('README.md'));
  for (const f of blobs) {
    failures.push(tracked.has(f)
      ? `${f} is TRACKED BY GIT. Extracts are private and this repository is public.\n`
        + `     Remove it with: git rm --cached "${f}"`
      : `${f} is NOT IGNORED, so one git add would push it. Extracts are private: restore its .gitignore rule.`);
  }

  // 3. The owner's names, home village, salary and mortgage in principle,
  //    checked wherever the private kit extract is present - which is
  //    exactly where they could leak from. The values are read from it
  //    at check time; nothing here names them.
  //    Two generated files are spared the NUMBER markers only. The golden
  //    master comes from invented inputs by tools/road-ahead-golden.py, and
  //    Road Ahead's demo fixture from the golden master's listings by
  //    tools/build-road-fixture.mjs; both generators are themselves checked.
  //    Their figures are rounded to a thousand, so one matching the owner's
  //    is chance, not a leak, and editing a figure because it matched
  //    would only point at it. Names and places still apply to both.
  const EXTRACT = 'data/road-ahead/kit-extract.json';
  const INVENTED = new Set(['tests/fixtures/road-ahead-golden.json', 'data/fixtures/road-ahead.json']);
  if (existsSync(EXTRACT)) {
    let markers = { numbers: [], words: [] };
    try { markers = privateMarkers(JSON.parse(readFileSync(EXTRACT, 'utf8'))); } catch { /* an unreadable extract is the checksum gate's to report */ }
    for (const f of files) {
      let src;
      try { src = readFileSync(f, 'utf8'); } catch { continue; }
      if (src.includes('\0')) continue;
      const apply = INVENTED.has(f) ? markers.words : [...markers.numbers, ...markers.words];
      const hits = apply.filter((re) => re.test(src)).length;
      if (hits) failures.push(`${f} contains ${hits} of the owner's private markers (names, home village, salary or mortgage in principle).`);
    }
  }

  // 2. Anything that looks like a service_role key or a JWT carrying
  //    that role. Checked by content, because a key can be pasted into
  //    any file, not only a config one.
  const ROLE = /service_role/;
  const JWT = /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/;
  const SECRET_KEY = /\bsb_secret_[A-Za-z0-9_-]{8,}/;
  for (const f of files) {
    if (f === 'tools/check-secrets.mjs') continue;
    let src;
    try { src = readFileSync(f, 'utf8'); } catch { continue; }
    if (src.includes('\0')) continue;
    if (SECRET_KEY.test(src)) failures.push(`${f} contains what looks like a Supabase secret key.`);
    if (JWT.test(src)) failures.push(`${f} contains what looks like a JWT. Only the publishable key may be committed.`);
    // The word appears legitimately in prose that says it must never be
    // here; flag only an assignment to it.
    if (/service_role["']?\s*[:=]\s*["'][^"']{12,}/.test(src) && ROLE.test(src)) {
      failures.push(`${f} appears to assign a service_role key.`);
    }
  }

  // 4. What would point at a real person or a real door: a postcode, an
  //    email address or a phone number that is not one of the invented
  //    kinds. No list of real ones is kept; only what invented looks like.
  //    AB1 to AB9 and ZZ99 are ours; the numbers are Ofcom's for drama,
  //    and the one everybody in Britain rings about a gas leak.
  const POSTCODE = /\b[A-PR-UWYZ](?:\d{1,2}|[A-HK-Y]\d{1,2}|\d[A-HJKPS-UW]|[A-HK-Y]\d[ABEHMNPRV-Y]) \d[ABD-HJLNP-UW-Z]{2}\b/g; const OUR_CODES = /^(AB[1-9] |ZZ99 )/;
  const EMAIL = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi; const OUR_MAIL = /@(?:[a-z0-9-]+\.)*example\.(?:com|org|net)$|@houseandhome\.local$|^noreply@/i;
  const PHONE = /(?<![\d.])(?:\+44 ?|0)[1-9]\d{1,3} ?\d{3,4} ?\d{3,4}(?![\d.])/g; const OUR_PHONES = /^(?:\+44|0)(?:800111999|1632960\d{3}|7700900\d{3}|2079460\d{3}|1134960\d{3}|8081570\d{3})$/;
  for (const f of files) {
    if (/(^|\/)vendor\/|\.(woff2|png|jpe?g)$|^tools\/check-secrets\.mjs$|^package-lock\.json$/.test(f)) continue;
    let src; try { src = readFileSync(f, 'utf8'); } catch { continue; } if (src.includes('\0')) continue;
    const real = [...(src.match(POSTCODE) ?? []).filter((x) => !OUR_CODES.test(x)).map(() => 'a postcode'), ...(src.match(EMAIL) ?? []).filter((x) => !OUR_MAIL.test(x)).map(() => 'an email address'), ...(/\.(md|mjs|js|sql|html)$|fixtures\//.test(f) ? (src.match(PHONE) ?? []).filter((x) => / /.test(x.trim()) && !OUR_PHONES.test(x.replaceAll(' ', ''))).map(() => 'a phone number') : [])];
    if (real.length) failures.push(`${f} has ${[...new Set(real)].join(' and ')} that is not one of the invented kinds.`);
  }

  if (failures.length) {
    console.log('');
    for (const f of failures) console.log(`FAIL ${f}`);
    console.log('');
    console.log(`Secrets: ${failures.length} problem(s) in ${files.length} tracked and new files`);
    process.exit(1);
  }
  const privateNote = existsSync('data/road-ahead/kit-extract.json') ? ', none of the owner\'s private markers' : '';
  console.log(`Secrets: ${files.length} tracked and new files, no private data and no privileged key${privateNote}`);
}
