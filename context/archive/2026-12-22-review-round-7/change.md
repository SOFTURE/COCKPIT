---
change_id: review-round-7
title: "Security and quality review, round 7: failed reads and what MCP leaves out"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-peng4b
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
Every important finding of the seventh full review ordered by cockpit issue #366 is fixed, each with a test that fails
without its fix.

## Context
Four agents who wrote none of the fixes reviewed the project with rounds 5 and 6 applied. Two areas (writes and jobs;
quality, tests and infrastructure) came back without an important finding.

## Constraints
- No release, no deploy, no behaviour change beyond what a fix needs.

## Notes
- Frame skipped: the reviewers reproduced both findings.
- The plan was written down next to the fixes, not before them.

## Decisions (auto)
- When more runs are at the head than the scan searches for the doctor, the result is "not known" and the last good one
  stays. Raising the limit would spend the request budget instead.
- `get_inbox` and `get_project` gain the owner fields. This adds to the answer and changes nothing in it.

## Done
The two important findings of round 7 and the cheap minor ones have their fixes and tests (pull request #369, issue
#366). No owner step.
