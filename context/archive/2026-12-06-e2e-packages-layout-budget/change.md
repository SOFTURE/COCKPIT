---
change_id: e2e-packages-layout-budget
title: "e2e: packages.spec never runs out of its budget in the row layout check (#214)"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-odp8xu
created: 2026-12-06
updated: 2026-12-06
archived_at: 2026-12-06
---

## Intent
`e2e/packages.spec.ts` › "the Packages page shows each project's last update, held packages and versions behind npm"
passes on every run, whatever else the suite does meanwhile (SOFTURE/COCKPIT#214).

## Context
- The owner's order: cockpit issue SOFTURE/COCKPIT#288 (fix the cause of #187 and #214, each its own change, close
  each issue with the pull request that fixes it, no timeout raised, no test disabled, no release, no deploy).
- #214 (2026-12-01): the test ran out of its 70 s budget (30 s plus the 40 s `scanUntilSettled` adds) inside
  `expectStateInRightColumn`, after a long scan wait, in a full local run with four workers.

## Constraints
- No retry, no raised timeout, no skipped test.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the outcome (the test passes every run) is the owner's order.

## Summary
The cause of #214 is gone: on 2026-12-01 every spec shared one app server, so other specs' scans queued in front of
this test's scan and their end-of-scan refreshes re-rendered its page; the scan wait and the reads after it then used up
the 70 s. Since `bf99120` (2026-12-03) each worker runs its own server and database with no scheduled scan, so only the
spec's own scan runs. Measured under load the test now takes 11.7 s locally and 18.8 s in CI of its 70 s; five full
runs under `--workers=4` passed. No code change.

## Done
#214 closed by its evidence; no owner step, no release.
