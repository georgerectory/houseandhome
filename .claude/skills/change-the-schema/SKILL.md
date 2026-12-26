---
name: change-the-schema
description: Changes the database safely - writes the schema file, tests it on a real Postgres, applies it to the live project and proves the two match. Use before any create, alter, policy, grant, view, function or trigger, and when a fingerprint or advisor check disagrees.
---

# Changing the schema

1. **Look first.** Read the domain's file in `supabase/schema/` and the
   live table.
2. **Write it in the file**, safe to apply twice. Table, forced row-level
   security, policies, grants and test together. Views are
   `security_invoker`. A `security definer` function pins `search_path`
   and has execute revoked from `public` and `anon`.
3. **Test it here.** `node tools/gates.mjs database`: two households, two
   people in one household, and nobody signed in.
4. **Apply it live** through the connector, one file at a time, with
   `set statement_timeout = '60s'`. It stops on the words DROP and DELETE,
   in data too.
5. **Prove it.** The security advisor shows no table without row-level
   security and no definer function `anon` can run. Then run
   `tools/schema-fingerprint.sql` through the connector and
   `npm run schema:fingerprint` here. Every line matches.
6. **Then commit.** Applied and not committed, or committed and not
   applied, shows up in step 5 and nowhere else.

- Data moves by a counted copy: count before, copy, count after, and only
  then retire the old column. Count with `count(*)`, not statistics.
- Signing in maps a username to an email in two places that must agree:
  `auth_email_for_username()` in `supabase/schema/05_auth.sql` and
  `app/data/session.js`.
- To make or reset a sign-in, run `bootstrap_owner()` from the connector
  only. The passphrase is typed there and written nowhere.
