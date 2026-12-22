---
change_id: review-round-1
title: "Security and quality review, round 1: the important findings"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-peng4b
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
Every important finding of the first full review ordered by cockpit issue #366 is fixed on master, each with a test
that fails without its fix; cheap minor findings go along. No behaviour changes beyond what a fix needs.

## Context
Cockpit issue #366: review the whole project, fix, review again, until a round finds nothing critical or important.
Four independent reviewers read master `fe7cdfc` (request surface; write paths; read side; quality, tests and CI).

## Constraints
- No release, no deploy, no new features, no rebuilds on the side.
- The repository is public: the texts name an exploitable finding's area and severity, not how to use it.
- `context/foundation/roadmap.md` and `context/state.json` change only through roadmap-sync.

## Notes
- Frame skipped: the reviewers verified each finding in the code, several with a reproduction.
- The session may push one branch, so the findings of a round share one pull request, one commit per finding.
- `research.md`, `plan.md` and the plan review were written down after the first fixes, not before them: the review
  reports served as research, and the fixes were small and test-first or proven red afterwards on master's code.

## Decisions (auto)
- A removed teammate's planned tasks are paused, not deleted: nothing goes out in their name, and an admin still
  decides about each task.
- A state with characters PostgreSQL cannot store is stored with U+FFFD in their place, not refused: the project stays
  readable.
- The Packages tab says "unknown" when any version could not be read, unless something already needs attention.
- `npm run worker` runs under Node's `react-server` condition, where `server-only` is an empty module.

## Done
The nine important findings of round 1 and the cheap minor ones have their fixes and tests (pull request #367, issue
#366). No owner step.
