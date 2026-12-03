# Research: plan-send-e2e-already-sent-on-open-board

## How it works today
- `src/plan/build-plan-board.ts` places an item in Sent when the project's stored issues (`projects.reads.issues`,
  written by every scan, and by `addStoredIssue` after a Board send) hold its open promotion.
- `app/(app)/projects/[owner]/[name]/roadmaps/[slug]/actions.ts` promotes through `promoteAndWake`, which creates the
  issue and fires the routines but stores nothing; only the next scan brings the issue into the stored read.
- `src/plan/load-plan-board.ts` drops picks whose item is no longer pickable (stale) on every Board read.
- `app/(app)/plan/actions.ts` `sendPlanPicksAction(input)` sends the picks the dialog lists; each goes through
  `promoteAndWake`, which reads the forge's cockpit issues and answers `alreadyPromoted` for an open one.
- `e2e/hold-scan-refresh.ts` aborts `/api/scan-progress` for the whole context, so no page reloads at a scan's end.

## The failure
The spec reloaded `/plan` after the promotion. In the under-load run a full scan ended at 01:30:32.7, between the
promotion and the reload, so the stored issues held #2 and HL-2 was in Sent (correct), while the spec expected Next.

## Other plan specs
`plan.spec.ts` and `plan-picks.spec.ts` create no issues; their forge fixtures do not change, so scans keep their
columns. In plan-send, the first test's sent issues are stored by the send itself and are on the forge, and the phone
test reads MS-1 in Next, which a scan keeps (ship-bare has no cockpit label, so it never gets an issue).
