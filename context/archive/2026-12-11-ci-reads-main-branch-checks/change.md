---
change_id: ci-reads-main-branch-checks
title: "CI reads the main branch's own checks and ignores runs that never started"
status: archived
roadmap_item: null
branch: claude/project-thread-mkthif
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
A project whose main branch runs its checks under other workflow names than `ci.yml` (`tests.yml`,
`context-doctor.yml`, …) gets its CI from the main branch's own push runs, not from the last merged pull request.
A run that failed with zero jobs (a workflow that never started, e.g. on a bot's pull request) never counts as a
red CI, so it never marks the project `ci_failed` nor opens a repair command.

## Context
Issue #326: an adopting app was marked broken with `ci_failed` and got a repair command saying "the CI of the last
merged pull request failed (the main branch has no CI run of its own)". Verified on the forge (read-only): the
"failed" run is `context-doctor` on the `pull_request` event of a bot-opened report PR, `conclusion: failure`,
`/jobs` → `total_count: 0`; the main branch has `context-doctor` push runs on the merge commit, all `success`.
Cause: `isCiRun` (`src/forge/runs.ts`) accepts only `ci.yml`/`ci.yaml`, so `readCi` (`src/scan/forge-facts.ts`)
falls back to the pull request (CT-7), and `summarizePullRequestCi` counts any `failure`, zero jobs included.

## Constraints
- Owns: `src/forge/runs.ts`, `src/scan/forge-facts.ts`, `src/project-page/history/build-history.ts`,
  `src/project-page/history/read-history.ts`, tests under `tests/forge/`, `tests/scan/`, `tests/project-page/`,
  `tests/support/fake-forge-routes.ts`.
- Read-only toward watched repositories; at most one extra read (a run's jobs) per failed candidate run.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the issue names the symptom, cause and expected behaviour; the forge confirmed each.

## Decisions (auto)
- Main-branch CI: `ci.yml` runs keep priority (unchanged for SOFTURE projects). Without them, the completed `push`
  runs of every workflow but quality review and deploy count; the CI result is the newest commit's set, newest per
  workflow, failed if any failed (the same rule as a pull request's head). Scheduled and dispatched runs
  (usage reports, releases, integration dispatches) do not count as the branch's CI.
- A failed run (`failure`, `startup_failure`) whose latest attempt has zero jobs did not start: it is left out of the
  CI result (main branch and pull request alike). When nothing is left, there is no CI result (not red).
- The repair message "the main branch has no CI run of its own" stays: after this change the fallback runs only
  when the main branch has no push CI run at all, so the claim is true.
- Bot-opened pull requests: no special case; their runs that never start are covered by the zero-jobs rule, and a
  bot PR whose checks really ran and failed is still a red CI.

## Done
COCKPIT reads a project's CI from the main branch's own push checks of any workflow when it has no `ci.yml`, and a
failed run with zero jobs (a workflow that never started) no longer counts as red, so it never marks a project
`ci_failed` nor opens a repair command (issue #326). No owner step.
