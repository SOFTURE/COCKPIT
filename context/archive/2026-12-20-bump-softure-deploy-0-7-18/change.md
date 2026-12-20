---
change_id: bump-softure-deploy-0-7-18
title: "The app keeps its own helper image on a shared host (@softure-ai/deploy 0.7.18)"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-w76n7i
created: 2026-12-20
updated: 2026-12-20
archived_at: 2026-12-20
---

## Intent
On a host shared by several apps, no app's nightly `maintain` removes this app's helper image, and a helper image that
went missing is built again instead of failing the off-site copy. The app runs `@softure-ai/deploy` 0.7.18 in
production (cockpit issue #360, the owner's word for the release, the deploy and one `maintain` run).

## Context
- deploy 0.7.18 (SOFTURE/AI#1852): the helper image moves to the app's own repository
  (`softure-deploy-tools-<name>`), the `tools-images` step lists only that repository, and `run_in_tools` rebuilds the
  image and runs once more on `docker run` exit 125 (never for a `--stdin` call). It also refreshes `IMAGE_PINS`
  (same Node 22.24.0 and Postgres 16.16 tags, new digests).
- Before: `TOOLS_REPOSITORY=softure-deploy-tools`, shared by every app on the host.

## Constraints
- The PR touches neither `roadmap.md` nor `state.json` (roadmap-sync owns them).
- On the shared server: no `maintain` of another app, nothing removed except this app's own helper images.

## Notes
- Research skipped: the package CHANGELOG and a render of `init` with 0.7.17 and 0.7.18 are the whole investigation.
- Frame skipped: the outcome is fixed by the owner's issue.
- The app had no workaround of its own for the shared image name; nothing to remove.

## Decisions (auto)
- `docker/server/deploy.sh` takes the template diff of 0.7.17 → 0.7.18 by hand (the app's file carries the database
  and off-site steps the plain render lacks): the own repository `softure-deploy-tools-cockpit`, the `-pg16` suffix kept,
  the exit-125 retry inside `run_in_tools` (which keeps the off-site env names), the refreshed Node and Postgres
  alpine digests of the helper image.
- The `Dockerfile`'s `NODE_IMAGE` takes the refreshed digest (the app image is rebuilt anyway).
- The compose file's `postgres:16.16` digest stays: the pin refresh is optional and moving it would restart the live
  database for a rebuilt image of the same version; it rides a later package update.
- Every SOFTURE/AI pin moves to `deploy@0.7.18` (`677b5d598c446c8911ca12041ca1afd0bb9a75f3`).
- The old shared `softure-deploy-tools:*` tags are left on the host: another app may still run a version before
  0.7.18 and use them (CHANGELOG: remove by hand once every app runs 0.7.18).

## Done
- Merged #361 (`c770ad8`), released `v2026.12.20` and deployed; one `maintain` ended `result|ok`
  (off-site copy not configured for this app). Closes cockpit issue #360.
