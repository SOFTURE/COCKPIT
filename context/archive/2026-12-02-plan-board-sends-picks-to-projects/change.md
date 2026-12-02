---
change_id: plan-board-sends-picks-to-projects
title: "One button sends the picks to their projects"
status: archived
roadmap_item: PL-3
branch: claude/project-thread-9g9swk
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02
---

## Intent
Next has a "Send to work" button; it opens a confirm dialog (the shared `ConfirmIssueForm` / `DetailsDialog` pattern) listing the picked items by project and saying that each becomes one cockpit issue in its project and wakes the project's routines. On confirm, each item goes through `promoteAndWake` with its item ID, one after another; the dialog shows each item's result (sent with the issue link, already sent, or failed with the reason and a Retry for that item). A sent item leaves Next and shows in Sent; a failed one stays in Next. Only items of queued roadmaps can be sent (the active roadmap's items are already in Sent); the button is off when Next is empty.

## Context
> ### PL-3: One button sends the picks to their projects
> - **Change ID:** `plan-board-sends-picks-to-projects`
> - **Status:** ready
> - **Outcome:** Next has a "Send to work" button; it opens a confirm dialog (the shared `ConfirmIssueForm` /
>   `DetailsDialog` pattern) listing the picked items by project and saying that each becomes one cockpit issue in its
>   project and wakes the project's routines. On confirm, each item goes through `promoteAndWake` with its item ID, one
>   after another; the dialog shows each item's result (sent with the issue link, already sent, or failed with the
>   reason and a Retry for that item). A sent item leaves Next and shows in Sent; a failed one stays in Next. Only items
>   of queued roadmaps can be sent (the active roadmap's items are already in Sent); the button is off when Next is
>   empty.
> - **Prerequisites:** PL-2
> - **Touches (estimate):** `src/plan/send-picks.ts` (server action), `src/plan/send-picks-dialog.tsx`,
>   `src/plan/plan-board.tsx`, `messages/en.ts`, `messages/pl.ts`, `tests/plan/*.test.ts`, `e2e/plan-send.spec.ts`,
>   `e2e/fake-forge.ts`.
> - **Size:** M
> - **Tests:** unit: sending three picks in two projects makes three promote calls with the right item IDs and clears
>   exactly the sent picks; an already-open promotion is reported as already sent and creates nothing; a forge failure
>   keeps that pick and the others still go; a missing `cockpit` label reports that project's failure. e2e against the
>   fake forge: send two picks, see two issues created with the promotion marker and the routines fired (the fake
>   records them), the cards in Sent with their issue links; press send again on a re-picked item and see no second
>   issue; a failing project shows Retry.
> - **Input:** context/archive/2026-12-02-plan-board-sends-picks-to-projects/change.md

Findings gathered while shaping the roadmap plan-board:
- Owner input: F-2 ("a button like 'send to work' makes COCKPIT create and ping those items in their projects").
- Existing path: `src/roadmap/promote-and-wake.ts` (`promoteAndWake`, item promote with `itemId`), idempotent marker in
  `src/roadmap/promotion-marker.ts`, label check in `src/roadmap/promote-roadmap.ts` (FR-5: never an unlabelled
  issue), routine fires `src/routines/wake-issue.ts`; confirm form `src/shell/confirm-issue-form.tsx`.
- AGENTS.md: creating cockpit issues and firing the project's routines is one of COCKPIT's two allowed writes.

## Constraints
- Owns (estimate): `src/plan/send-picks.ts` (server action), `src/plan/send-picks-dialog.tsx`, `src/plan/plan-board.tsx`, `messages/en.ts`, `messages/pl.ts`, `tests/plan/*.test.ts`, `e2e/plan-send.spec.ts`, `e2e/fake-forge.ts`.
- The board spec and the test rule in `context/foundation/roadmap.md` `## Order` bind this change.
- COCKPIT writes nothing to a watched repository except cockpit issues (and the owner-picked workflow dispatch).
- Every CI job green before the merge; no release, tag, publish or deploy (the coordinator runs one batch release).

## Notes
- `frame` skipped: the owner's request (F-2) and the board spec settle what is built; research found the existing
  promote path covers the write.
- Theme gap filed: SOFTURE/AI#1628 (AlertDialogContent has no scrolling body).
- Archived 2026-12-02: "Send to work" at the top of Next sends the shown picks one after another through
  `promoteAndWake`; each result shows in the dialog (issue link, already sent, or the reason with Retry); a sent item's
  issue is recorded in the stored read so it shows in Sent at once.

## Done
- PL-3 done_code (waiting: release): "Send to work" on the Board; evidence
  `cockpit/evidence/plan-board-sends-picks-to-projects/`.
