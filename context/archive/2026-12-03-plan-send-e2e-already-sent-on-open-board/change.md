---
change_id: plan-send-e2e-already-sent-on-open-board
title: "Plan send e2e sends the already promoted item from the board that was open before the promotion"
status: archived
roadmap_item: null
branch: claude/project-thread-bz79hd
created: 2026-12-03
updated: 2026-12-03
archived_at: 2026-12-03
---

## Intent
`e2e/plan-send.spec.ts` ("an item already promoted while picked is reported as already sent, with no second issue",
PL-3) failed once in the "e2e under load" run of PR #261 and passed in the same job's first run: right after HL-2 was
promoted on its roadmap page, the reloaded Board showed one card in Next instead of two. The test assumed the Board's
stored issues do not know issue #2 yet, but any scan (other specs press Scan now all the time) stores the forge's issue
list with #2, and the Board then rightly places HL-2 in Sent. Make the "Already sent" path deterministic: send from the
Board that was open before the promotion.

## Context
- Failure: https://github.com/SOFTURE/COCKPIT/actions/runs/47010289285/job/143926069521 (`expectCards(page, "Next",
  ["MS-1", "HL-2"])` at plan-send.spec.ts:204, received 1).
- The Board reads only stored reads (`src/plan/build-plan-board.ts`); the roadmap page's promotion
  (`promoteAndWake`) does not record its issue, so only a scan moves HL-2 to Sent. A full scan finished at 01:30:32.7
  (its `chi-app` warning), inside the failed test's window (01:30:23 to 01:30:37).
- The send action takes the picks from the dialog (`sendPlanPicksAction(input)`), so a Board rendered before the
  promotion still sends HL-2, and `promoteRoadmap` finds the open issue on the forge: "Already sent · issue #2".

## Constraints
- Owns: `e2e/plan-send.spec.ts`.
- The asserted behaviour stays exactly as it is (Already sent, no second issue, one fire, the cards after the send); no
  retry, no longer timeout, no sleep.
- No app change: the Board moving a promoted item to Sent after a scan is correct.

## Notes
- frame skipped: the cause is read from the run log, the spec and the Board's read path; the fix is in the spec.
- The other Board specs (`plan.spec.ts`, `plan-picks.spec.ts`) write nothing to the forge, so a scan cannot change
  their columns; plan-send's first and phone tests assert states a scan keeps (the sent issues are on the forge too).

## Decisions (auto)
- The roadmap page opens in a second tab of the same context, and the Board's tab holds the scan refresh
  (`holdScanRefresh`), so nothing reloads it between the pick and the send.

## Done
- The already-sent test holds the scan refresh, promotes HL-2 in a second tab and sends from the Board it kept open; a
  scan forced between the promotion and the send no longer changes the result (the old test failed exactly as in CI).
- Merged with all CI jobs green; the next release carries it (release.owner: true).
