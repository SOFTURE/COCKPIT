---
change_id: ci-savings-measured-after
title: "The savings are measured and the limit follows"
status: archived
roadmap_item: CU-4
branch: null
created: 2027-01-02
updated: 2027-01-02
archived_at: 2027-01-02
---

## Intent
A full week after the changes is measured with the `ci-usage` workflow and set beside the week before; the usage limit is
lowered to the new level and the roadmap is archived.

## Context
Point 4 of the owner's order, SOFTURE/COCKPIT#429. From `context/foundation/roadmap.md`:

> ### CU-4: The savings are measured and the limit follows
> - **Change ID:** `ci-savings-measured-after`
> - **Status:** ready
> - **Outcome:** a full week after the changes is measured with the `ci-usage` workflow and set beside the week before; the usage limit is lowered to the new level and the roadmap is archived
> - **Prerequisites:** — (CU-3 was dropped, #438)
> - **Touches (estimate):** the usage limit, `context/`
> - **Size:** S
> - **Input:** context/changes/ci-savings-measured-after/change.md
> - **Unknowns:** —
> - **Risk:** a limit set from a week that still holds runs from before the changes, which would be too high, or one so low that a roadmap's own week trips it. The first full week after CU-1 and CU-2 ends on 2027-01-09
> - **Baseline:** 621 job minutes a week (2026-12-26 to 2027-01-02). The same week under CU-1 and CU-2: 340. The settings of CU-3 stay, so 340 is the level to expect
> - **PRD refs:** F-1

The week of 2026-12-26 to 2027-01-02 counted again under the new rules, job by job (each line rounded on its own):

| | Minutes |
| --- | ---: |
| As measured | 621 |
| CU-1: the four jobs on master after a merge | −223 |
| CU-2: e2e and deploy dry run of 5 skills bumps | −57 |
| **After CU-1 and CU-2** | **340** |

Measured live on 2027-01-02: the run on master after a merge took 17 minutes before (8cfe287, a `roadmap-sync` commit that
still runs in full) and 0.1 after (a5f5e97, the merge of CU-1).

The `ci-usage` workflow on 2027-01-02 at 08:19Z read 803 minutes for the last 7 days: the work on this roadmap added to a
week that was almost all before the changes. It is no "after".

SOFTURE/COCKPIT#434 moved the measurement to `@softure-ai/skills` the same day. The limit is now `ciUsage.monthMinutes` in
`context/workflow.json`, 6000 a month, set from the pace before the changes (about 4200 a month).

CU-3 (code quality and Python analysis, 83 minutes) was dropped by the owner in SOFTURE/COCKPIT#438, so this change does
not wait for it and its saving is not expected.

## Constraints
- Measure a week that starts after 2027-01-02, and lower `ciUsage.monthMinutes` from it.
- No release, no deploy (#429).

## Notes
- Closed without being done, by the owner's word in SOFTURE/COCKPIT#436 (2027-01-02): measured at the next check. The
  weekly `ci-usage` report keeps running and shows the effect.
- The limit was lowered from the estimate instead, in `context/archive/2027-01-02-usage-limit-from-estimate/`.
- No research, plan or review: nothing was built here.
- Archived 2027-01-02: dropped, nothing delivered.
