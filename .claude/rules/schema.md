---
paths:
  - "supabase/**"
  - "tests/sql/**"
---

# The schema

- One file per domain, `NN_domain.sql`, applied in order and safe to
  apply again. A table, its row-level security, its policies, its grants
  and its test go in together.
- Row-level security is forced. Every view is `security_invoker`: this
  site ships a public key, and a view without it can be read by anybody.
- A `security definer` function pins `search_path` and has execute
  revoked from `anon` and `public`.
- The browser writes household tables only: `99_access.sql` is the list.
  A new action gets the narrowest grant or function that does it.
- Rows close. A money column changes only with `house.change_why`.
- A sum that also exists in JavaScript changes in both, and the parity
  check compares them.
- After a change use the `change-the-schema` skill: the live database and
  this folder must have the same fingerprint.
