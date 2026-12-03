---
change_id: e2e-browser-from-image
title: "The e2e job gets its browser without apt, so a slow mirror cannot time it out"
status: archived
roadmap_item: null
branch: claude/project-thread-9gvwat
created: 2026-12-03
updated: 2026-12-03
archived_at: 2026-12-03
---

## Intent
The `e2e` job in `ci` no longer depends on the runner's Ubuntu package mirror: it runs in the official Playwright
image that already carries Chromium and its system libraries, so the browser step takes seconds every run and the
suites keep their full time budget.

## Context
On master d57d9ab the `e2e` job was cancelled at its 30-minute limit (run 47029456963, attempt 1).
`npx playwright install --with-deps chromium` took 9 min 24 s instead of the usual 20 to 40 s; the green re-run took
22 of 30 minutes. The log shows where the time went: `apt` fetched 34.6 MB in 9 min 5 s (63.6 kB/s from the Azure
Ubuntu mirror), while the Chromium download from the Playwright CDN took 4 s.

## Constraints
- No release, tag, publish or deploy.
- No retries, no skipped or loosened test.
- The CI workflow is this repository's own file (not from a SOFTURE package), so the fix lands here.
- No new CI job (a new job would have to join the required checks, which only the owner can set).

## Notes
- Frame skipped: the outcome (an e2e job that cannot be timed out by its setup) is the coordinator's brief from the
  owner's "ultra stable" order, and the log names the cause.

## Done
- The `e2e` job runs in `mcr.microsoft.com/playwright:v1.65.1-noble` (18958b4); PR run 47036525177 green in every
  job, container start 28 s, browser step 1 s, no apt. Master CI on the merge commit is read by the thread after the
  merge.
