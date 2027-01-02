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
- CU-3 changes a security setting and waits for the owner's answer in the inbox; #436 does not give it.

## Notes
- Frame skipped: the outcome is fixed by #436.
- The measurement (CU-4, `ci-savings-measured-after`) exists only in SOFTURE/COCKPIT#435, which is not merged.

## Decisions (auto)
- The limit → 3700 minutes a month, for the changes that are on master. CU-3 brings it to 2800 when it closes.
- Headroom → about 1.4 times the usual pace, as before (6000 against 4200).

## Done
`ciUsage.monthMinutes` is 3700, and the roadmap archives right after CU-3 with no new measurement. No owner step of its own.
