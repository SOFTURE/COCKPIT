---
change_id: pglite-0-6
title: "@electric-sql/pglite 0.6 with @softure-ai/db 0.1.18"
status: archived
roadmap_item: null
branch: claude/project-thread-mpliwz
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
COCKPIT's in-process database (unit tests, e2e and local development) runs on `@electric-sql/pglite` 0.6.3, the
current release, with every test unchanged. Closes #331.

## Context
`package.json` pinned `@electric-sql/pglite` at `^0.5.17`, which on a 0.x version does not admit 0.6, so the nightly
in-range package update left it behind. `@softure-ai/db` 0.1.17 declared the peer range `^0.5.0` only; 0.1.18 widens it
to `^0.5.0 || ^0.6.0`, which unblocks the bump. PGlite 0.6 ships PostgreSQL 19: a data folder made by 0.5 no longer
opens (checked: a 0.5.17 folder opened by 0.6.3 fails with "PGlite failed to initialize properly"). The e2e folders are
rebuilt from nothing on every run (`e2e/prepare.ts`), the unit tests use a fresh template per run, so only a
developer's local `.data/dev` is affected; production runs on a Postgres server.

`@softure-ai/db` 0.1.18's `testing/global-setup` still only names the template folder (it does not build templates,
SOFTURE/AI#1756 open), so the local `tests/support/build-test-template.ts` from #332 stays.

## Constraints
- Only the bump plus the local-folder note in the README; no app code changes unless a gate shows a regression.
- No release, tag, publish or deploy.

## Notes
- Research skipped: the whole investigation is the package metadata (`npm view @softure-ai/db@0.1.18
  peerDependencies`), the global-setup source in the installed package, a grep for `pglite` in the app, and the
  0.5-folder-under-0.6 check; all recorded above.
- Frame skipped: the outcome is fixed by the issue.

## Decisions (auto)
- Raise both ranges (`@softure-ai/db` `^0.1.18`, `@electric-sql/pglite` `^0.6.3`), so the nightly in-range update keeps
  following them.
- The incompatible local folder gets a README note instead of a migration helper: it is a dev-only folder that
  `npm run migrate` recreates in seconds.

## Done
`@electric-sql/pglite` 0.6.3 with `@softure-ai/db` 0.1.18: gates, e2e and CI green; README tells a developer to
recreate a pre-0.6 `.data/dev`. No owner step; rides the next release.
