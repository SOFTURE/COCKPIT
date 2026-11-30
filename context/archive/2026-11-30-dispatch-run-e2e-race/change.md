---
change_id: dispatch-run-e2e-race
title: "The workflow broadcast e2e holds when another worker scans"
status: archived
archived_at: 2026-11-30
roadmap_item: null
branch: claude/project-thread-2ihc0m
created: 2026-11-30
updated: 2026-11-30
---

## Intent
The e2e test "a workflow broadcast dispatches the workflow once per project…" failed on master after the merge of
WD-3 (#198, merge 456bc04; run https://github.com/SOFTURE/COCKPIT/actions/runs/46463958367, job e2e): it expects
each dispatched project's run to show "Queued", but the fake forge created the run as `in_progress`, so a scan another
Playwright worker ran in the meantime read it and the badge showed "Running". The test must hold whatever scans run
in parallel.

## Context
A red master caused by this thread's own merge (AGENTS.md, Thread duties). The product behaves as specified: a run
the forge reports `in_progress` reads as running. The fault is the fixture: its run state changed by itself, so the
test's outcome depended on whether a scan from another worker landed between the send and the assertion.

## Constraints
- No test is skipped, loosened or retried; the assertion "Queued until a scan reads the run" stays.
- Only `e2e/fake-forge.ts` and `e2e/broadcast-workflow.spec.ts` change.

## Notes
- research skipped: the cause is read from the CI log (the badge locator for `queued` resolved to 0 elements while the
  summary already read "0 passed · 2 running · 1 failed") and from `e2e/fake-forge.ts`, which created dispatched runs
  as `in_progress`.
