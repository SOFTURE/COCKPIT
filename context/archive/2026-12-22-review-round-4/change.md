---
change_id: review-round-4
title: "Security and quality review, round 4"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-peng4b
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
Every important finding of the fourth full review ordered by cockpit issue #366 is fixed, each with a test that fails
without its fix.

## Context
Agents who wrote none of the fixes reviewed the project at `f295f5d6`, on another model than rounds 1 to 3 (the first
one's usage limit ran out): access (no important finding), writes (none), reads and screens (three), quality and
infrastructure (which round 3 had not finished).

## Constraints
- No release, no deploy, no behaviour change beyond what a fix needs.

## Notes
- Frame skipped: the reviewers reproduced the findings.
- The plan was written down next to the fixes, not before them.

## Decisions (auto)
- Context drift is read from what the skills' state really holds: `done` / `total` and the queue's release word. The state
  dates only the earliest waiting row, so the notice no longer says that every named row merged before the release.
- A finished roadmap is flagged only when nothing of it waits for the owner.

## Done
The four important findings of round 4 and the cheap minor ones have their fixes and tests (pull request #368, issue
#366). No owner step.
