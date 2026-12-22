---
change_id: retry-only-watched
title: "Retry works only for projects that are watched now"
status: archived
roadmap_item: null
branch: claude/project-thread-1fc74l
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
A Retry reaches only a project on the watched list. For a project that was removed from it, the panel offers no Retry
and says why, and the retry rule refuses the panel's action and the MCP tool `retry_broadcast_send` alike, before any
call to the forge or to a routine. Watching the project again makes Retry work again.

## Context
The review of issue #366 left one product question open: a send keeps the project's name, so its Retry still created
an issue (or dispatched a workflow) in a project that had left the list. The owner's answer, 2026-12-22, translated:

> retry should work only for the watched ones

## Constraints
- No dependency change: another change bumps the packages in parallel.
- No release, no deploy from this change.

## Notes
- Frame skipped: the owner settled the question.
- Placement: unlinked, a one-off decision with no roadmap of its own.
- Archived 2026-12-22: Retry is refused and not offered for a project that is no longer watched.

## Decisions (auto)
- Which Retry? → both of a broadcast: the send's and the routine fire's (the rule for an issue's fires is shared with the
  inbox and the project page, which list watched projects only).
- Queued fires that the drain schedule sends are not a Retry and stay as they are.

## Done
Retry of a broadcast's send and of an issue's routine fire works only for watched projects, in the panel and over MCP. No
owner step.
