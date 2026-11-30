---
change_id: broken-project-error-tab
title: "The Error tab names why the project is broken"
status: archived
roadmap_item: RP-1
branch: claude/project-thread-bqlsjg
created: 2026-11-30
updated: 2026-11-30
archived_at: 2026-11-30
---

## Intent
The owner opens a broken project and lands on the "Error" tab, first in the tab bar, which lists every broken reason with its evidence: `ci_failed` (the failed run's link and time, its pull request when known), `doctor_failing` (the `context-doctor` job link), `state_unreadable` (the read status's sentence from `scan.reasons`, the failed read's time and the last good read's time, i.e. today's `ReadFailureNotice`, moved here), `unhealthy` (the active alert names from the health read, with their source link). A project that is not broken shows no Error tab and opens on Waiting as today. The page computes the status with the same `getProjectStatus` and the same facts as the overview (one function, never a copy: extract the facts builder from `build-overview.ts` if needed). Copy in `messages/` (the Polish label is the word for "Error").

## Context
The roadmap item (project-repair), verbatim:

### RP-1: The Error tab names why the project is broken
- **Change ID:** `broken-project-error-tab`
- **Status:** ready
- **Outcome:** the owner opens a broken project and lands on the "Error" tab, first in the tab bar, which lists every
  broken reason with its evidence: `ci_failed` (the failed run's link and time, its pull request when known),
  `doctor_failing` (the `context-doctor` job link), `state_unreadable` (the read status's sentence from
  `scan.reasons`, the failed read's time and the last good read's time, i.e. today's `ReadFailureNotice`, moved here),
  `unhealthy` (the active alert names from the health read, with their source link). A project that is not broken
  shows no Error tab and opens on Waiting as today. The page computes the status with the same `getProjectStatus`
  and the same facts as the overview (one function, never a copy: extract the facts builder from
  `build-overview.ts` if needed). Copy in `messages/` (the Polish label is the word for "Error").
- **Prerequisites:** — (queued after cockpit-mcp-broadcast)
- **Touches (estimate):** `src/project-page/project-tabs.ts`, `src/project-page/error-tab.tsx` (new),
  `src/project-page/build-project-page.ts`, `src/project-page/load-project-page.ts`, `src/overview/build-overview.ts`
  (facts extraction only), `src/project-page/project-page-sections.tsx` (`ReadFailureNotice` moves),
  `app/(app)/projects/[owner]/[name]/page.tsx`, `messages/en.ts`, `messages/pl.ts`, `tests/**`, the project page e2e.
- **Size:** M
- **Unknowns:**
  - Whether the overview's facts builder can be shared as is or needs extracting into `src/status/`; recommended:
    extract `buildStatusFacts` next to `getProjectStatus`. (owner: research; blocks: no)
  - Where the alert names of `unhealthy` live (health read shape). (owner: research; blocks: no)
- **Tests:** `buildProjectTabs`: broken → `error` first and current; requested tab wins; not broken → no `error` tab,
  `waiting` current; counter = number of reasons. View tests per reason with exact text and link targets, and with all
  four reasons at once (order = `BROKEN_REASONS`). A test that the page's status equals the overview's for the same
  fixture (one rule). E2e: a fixture project with a failed CI run opens on the Error tab and shows the run link; a
  healthy one opens on Waiting; at 1280 and 390 px.
- **Risk:** two places computing the status drift apart; the shared-facts test guards it.
- **Baseline:** today the broken reason is visible only on the projects list; after: on the project page, first tab.
- **PRD refs:** FR-8, FR-10, FR-11 (owner's request 2026-11-30)
- **Input:** context/backlog/roadmap-project-repair/broken-project-error-tab/change.md

Findings gathered while recording the roadmap (2026-11-30, master 00a4597):
- The owner's request (2026-11-30, with two screenshots): a project row with the red broken mark on the projects
  list, and that project's page showing a green "Read" badge, the tabs Waiting, Roadmaps, Changes, Routines,
  Production, Settings, and nothing about the problem. Words: "when a project has an error, an Error tab should
  appear as the main one, showing why the project is not read correctly, plus filing an issue straight to that
  project so it fixes it and the project becomes readable; the issue is filed with a button".
- The COCKPIT MCP `get_project` for the owner's example project (2026-11-30 07:44Z): `status: broken`,
  `brokenReasons: ["ci_failed"]`, `read.status: ok`, `ci: { kind: run, result: failed, pullRequest: {...} }`,
  `doctor: ok`. The project is readable; it is broken by its failed CI run, which the page does not show.
- `src/status/project-status.ts`: `BROKEN_REASONS = ["state_unreadable", "ci_failed", "doctor_failing", "unhealthy"]`,
  computed only by the overview (`src/overview/build-overview.ts`, `toRun`, `toDoctor`); the project page computes no
  status. `src/project-page/project-tabs.ts` defaults to `waiting` through `pickTab`.
- `ReadFailureNotice` (`src/project-page/project-page-sections.tsx`) shows only the read category; `parseProjectState`
  (`src/state/state-schema.ts`) returns `state.invalid` without zod's issues.
- Issue kinds and their idempotency: `src/forge/issues.ts`, `src/roadmap/promote-roadmap.ts` (marker check before
  create), `app/(app)/projects/[owner]/[name]/roadmaps/[slug]/actions.ts` (create, then `wakeAfterIssue`).

## Constraints
- Owns (exclusive while it runs): `src/project-page/project-tabs.ts`, `src/project-page/error-tab.tsx` (new), `src/project-page/build-project-page.ts`, `src/project-page/load-project-page.ts`, `src/overview/build-overview.ts` (facts extraction only), `src/project-page/project-page-sections.tsx` (`ReadFailureNotice` moves), `app/(app)/projects/[owner]/[name]/page.tsx`, `messages/en.ts`, `messages/pl.ts`, `tests/**`, the project page e2e.
- Prerequisites: — (queued after cockpit-mcp-broadcast)
- Follow the roadmap's binding layout rule and test rule; evidence at 1280 and 390 px, light and dark, through
  `softure-evidence`, never in git.
- COCKPIT stays read-only toward watched repositories except the one cockpit issue (AGENTS.md).

## Notes
- Taken from the queued roadmap project-repair's backlog (`backlog-input.md`) on the coordinator's brief of
  2026-11-30 (the owner's request); the roadmap stays queued until the coordinator promotes it.
- Frame skipped: the owner's request names the problem and the roadmap already framed it (FR-8's broken reasons, no
  new data).

## Decisions (auto)
- The page takes the overview's own row for the project (`loadOverview(loadInbox())`, cached per request and already
  built by the layout); no facts builder was extracted, so the page and the projects list cannot disagree.
- The `unhealthy` row links the project's Production tab: the health read stores the firing titles only, no source URL.
- The tab's icon is the broken status's own (`CircleX`), so the tab and the projects list read alike.
- A read that succeeded but whose stored state no longer parses shows "The stored state no longer matches the contract".

## Done
- A broken project's page opens on an "Error" tab, first in the tab bar with the reason count, listing each broken
  reason (unreadable state with the read failure moved from above the tabs, failed CI with the run and pull request
  links, failing doctor with its codes and job link, firing alerts with a link to Production); a healthy project has no
  Error tab and opens on Waiting; a requested tab still wins; waiting: release
