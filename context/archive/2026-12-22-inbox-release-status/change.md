---
change_id: inbox-release-status
title: "Inbox: waiting for a release is project status, same steps are one entry"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-h5yxkp
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
The inbox lists only what the owner can act on now (cockpit issue #370):
- work merged and waiting for a release is information on the project, never an entry to answer;
- owner steps with the same content in one project are one entry with its items, and one answer settles them all;
- a step that depends on a release shows once the release that carries its item is deployed.

## Context
SOFTURE/SKILLS#137 asks for the matching change of the roadmap format (status instead of a word, merged duplicates,
steps marked "after release"). COCKPIT must read today's format and that one.

## Constraints
- Every point has tests. Public text names no private project.
- The issue gives the owner's word for the release and the deploy once the gates are green.

## Notes
- Frame skipped: the owner states the problem and the wanted behaviour.

## Decisions (auto)
- One issue with one marker line per entry, instead of one issue per entry: the owner gave one answer.
- A step is held back only on evidence in the state; without it the step shows.
- The project list says it in a line under the name: the badges fold away what is not a problem.

## Done
The inbox lists only what the owner can act on; waiting for a release is a line on the project (issue #370). No owner step.
