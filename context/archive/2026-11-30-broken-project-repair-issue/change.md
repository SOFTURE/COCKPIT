---
change_id: broken-project-repair-issue
title: "One press files the repair issue in the project"
status: archived
roadmap_item: RP-2
branch: claude/project-thread-lnf7p0
created: 2026-11-30
updated: 2026-11-30
archived_at: 2026-11-30
---


## Intent
On the Error tab the owner presses "Ask the project to fix it" (Polish copy in `messages/pl.ts`), confirms, and COCKPIT creates exactly one `cockpit` issue in that project (the same single write as an answer or a promotion, NFR-7; COCKPIT stays read-only otherwise): the title names the repair (`COCKPIT command: ` prefix as the other kinds), the body lists each broken reason with its evidence links, asks the project to restore a green main branch and a readable `context/state.json`, names the requester, and carries a repair marker (`<!-- cockpit: {"repair": [<reasons>]} -->`). Before creating, it looks for an open issue with a repair marker and returns it (a second press finds the first; a closed one means the project acted). Then the project's routines fire exactly as after a promotion (`wakeAfterIssue`, or CT-45's shared promote-and-wake function), and the fires show on the Routines tab. The tab shows the open repair issue's link and number instead of the button while it is open. Every signed-in member may press it, as with Promote; forge failures map to the promote's error messages.

## Context
The roadmap item (project-repair), verbatim:

### RP-2: One press files the repair issue in the project
- **Change ID:** `broken-project-repair-issue`
- **Status:** ready
- **Outcome:** on the Error tab the owner presses "Ask the project to fix it" (Polish copy in `messages/pl.ts`), confirms, and
  COCKPIT creates exactly one `cockpit` issue in that project (the same single write as an answer or a promotion,
  NFR-7; COCKPIT stays read-only otherwise): the title names the repair (`COCKPIT command: ` prefix as the other
  kinds), the body lists each broken reason with its evidence links, asks the project to restore a green main branch
  and a readable `context/state.json`, names the requester, and carries a repair marker
  (`<!-- cockpit: {"repair": [<reasons>]} -->`). Before creating, it looks for an open issue with a repair marker and
  returns it (a second press finds the first; a closed one means the project acted). Then the project's routines
  fire exactly as after a promotion (`wakeAfterIssue`, or CT-45's shared promote-and-wake function), and the fires show
  on the Routines tab. The tab shows the open repair issue's link and number instead of the button while it is open.
  Every signed-in member may press it, as with Promote; forge failures map to the promote's error messages.
- **Prerequisites:** RP-1
- **Touches (estimate):** `src/forge/issues.ts` (`formatRepairIssue`), `src/project-page/repair-issue.ts` (new:
  find-or-create), `app/(app)/projects/[owner]/[name]/actions.ts` (repair action), `src/project-page/error-tab.tsx`,
  the promote form components (reused), `messages/en.ts`, `messages/pl.ts`, `tests/**`, the project page e2e.
- **Size:** M
- **Unknowns:**
  - Whether the open repair issue is found by the scan's stored cockpit issues (no extra forge call) or by a forge
    search at press time; recommended: stored issues for the tab, a forge check at press time for idempotency, as
    promote does. (owner: research; blocks: no)
- **Tests:** `formatRepairIssue` exact title, body and marker for one and for four reasons; an injected instruction in
  a reason's evidence (a run title) stays plain text; find-or-create returns the open issue on a second call and
  creates a new one after the first is closed; the action creates the issue before the wake and does not wake when
  the issue already existed; e2e with the fake forge: press, confirm, the tab shows the issue link, the Routines tab
  shows the fire; at 1280 and 390 px.
- **Risk:** a double press creating two issues; the marker check and the per-project serialisation guard it.
- **Baseline:** today the owner opens the forge and writes the issue by hand; after: one press, one issue, routines
  fired.
- **PRD refs:** FR-5, FR-8, NFR-7 (owner's request 2026-11-30)
- **Input:** context/backlog/roadmap-project-repair/broken-project-repair-issue/change.md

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

## Notes
- Taken from the queued roadmap project-repair's backlog (`backlog-input.md`) on the coordinator's brief of
  2026-11-30 (the owner's request); the roadmap stays queued until the coordinator promotes it.
- `frame` skipped: the owner's request names the outcome and RP-1 already proved the tab; nothing to reframe.

## Constraints
- Owns (exclusive while it runs): `src/forge/issues.ts` (`formatRepairIssue`), `src/project-page/repair-issue.ts` (new: find-or-create), `app/(app)/projects/[owner]/[name]/actions.ts` (repair action), `src/project-page/error-tab.tsx`, the promote form components (reused), `messages/en.ts`, `messages/pl.ts`, `tests/**`, the project page e2e.
- Prerequisites: RP-1
- Follow the roadmap's binding layout rule and test rule; evidence at 1280 and 390 px, light and dark, through
  `softure-evidence`, never in git.
- COCKPIT stays read-only toward watched repositories except the one cockpit issue (AGENTS.md).

## Decisions (auto)
- Marker `<!-- cockpit-repair: {"reasons": [...]} -->` instead of `cockpit: {"repair": ...}`: the bare `cockpit:` marker
  is an owner-queue answer to COCKPIT's answer reader and to the project's own skill.
- The open repair is read from the forge only while the Error tab is shown (the scan stores no cockpit issues); the
  press checks again before creating.
- The action computes the reasons on the server; a project no longer broken gets "no longer broken" and no issue.
- Promote's control body became the shared `ConfirmIssueForm`; `SectionCard` gained `actionPlacement: "stack"` and keeps
  the title and its line on their own rows when the action sits under them on a phone.

## Done
- The Error tab's "Ask the project to fix it" files one cockpit issue (reasons with evidence, requester, `cockpit-repair`
  marker), fires the project's routines, and then links the open issue instead of the button; a second press finds
  it; waiting: release
