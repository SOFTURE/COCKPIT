---
change_id: bump-softure-packages-2026-12-22
title: "The app runs on the newest @softure-ai packages (2026-12-22)"
status: archived
roadmap_item: null
branch: claude/project-thread-y4k23l
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
Every `@softure-ai/*` package is on its newest published version and no dependency carries a high or critical
advisory, as the package-update routine (`routines/package-updates.md`) describes.

## Context
Three packages move; the rest are current. No held packages, no owner steps (`routines.packageUpdates` absent), no
open package-update pull request.

Release notes (the CHANGELOG each package ships); the published code of all three is unchanged, only dependency
ranges move:
- observability 0.8.16 → 0.8.17: the OpenTelemetry SDK 3.2 line, exporters and http instrumentation 0.303.
- testing 0.8.3 → 0.8.4: the `@playwright/test` peer is ^1.66.1, so `@playwright/test` moves to 1.66.1 and the
  container image of the `e2e` job, whose tag must equal it, to `v1.66.1-noble`.
- theme-notion 0.64.0 → 0.64.1: `lucide-react` 1.94, `radix-ui` 1.9.1, `tw-animate-css` 1.5. The two Radix
  behaviours the notes name (`DropdownMenuSub defaultOpen`, `PopoverAnchor`) are not used in this repository.

The dependency audit (`doctor --audit`) finds no high or critical advisory (`npm audit`: 0 vulnerabilities).

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- No change to SOFTURE code; no loosened test, guard or hook.

## Notes
- Research skipped: the changelogs, a diff of the published packages, a search of the repository and the gates after
  the install are the whole investigation.
- Frame skipped: the outcome is fixed by the routine.
- Branch: the session may push only to `claude/project-thread-y4k23l`, so the routine's `claude/bump-softure-<date>`
  name is not used.
- Archived 2026-12-22: three packages bumped, no project code changed.

## Done
`@softure-ai/observability` 0.8.17, `@softure-ai/testing` 0.8.4 and `@softure-ai/theme-notion` 0.64.1, with
`@playwright/test` 1.66.1 and the matching e2e image. Gates green, doctor exit 0, state unchanged. No owner step.
