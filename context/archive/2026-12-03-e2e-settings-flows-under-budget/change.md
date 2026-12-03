---
change_id: e2e-settings-flows-under-budget
title: "Split the long Settings e2e flows into serial tests under the 30 s budget"
status: archived
roadmap_item: null
branch: claude/project-thread-kwm8en
created: 2026-12-03
updated: 2026-12-03
archived_at: 2026-12-03
---

## Intent
The `ci` job `e2e` stays green in its 4-worker run ("e2e under load"): the first 1280 px test of
`e2e/project-groups.spec.ts` (#260) and the other flows that sit near the 30 s test budget under that load become
serial steps that each fit well inside it.

## Context
PR #259 (context only, head e36770f), run 47001516611: `e2e/project-groups.spec.ts:67` passed in 10.1 s in the
one-worker step and ran past the 30 s budget (34.1 s) under four workers, waiting for hydration at its last
`addGroup` right after a reload. The same run lists the other tests without an extended timeout that came close:
`project-settings.spec.ts:75` 29.3 s, `routines.spec.ts:61` 27.7 s, `grouped-broadcast-picker.spec.ts:88` 24.6 s.

## Constraints
- No retries, no longer test timeouts, no assertion dropped: every check of the old flows stays, in a smaller test.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: test length against a fixed, documented budget; research.md holds the measurements that rule out a
  slow app step.

## Done
- Split in e3f859f and 013eb93; gates green; full e2e with 4 workers green three times (203/203 last), every new
  test under 10 s locally.
