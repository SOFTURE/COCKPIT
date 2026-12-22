---
change_id: review-round-9
title: "Security and quality review, round 9: wrapped run-wide orders"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-peng4b
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
The one important finding of the ninth full review ordered by cockpit issue #366 is fixed, with a test that fails without
its fix.

## Context
Four agents who wrote none of the fixes reviewed the project with rounds 5 to 8 applied. Two of them found the same
defect; the areas of writes and jobs, and of quality, tests and infrastructure, came back without an important finding.

## Constraints
- No release, no deploy, no behaviour change beyond what a fix needs.

## Notes
- Frame skipped: the reviewers reproduced the finding on this repository's own archived roadmaps.
- The plan was written down next to the fixes, not before them.

## Decisions (auto)
- The skills' `context_state.py` cuts a wrapped `Start:` order the same way. That is the package's to fix, not this
  repository's.

## Done
The important finding of round 9 has its fix and test, the cheap minor ones too (pull request #369, issue #366). No owner step.
