# Research: broken-project-repair-issue

Master a9d2a8c, 2026-11-30.

## How it works today
- The Error tab (RP-1): `ErrorTab` (`src/project-page/error-tab.tsx`) renders one `SectionCard` titled with the broken
  status and one `ListEntry` per `ErrorReason` from `buildErrorReasons(row, page.failure)`
  (`src/project-page/error-reasons.ts`). The page (`app/(app)/projects/[owner]/[name]/page.tsx`) takes the overview's
  own row (`loadInbox().then(loadOverview)`, cached per request). `SectionCard` already has an `action` slot with a
  `side` and a `wrap` placement; neither stretches the action to full width on a phone.
- The promote flow: `PromoteForm` (`src/roadmap/promote-form.tsx`) is a theme `AlertDialog` confirm with a
  `useActionState` action returning `PromoteFormState` (`idle | sent | failed`); once sent it shows a link to the
  issue. `promoteRoadmap` (`src/roadmap/promote-roadmap.ts`) serialises per key in-process, finds an open issue with
  its marker (`listCockpitIssues`), checks the `cockpit` label (`hasIssueLabel`), creates, and adopts a created issue
  whose answer was lost. `promoteAndWake` (`src/roadmap/promote-and-wake.ts`) then calls `wakeAfterIssue` only for a
  new issue. Forge failures map to `promote.forge_*` codes, shown from `roadmapView.promote.errors`.
- Markers: an answer is `<!-- cockpit: {"entry", "answer"} -->` (`src/inbox/answer-marker.ts`), read by COCKPIT and
  by the project's own skill as an owner-queue answer; promotions and broadcasts use their own names
  (`cockpit-promote:`, `cockpit-broadcast:`).
- The scan does not store a project's cockpit issues (it lists them only to close answers). The roadmap page reads
  them from the forge when it opens (`loadRoadmapView` → `readPromotions`).
- Evidence the row holds: `ci` (url, time, pull request), `doctor` (job url, failure codes), `health.firing` (alert
  titles from the observability adapter: text from outside COCKPIT), and the page's `failure` (read status, times).
- Tests: `tests/support/memory-forge.ts` (issues, labels, calls), `tests/routines/fake-routines-api.ts`; e2e fake
  forge records created issues (`/__issues/<repo>`) and routine fires (`/__fires/<trigger>`).

## Answers to the unknowns
- Where the tab finds the open repair issue: the scan stores none, so the page lists the project's cockpit issues
  from the forge when the Error tab is shown (one call, as the roadmap page does), and the press checks again before
  creating (idempotency), as promote does.

## Risks
- A marker in the answer form (`cockpit:`) would be read by the project's skill as an answer to an entry that does
  not exist. Use an own marker name.
- Alert titles are outside text: they go into the body as plain text (no markdown, no HTML comment).
- Two presses: in-process serialisation per project plus the marker check.

## SOFTURE modules
Nothing new: `@softure-ai/theme-notion` (AlertDialog, Button, Card), `@softure-ai/core` Result.
