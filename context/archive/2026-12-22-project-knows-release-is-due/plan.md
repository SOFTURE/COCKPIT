# Plan: project-knows-release-is-due

## Goal
Every overview row carries `releaseDue` and `releaseDueReasons`, computed by one pure function over RF-1's facts, with a
threshold set by one environment variable.

## Out of scope
Any screen, MCP answer, CLI output or message (RF-3); the row's "changes wait for a release" line; dependencies.

## Approach
A pure function in the style of `getProjectStatus`: facts, now and a threshold with a default. `buildRow` calls it with
the stored freshness. Rejected: computing it in the scan and storing it (it would go stale between scans and need a
rescan after a threshold change); computing it in each surface (the screens and MCP could disagree).

## Contract
```
RELEASE_DUE_REASONS = ["security_fixes", "softure_packages"]
getReleaseDue(freshness: ReleaseFreshness | null, now: Date, thresholdDays = 7)
  -> { releaseDue: boolean, releaseDueReasons: ReleaseDueReason[] }
getReleaseDueDays(value: string | undefined): number      // RELEASE_DUE_DAYS, 1 to 365, default 7
```

## Phase 1: The rule and its threshold on every row
Discipline: TDD.
- `src/overview/release-due.ts` (new): the rule.
- `src/overview/release-due-days.ts` (new): the setting's reader, as `src/scan/scan-interval.ts` reads its own.
- `src/overview/build-overview.ts`: `releaseDue` and `releaseDueReasons` on `OverviewRow`; optional `releaseDueDays` input.
- `softure.config.ts`: `RELEASE_DUE_DAYS` read once, so a wrong value stops the app at start; `load-overview.ts` passes it.
- `docker/prod/docker-compose.yml` (app service only: the worker builds no overview), `.env.example`, `README.md`,
  `CHANGELOG.md`.
- Tests: `tests/overview/release-due.test.ts`, `tests/overview/release-due-days.test.ts`, a row and regression block in
  `tests/overview/build-overview.test.ts`, the compose entry in `tests/deploy/production-stack.test.ts`.

Done when:
- Automated: the item's matrix (boundary, changes, exclusions, reasons, threshold) is green.
- Automated: a due release changes neither the project's status nor its unanswered count.
- Automated: typecheck, lint, the whole unit suite, the build and the e2e are green.

## Decisions (auto)
- Pull requests unknown, packages known to be bumped → not due: the item says an unknown comparison is never due, and the
  row could not say how many changes wait.
- Packages unknown, pull requests above 0 → due: the changes are certain; `softure_packages` is left out.
- A package added or removed since the release counts as an unreleased change, as RF-1 lists it.
- A publication time in the future or one that is no time → not due.
- Threshold bounds → 1 to 365 whole days; anything else stops the app at start, as the scan interval does.

## Progress

### Phase 1: The rule and its threshold on every row

#### Automated
- [x] 1.1 The item's matrix is green (boundary, changes, exclusions, reasons, threshold) (`release-due`, `release-due-days` tests; two deliberate breaks of the rule turned them red) — a6aa2b9
- [x] 1.2 A due release changes neither the project's status nor its unanswered count (`build-overview` test "changes nothing else on the row") — a6aa2b9
- [x] 1.3 Gates green (typecheck, lint, the whole unit suite, the build, the e2e) (2112 unit tests; CI run 51116909528: gates, e2e, deploy-dry-run, cli-package, context-doctor) — a6aa2b9
