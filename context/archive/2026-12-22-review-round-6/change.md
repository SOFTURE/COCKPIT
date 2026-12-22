---
change_id: review-round-6
title: "Security and quality review, round 6: refused forms, rare runs and wake-ups"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-peng4b
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
Every important finding of the sixth full review ordered by cockpit issue #366 is fixed, each with a test that fails
without its fix.

## Context
Four agents who wrote none of the fixes reviewed the project at the end of round 5. None found anything critical.

## Constraints
- No release, no deploy, no behaviour change beyond what a fix needs.

## Notes
- Frame skipped: the reviewers reproduced the findings, one of them in a browser.
- The plan was written down next to the fixes, not before them.

## Decisions (auto)
- An entry that cites its answer's issue keeps that answer only until the issue is closed, in its own section too. This
  narrows the decision of `2026-11-24-answered-entry-leaves-inbox` once more: a project that still re-words an entry in
  place, against WORKFLOW §8.6, is asked again, which is better than hiding a step only the owner can do.
- When a full page of runs lacks the quality review or `ci`, two or three more reads find them. If one fails, the last
  stored facts stay.

## Done
The four important findings of round 6 and the cheap minor ones have their fixes and tests (pull request #369, issue
#366). No owner step.
