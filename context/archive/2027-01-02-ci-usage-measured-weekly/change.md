---
change_id: ci-usage-measured-weekly
title: "CI usage is measured every week, and the ways to lower it wait as a roadmap"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-4jbb74
created: 2027-01-02
updated: 2027-01-02
archived_at: 2027-01-02
---

## Intent
The owner sees how many job minutes this repository's CI uses, every week and on demand, is told when it passes a budget,
and has a queued roadmap of the savings with their size and risk.

## Context
The owner's cockpit issue SOFTURE/COCKPIT#427, sent to several projects. This change covers this repository only.

## Constraints
- Measurement, its workflow and the roadmap only: no existing workflow changes and no roadmap item starts.
- No release and no deploy.
- The measurement itself is cheap: once a week, the smallest runner.

## Notes
- Frame skipped: the owner named the scope and the order of work.
- The script and the workflow were drafted while researching, before the plan was written down; the plan and its review
  were written against that draft.
- The queued roadmap is recorded in the same pull request: it is the result of this change's research.
- Archived 2027-01-02: the workflow measures weekly, and the roadmap `ci-usage` waits for the owner.

## Decisions (auto)
- Where the report goes → the job summary: a file in the repository would need a commit, and so a CI run, every week.
- What a finding is → one issue, commented on while it is open. A red run would look like a broken workflow.
- The budget → 1000 job minutes a week, against 621 measured; a job on a runner that is not GitHub's standard one is a
  finding at any size, because only those cost money in a public repository.
- A ready-made mechanism → none in `@softure-ai/skills` 0.58.0, the newest version, so the script is this repository's own.

## Done
The `ci-usage` workflow reports job minutes per workflow, job, event and runner every Monday and on demand, and opens an
issue above 1000 minutes a week. Three savings wait in the queued roadmap `ci-usage`. No owner step.
