---
change_id: bump-softure-packages-2026-12-24
title: "The app runs on the newest SOFTURE packages, and a release leaves two images on the server"
status: archived
roadmap_item: null
branch: claude/bump-softure-2026-12-24
created: 2026-12-24
updated: 2026-12-24
archived_at: 2026-12-24
---

## Intent
Every `@softure-ai/*` package is on its newest version, and the files `softure-deploy init` generated follow
`@softure-ai/deploy` 0.7.27.

## Context
Eight packages move:

- auth 0.2.25 → 0.2.26, jobs 0.1.22 → 0.1.23, mcp-access 0.7.14 → 0.7.15, ui 0.3.13 → 0.3.14: a rejected server action
  shows an error in the packages' own forms instead of the error page; the redirect after login checks the normalised
  path; a malformed OAuth client id is an unknown client;
  a marker inside repository text reaches the assistant with round brackets instead of an invisible character, and
  look-alike spellings of the marker are caught too.
- core 0.2.11 → 0.2.12, security 0.2.18 → 0.2.19: additions this app does not use.
- theme-notion 0.64.1 → 0.64.2: a long word no longer widens a page on a phone.
- deploy 0.7.25 → 0.7.27: every `npx` of the generated files runs pinned without install scripts, or only what the app
  installed; after a healthy release the server keeps only the live and the previous image of the app; the Postgres
  16.16 image digest is refreshed.

`npx softure-skills doctor --audit`: no high or critical advisory.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.

## Notes
- Research skipped: the changelogs, a diff of the packages and a render of `init` with both deploy versions are the
  whole investigation.
- Frame skipped: the outcome is fixed by the package-update routine.

## Decisions (auto)
- The compose file takes the new `postgres:16.16` digest, which 0.7.18's bump left for a later package update. Both images
  hold the same build (`16.16-1.pgdg13+1` on Debian trixie), so only base packages differ and no collation changes. The
  next release restarts the database container once.

## Done
Packages at the versions above; the generated deploy files, the workflow pins and the helper image at deploy 0.7.27. The
next release restarts the database container once for the refreshed image. No owner step.
