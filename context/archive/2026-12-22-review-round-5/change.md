---
change_id: review-round-5
title: "Security and quality review, round 5: behaviour on real data"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-peng4b
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
Every important finding of the fifth full review ordered by cockpit issue #366 is fixed, each with a test that fails
without its fix.

## Context
Agents who wrote none of the fixes reviewed the project at `9196cef9` and compared what COCKPIT assumes with what the
real producers write: the skills' `context_state.py`, the forge, the hosting platforms.

## Constraints
- No release, no deploy, no behaviour change beyond what a fix needs.

## Notes
- Frame skipped: the reviewers reproduced the findings, several with the real scripts.
- The plan was written down next to the fixes, not before them.

## Decisions (auto)
- A release word stays answerable after a Later or a No: the project cannot tick an entry derived from its rows.
- An entry that cites its answer's issue stays settled only in the section it was answered in. This narrows the decision of
  `2026-11-24-answered-entry-leaves-inbox`, which was made for projects that re-word in place; WORKFLOW §8.6 now has them
  write a new entry elsewhere for what is left.
- The release drift flag shows only when the state was last written before the release. It can miss a case; it no longer
  names a row that merged later.

## Done
The seven important findings of round 5 and the cheap minor ones have their fixes and tests (pull request #369, issue
#366). No owner step.
