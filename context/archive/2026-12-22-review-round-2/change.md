---
change_id: review-round-2
title: "Security and quality review, round 2: what the independent review found"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-peng4b
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
Every important finding of the second full review ordered by cockpit issue #366 is fixed, each with a test that fails
without its fix; cheap minor findings go along.

## Context
Four agents who wrote none of round 1's fixes reviewed the whole project and those fixes at `1dc0cc50`, before round 1
was merged. Both rounds therefore merge in one pull request: round 2 found a regression in round 1.

## Constraints
- No release, no deploy, no behaviour change beyond what a fix needs.
- The repository is public: an exploitable finding is named by area and severity only.

## Notes
- Frame skipped: the reviewers reproduced each important finding.
- The plan was written down next to the fixes, not before them.

## Decisions (auto)
- An answer the forge neither confirmed nor denied keeps its claim for ten minutes, then the entry is open again.
- Parsers of repository text are linear by construction rather than protected by a size limit, so no real file is cut. The one exception
  is a workflow file over 64,000 characters, read as invalid: the YAML parser is a dependency's.

## Done
The four important findings of round 2 and the cheap minor ones have their fixes and tests (pull request #367, issue
#366). No owner step.
