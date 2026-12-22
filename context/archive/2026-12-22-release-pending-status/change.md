---
change_id: release-pending-status
title: "Read the waiting items a schema 5 state writes"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-h5yxkp
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
A project whose state is on schema version 5 shows how many changes wait for a release, as one on an older schema does,
and its steps for after a release show once the project puts them in the queue (cockpit issue #370).

## Context
`inbox-release-status` was built before `@softure-ai/skills` 0.50.0 settled the format. That version moves the waiting
items from the release entry to `release_pending` and marks steps with `after_release`.

## Constraints
- States on older schemas read as before.

## Notes
- Frame skipped: the gap was found right after the release of `inbox-release-status`.

## Done
Both formats show the same project status and the same steps (issue #370). No owner step.
