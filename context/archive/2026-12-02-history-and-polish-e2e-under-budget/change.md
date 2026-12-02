---
change_id: history-and-polish-e2e-under-budget
title: "Split the long history and Polish e2e flows into serial tests under the 30 s budget"
status: archived
roadmap_item: null
branch: claude/project-thread-mv4rmu
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02
---

## Intent
The `ci` job `e2e` is green on master again and stays green in its 4-worker run ("e2e under load"): the two flows
that sat at the 30-second test budget become serial steps that each fit well inside it.

## Context
Master CI on 44c7750 (run 46914172635) passed the first e2e run (160/160) and failed the step "e2e under load" with
two test timeouts:
- `e2e/project-history.spec.ts:25` (34.8 s): one test watched two repositories, scanned, then opened every history
  tab (CI, quality review, merges, releases, doctor, an unknown tab).
- `e2e/polish.spec.ts:106` (33.0 s): one test watched three repositories, scanned, read 17 screens for English copy
  and opened the inbox dialog.

On the green master run before (a8cfbda) the same tests took 27.7 s and 29.5 s under load: both were already at the
budget, and any extra load tips them over. The app is not slow on one step; the tests are long. The project's rule
for this (`project-groups.spec`, CT-35): a long flow becomes serial tests, each signing in for itself.

## Constraints
- No retries, no longer test timeouts, no assertion dropped: every check of the old flows stays, in a smaller test.
- No release, tag, publish or deploy.

## Notes
- Research skipped: the failing run's timings, the previous green run's timings of the same tests and the CT-35
  precedent are the investigation.
- Frame skipped: test length against a fixed, documented budget.

## Done
- Split in d0f74e5; gates green; both specs 28/28 (evidence test skipped); full e2e with 4 workers 185/185.
