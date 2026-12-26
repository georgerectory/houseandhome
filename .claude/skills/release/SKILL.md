---
name: release
description: Cuts a version of the app - number, changelog, checks, tag and publish - or puts the last good one back. Use when work is ready to go live, when the owner asks what changed, or when something live is broken.
---

# A release

1. **Decide the number** in `package.json` and `app/version.js`: the last
   part for a fix, the middle for something new, the first when the
   owner has to do something differently.
2. **Write it up** in `app/version.js`, which is the changelog and what
   the app shows: what a person would notice, newest first.
3. **Commit, then `npm run ship`.** It checks the commit in a clean copy
   and pushes it. Nothing goes round it.
4. **Publish** is a merge to `main`, on the owner's word. GitHub runs the
   same checks and publishes only the files `tools/publish.mjs` lists,
   when the repository's Settings, Pages, Source says "GitHub Actions".
   While it names a branch, GitHub publishes the branch as it stands, and
   the app neither opens with no connection nor says when it is newer.
5. **Look at the live page** on a phone, signed out and signed in. A
   device that has the app keeps the version it has, fetches the new one
   quietly and takes it up the next time it is opened, or when "A newer
   version" is pressed.
6. If there is a hub, update it as `hub/README.md` says.

**Putting it back.** Revert the commit on `main` and let it publish.
Schema changes are written so the version before still runs on them, so
the database does not have to go back.
