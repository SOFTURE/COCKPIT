---
change_id: review-round-3
title: "Security and quality review, round 3"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-peng4b
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
Every important finding of the third full review ordered by cockpit issue #366 is fixed, each with a test that fails
without its fix.

## Context
Agents who wrote none of the fixes reviewed the project at `05e2384d`: access (no important finding), writes and
background work (one), reads and hostile text (two). The fourth, on quality and infrastructure, was stopped by a usage
limit before it reported; round 4 covers that area.

## Constraints
- No release, no deploy, no behaviour change beyond what a fix needs.

## Notes
- Frame skipped: the reviewers reproduced the findings.
- The plan was written down next to the fixes, not before them.

## Decisions (auto)
- Only the entries whose contract keeps them after a "later" (the package-update routine's owner work) are offered
  again, and only once that answer's issue is closed. PRD FR-4 stays as it is for every other entry.
- The new answer replaces the "later" in COCKPIT's record; the earlier issue stays in the project.
- `MCP_ALLOW_WRITES` turns writes off for any value it does not know as "on".

## Done
The three important findings of round 3 and the cheap minor ones have their fixes and tests (pull request #368, issue
#366). No owner step.
