# Plan review: doctor-run-as-row

Reviewed 2026-12-02 against change.md, research.md and master 56ba24a. Mode: autonomous (decided, not asked).

## Findings
- F-1 (warning): removing `projectHistory.openRun` must not touch the other `openRun` keys (deploys, broadcast, error
  tab), which other screens use. Fixed in the plan: only the `projectHistory` keys change.
- F-2 (warning): open PR #252 edits `e2e/project-history.spec.ts`; keep the e2e edit to the doctor block so a merge of
  master stays trivial. Accepted.
- F-3 (suggestion): the dictionaries test pins keys that must stay equal in both languages; the new keys differ, no
  entry needed. Accepted.
- F-4 (suggestion): rolling "a run is a row that opens it" out to the error tab, broadcast send row and deploy details
  is outside this change (owner rule: app-wide rollout as separate items). Reported to the coordinator.

## Decisions (auto)
- F-1, F-2 fixed or accepted in plan.md; F-3, F-4 accepted.
