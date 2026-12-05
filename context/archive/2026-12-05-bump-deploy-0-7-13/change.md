---
change_id: bump-deploy-0-7-13
title: "The deploy's helper image builds again (@softure-ai/deploy 0.7.13)"
status: archived
roadmap_item: null
branch: claude/project-thread-si04bd
created: 2026-12-05
updated: 2026-12-05
archived_at: 2026-12-05
---

## Intent
A release of COCKPIT deploys again on a host without Node: the server script's helper image (pg_dump, psql and the
deploy CLI) builds for Postgres 16 whatever Alpine release the base images float to.

## Context
The deploy of v2026.12.05 failed on the server: the helper image `softure-deploy-tools:0.7.12-pg16` had been removed
by a neighbour's cleanup, and 0.7.12 rebuilds it from `node:22-alpine` with `apk add postgresql16-client`, which
Alpine 3.25 no longer packages (SOFTURE/AI#1673). `@softure-ai/deploy` 0.7.13 fixes it: the image starts from
`postgres:16-alpine` and copies Node from `node:22-alpine`, and a missing image is built in a step of its own
(`tools-image`) before anything is restarted. Its changelog asks an adopting app to regenerate
`docker/server/deploy.sh` and deploy.

## Constraints
- The owner gave the word to bump, release and deploy this batch (the release word of 2026-12-05 stands).
- No change to SOFTURE code; no loosened test, guard or hook.

## Notes
- Research skipped: the 0.7.13 changelog, the template diff between the two tags and a real build of the image are the
  whole investigation.
- Frame skipped: the outcome is fixed by the failed deploy and the upstream fix.

## Decisions (auto)
- `docker/server/deploy.sh` takes exactly the template diff between `init` of 0.7.12 and 0.7.13 (same flags), applied
  as a patch, so the app's own edits (edge network, no own Traefik) stay.
- The other generated files (compose, hooks, Dockerfile) differ between the two versions only in their header line,
  so they are not touched.

## Done
`@softure-ai/deploy` 0.7.13: the server script builds its helper image from `postgres:16-alpine` with Node copied in,
in its own `tools-image` step; the four SOFTURE/AI workflow pins move to the `deploy@0.7.13` commit. The helper image
was built for real from the new script's Dockerfile lines and runs pg_dump/psql/pg_restore 16 and the CLI as a
non-root user. No owner step.
