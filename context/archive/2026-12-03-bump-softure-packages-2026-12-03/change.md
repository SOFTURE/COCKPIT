---
change_id: bump-softure-packages-2026-12-03
title: "The app runs on the newest @softure-ai packages (2026-12-03)"
status: archived
roadmap_item: null
branch: claude/project-thread-07heqh
created: 2026-12-03
updated: 2026-12-03
archived_at: 2026-12-03
---

## Intent
Every `@softure-ai/*` package is on its newest published version and no dependency carries a high or critical
advisory, as the package-update routine (`routines/package-updates.md`) describes.

## Context
Five packages move: `@softure-ai/charts` 0.5.1 → 0.6.0, `@softure-ai/observability` 0.8.9 → 0.8.10,
`@softure-ai/theme-notion` 0.45.0 → 0.50.0, `@softure-ai/config` 0.1.8 → 0.1.9 and `@softure-ai/deploy`
0.7.11 → 0.7.12. The rest are current (auth 0.2.25, core 0.2.11, db 0.1.17, jobs 0.1.15, mcp-access 0.7.11,
ops 0.2.6, security 0.2.13, theme-kit 0.1.10, ui 0.3.11, skills 0.43.0, testing 0.6.2). No held packages, no owner
steps (`routines.packageUpdates` absent), no open package-update pull request.

The dependency audit (`doctor --audit`) finds no high or critical advisory.

What the release notes ask of this app:
- charts 0.6.0: hour ticks for short time spans in `dateTicks` and `LineChart`; additive.
- observability 0.8.10: a rule in the rules file may name its own contact point; additive, the existing
  `ops/grafana/rules.json` stays valid.
- theme-notion 0.46.0 to 0.50.0: `Board`, a wrapping `Badge`, touch sizes for `FilterChip`, `RowActionsMenu` and
  `SortableHandle`, a `PageHeader` status slot, a scrolling `AlertDialogBody`, foldable Board columns; all additive.
- config 0.1.9: owner-language alert texts in the Grafana rules file pass the language gate; nothing to do.
- deploy 0.7.12: the integration run's push gets a longer limit for the pre-push hook; no generated file changes.
  Every SOFTURE/AI `uses:` pin moves to the commit of the `deploy@0.7.12` tag
  (`9990cb13702037cc759d684313b69b5a228e19b0`), and the server script's CLI and tools image follow the version
  (guard `tests/deploy/production-stack.test.ts`).

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.
- No change to SOFTURE code; no loosened test, guard or hook.

## Notes
- Research skipped: the changelogs, the deploy fix's file list (no template change), the audit and the gates after
  the install are the whole investigation.
- Frame skipped: the outcome is fixed by the routine.
- Branch: the session may push only to `claude/project-thread-07heqh`, so the routine's `claude/bump-softure-<date>`
  name is not used.

## Decisions (auto)
- The new theme parts (Board, PageHeader status slot, scrolling AlertDialogBody) are not adopted here: an app-wide UI
  rollout goes as separate roadmap items, by the owner's standing order.
- `@softure-ai/charts` keeps its exact pin (now `0.6.0`), as before.

## Done
Five packages bumped; the project change is the deploy pins the guard test requires, seen red first. Gates green.
No owner step.
