# Research: plan-board-sends-picks-to-projects

## How it works today
- Next holds the owner's picks (`projects.plan_picks`, PL-2), shown by `PlanNextList` (`src/plan/plan-moves.tsx`) in
  the owner's order; the board (`src/plan/load-plan-board.ts`) is built only from the scan's stored reads
  (`projects.reads.state`, `projects.reads.issues`) and the picks. A pick whose item gets an open promotion is placed
  in Sent by `placePlanItem` and dropped as stale on the next board read (`findStalePicks`).
- One promotion: `promoteAndWake` (`src/roadmap/promote-and-wake.ts`) reads the roadmap now (`loadRoadmapView`),
  `promoteRoadmap` finds an open issue with the same marker (returns it, `alreadyPromoted: true`), checks the
  `cockpit` label (`promote.label_missing`), creates the issue, and on a new issue fires the project's routines
  (`wakeAfterIssue`, recorded in `routines.fires`). Its callers: the roadmap page's `promoteRoadmapAction` and the MCP
  `promote_roadmap` tool. Error codes: `PromoteErrorCode`, words in `messages.roadmapView.promote.errors`.
- The confirm pattern: `ConfirmIssueForm` (`src/shell/confirm-issue-form.tsx`) over the theme's `AlertDialog`, for one
  issue. It has no list of many issues with a result per row.
- `SectionCard` has an `action` slot, but a board column at 1280 px is about 190 px wide: a header action next to the
  title and count would not fit; the button goes at the top of the column body, full width.

## The gap
- The stored issues change only on a scan (every 30 min). After a send the board would show the sent item in Backlog
  (its pick cleared, its issue unknown) until the next scan. Fix: record the open promotion issue in the stored read
  (`projects.reads.issues`, append when its number is not there). The next scan replaces the list with the forge's,
  which holds the same issue. Readers of stored issues (inbox answers, broadcast closures, board promotions) only parse
  their own markers, so an extra open promotion issue changes nothing else.
- A revalidated page re-renders Next; the keyed `PlanNextList` remounts when the picks change, so the send dialog must
  sit outside it and keep its own snapshot of the picks it sends.

## Risks
- A scan that read the issues just before the create and writes just after overwrites the appended issue: the item
  shows in Backlog until the next scan; pressing send again finds the open issue (idempotent marker). Accepted.
- Many picks: one promotion after another (each reads the roadmap file and the issue list); 500 picks max by the
  action's schema, realistically a handful.

## SOFTURE modules
- theme-notion: `AlertDialog`, `Button`, `FieldError`, `Badge`; no list-of-results dialog part, built from these.
- No new package need.
