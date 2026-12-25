---
change_id: bump-softure-packages-2026-12-25
title: "The app runs on the newest SOFTURE packages, and Back closes an open dialog before it leaves the page"
status: archived
roadmap_item: null
branch: claude/bump-softure-2026-12-25
created: 2026-12-25
updated: 2026-12-25
archived_at: 2026-12-25
---

## Intent
Every `@softure-ai/*` package is on its newest version.

## Context
Two packages move:

- theme-notion 0.64.2 → 0.65.0: the browser's Back (a phone's back gesture) closes the open dialog first and leaves
  the page where it is; a dialog closed another way leaves no extra back step.
- config 0.3.0 → 0.3.1: the language check skips the owner fields of `owner_queue_pending[]` in `context/state.json`.

`npx softure-skills doctor --audit`: no high or critical advisory.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.

## Notes
- Research skipped: the changelogs, a diff of the packages and a search of the app's dialogs and navigations are the
  whole investigation.
- Frame skipped: the outcome is fixed by the package-update routine.

## Decisions (auto)
- No app code changes: theme-notion asks for `afterWindowClose` only where a handler closes a window and navigates in
  the same step, and for `closeOnBack={false}` only where an app keeps its own history entry; no dialog here does either.
- An e2e test still covers the new behaviour, because the app's dialogs save through server actions that re-render the
  page while the dialog is open.

## Done
Packages at the versions above. Back closes an open dialog first. No owner step.
