---
change_id: bump-skills-0-59-0
title: "The project runs on @softure-ai/skills 0.59.0 and its CI usage report"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-anromk
created: 2027-01-02
updated: 2027-01-02
archived_at: 2027-01-02
---

## Intent
`@softure-ai/skills` is on 0.59.0 everywhere the repository names it, and the weekly CI usage report is the package's, as
cockpit issue #432 orders.

## Context
- 0.59.0 brings `softure-skills ci-usage` (the weekly report) and `ci-estimate` (a roadmap's CI minutes before it starts).
- This repository had its own report since #427, which asked for the package's mechanism as soon as there is one.

## Constraints
- No release, tag, publish or deploy: #432 gives no such word.
- Only the skills package moves; the other packages belong to the package-update routine.

## Notes
- Research skipped: the order, the package's WORKFLOW §2 and §5.4 and one run of the report are the whole investigation.
- Frame skipped: the outcome is fixed by #432.
- These files were written after the edits, from the checks as they ran.

## Decisions (auto)
- The own report (`scripts/ci-usage/` and its test) → removed, as #427 asked. Lost: choosing the number of days on
  *Run workflow*.
- `ciUsage.monthMinutes` → 6000, not the default 2000. The report rounds every job up to a whole minute, so the usual
  week is 951 minutes and its pace 4212 a month: 2000 would keep every run red. The repository is public, so none of it
  is billed.
- `ciUsage.monthCost` → 1 USD: keeps the old finding for a job on a paid runner, where the package knows its rate.
- The workflow is the printed one on `ubuntu-slim`, the smallest runner, as #427 asked.
- `ci-estimate` → run for nothing: no roadmap is queued. `ci-usage` is active already, and its file is written on master only.
- The `ci-usage` roadmap's baselines are unrounded minutes (621 a week). Its closing measurement compares with the
  rounded 951 of this report instead, and lowers `ciUsage.monthMinutes`.
- #433 landed meanwhile and skips the browser tests for a skills bump. `ci-usage.yml` carries the version now too, so that
  rule accepts its pin; otherwise every later bump would run them again.

## Done
`@softure-ai/skills` 0.59.0 with its three pins, the refreshed rules and the package's CI usage report. No owner step.
