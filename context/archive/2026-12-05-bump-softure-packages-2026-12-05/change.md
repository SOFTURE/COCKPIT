---
change_id: bump-softure-packages-2026-12-05
title: "The app runs on the newest @softure-ai packages (2026-12-05)"
status: archived
roadmap_item: null
branch: claude/project-thread-ze7wnz
created: 2026-12-05
updated: 2026-12-05
archived_at: 2026-12-05
---

## Intent
Every `@softure-ai/*` package is on its newest published version and no dependency carries a high or critical
advisory, as the package-update routine (`routines/package-updates.md`) describes.

## Context
Four packages move: `@softure-ai/theme-notion` 0.51.0 → 0.54.0, `@softure-ai/config` 0.2.0 → 0.3.0,
`@softure-ai/testing` 0.7.0 → 0.8.0 and `@softure-ai/skills` 0.43.0 → 0.44.0. The rest are current (auth 0.2.25,
charts 0.6.0, core 0.2.11, db 0.1.17, jobs 0.1.16, mcp-access 0.7.11, observability 0.8.10, ops 0.2.6, security
0.2.13, theme-kit 0.1.10, ui 0.3.11, deploy 0.7.12). No held packages, no owner steps (`routines.packageUpdates`
absent), no open package-update pull request.

The dependency audit (`doctor --audit`) finds no high or critical advisory (1 low).

What the release notes ask of this app:
- skills 0.44.0: `context/state.json` moves to schema version 4, which adds `owner_queue_pending` (owner entries that
  wait for roadmap items still to be built, each with `after`). COCKPIT reads this file from every watched project
  and refused any version but 2 and 3, so a project on skills 0.44 would read as an invalid state. The reader accepts
  version 4 and parses `owner_queue_pending` (an older file reads as an empty list). The installer refreshed the
  managed block and `.claude/skills/`; `state.json` is regenerated; the CI `context-doctor` pin follows the lockfile.
- testing 0.8.0 + config 0.3.0: the package ships `shown(locator)` and the preset's `softure/shown-locators` rule,
  upstreamed from this app's own `shown` and `cockpit/shown-page-locator`. The app imports the package's `shown`
  and switches to the preset's `fixtures` option (module `./test.ts`); its own rule and plugin go.
- theme-notion 0.54.0: `ExternalTextLink` inherits the line's colour; the app drops its own `text-inherit`.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- No change to SOFTURE code; no loosened test, guard or hook.

## Notes
- Research skipped: the changelogs, the package sources at the new versions, the audit and the gates after the install
  are the whole investigation.
- Frame skipped: the outcome is fixed by the routine.
- Branch: the session may push only to `claude/project-thread-ze7wnz`, so the routine's `claude/bump-softure-<date>`
  name is not used.

## Decisions (auto)
- `owner_queue_pending` is read but not shown yet: showing it ("after the roadmap") is a product change for its own
  roadmap item.
- The theme's new header options (`PageHeader` `actionsPlacement` and `status`, 0.52) and `ExternalLinkProvider`
  (0.54) are not adopted here: replacing the app's own header composition and link context changes the screens, and
  an app-wide UI change goes as separate roadmap items, by the owner's standing order. `TabBar` tab `title` (0.53)
  has no local workaround to drop.
- The preset's fixtures rule restricts only `test` from `@playwright/test` (the app's rule also restricted `expect`);
  both modules' `expect` are the same Playwright expect, so nothing is lost.

## Done
Four packages bumped. COCKPIT reads `context/state.json` schema version 4 (`owner_queue_pending`), the e2e uses the
package's `shown` and the preset's `softure/shown-locators` rule in place of its own copies, and the outbound link drops
the colour class the theme now sets (state reader tests seen red first). Gates, build and e2e green. No owner step.
