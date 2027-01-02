---
change_id: usage-limit-from-estimate
title: "The CI usage limit follows the estimate, without waiting for a measurement"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-zr5vby
created: 2027-01-02
updated: 2027-01-02
archived_at: 2027-01-02
---

## Intent
The `ci-usage` roadmap ends without a measurement a week after its last change, and the usage limit drops now.

## Context
The owner's word in cockpit issue SOFTURE/COCKPIT#436: close such a measurement without doing it ("measured at the next
check"), lower the limit at once from the estimate, merge every pull request when its CI is green, archive the roadmap
right after its last item.

## Constraints
- No release, no deploy (#436).

## Notes
- Frame skipped: the outcome is fixed by #436.
- While this change was open, #435 put the measurement on the roadmap as CU-4 and the owner declined CU-3 (#438). So
  every item is settled, and this change also closes the roadmap.

## Decisions (auto)
- The limit → 3700 minutes a month, for CU-1 and CU-2. CU-3 saves nothing, because the owner declined it.
- Headroom → about 1.4 times the usual pace, as before (6000 against 4200).

## Done
`ciUsage.monthMinutes` is 3700, CU-4 is closed without a measurement and the `ci-usage` roadmap is archived. No owner step.
