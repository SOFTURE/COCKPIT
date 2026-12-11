---
change_id: theme-notion-0-60
title: "@softure-ai/theme-notion 0.60.0"
status: archived
roadmap_item: null
branch: claude/project-thread-u3n5i7
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
COCKPIT runs on `@softure-ai/theme-notion` 0.60.0, the current release, with every screen unchanged. Closes #336.

## Context
`package.json` pins `^0.59.0`, which on a 0.x version does not admit 0.60.0, so the nightly in-range package update
does not pick it up. The 0.60.0 changelog has one entry: `RouteLoading`, `LaunchScreen` and `TopLoadingBar` take a
`nonce` prop and stamp their inline counter script with it (through `lib/StreamedScript`), so an app that enforces a
nonce-based Content-Security-Policy no longer has those counters blocked. Migration: nothing. The package diff
between 0.59.0 and 0.60.0 touches only those four modules (`src/` and `dist/`), the README, the changelog and the
version; the CSS files are byte-identical and dependencies and peer dependencies are unchanged. COCKPIT renders none
of `RouteLoading`, `LaunchScreen`, `TopLoadingBar` or `StreamedScript` (grep over `app`, `modules`, `components`,
`lib`).

## Constraints
- Only the bump; no app code changes unless the gates or the screenshots show a regression.
- No release, tag, publish or deploy.

## Notes
- Research skipped: the package diff between 0.59.0 and 0.60.0 (`npm pack` of both, `diff -rq`) and a grep of the app
  for the four changed modules are the whole investigation; they are recorded above.
- Frame skipped: the outcome is fixed by the issue.

## Decisions (auto)
- Raise the range to `^0.60.0` (not only the lockfile), so the nightly in-range update keeps following 0.60.x.
- Do not adopt the new `nonce` prop: the app renders none of the three loading components, so there is nothing to
  stamp.
- Visual check by the e2e evidence capture (`E2E_EVIDENCE_DIR`) on master and on the branch, compared pixel by pixel.

## Done
`@softure-ai/theme-notion` 0.60.0: gates, e2e and CI green, screens unchanged (before/after evidence compared). No
owner step; rides the next release.
