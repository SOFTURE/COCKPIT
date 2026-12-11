---
change_id: broadcast-delete-by-sender
title: "security: only the sender or an admin deletes a broadcast (#311)"
status: archived
roadmap_item: null
branch: claude/project-thread-ix0p1j
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
A teammate deletes from COCKPIT's history only the broadcasts (and workflow runs) they sent; an admin deletes any.
Closes #311 (a minor finding of review #306).

## Context
- `deleteBroadcastAction` (`app/(app)/broadcast/actions.ts`) checks only that a member is signed in, then
  `deleteBroadcast(db, id)` removes any broadcast and its sends.
- The Broadcast "Sent" tab and the Actions "Runs" tab show the delete button on every row.
- `broadcasts.sent_by` always holds a user id: the panel's member, the MCP token's account, or a scheduled task's
  creator.
- Admins are users with `ADMIN_ROLE`; pages read it with `hasRole(ADMIN_ROLE)` (project page).

## Constraints
- The check lives in the one conditional `DELETE` (no read-then-delete race), and again in the lists' buttons.
- No migration, no release, tag, publish or deploy.

## Notes
- Research skipped beyond Context: one action, one query, two lists.
- Frame skipped: the review names the problem and its fix.

## Decisions (auto)
- Scope as a discriminated union (`any` for an admin, `sender` with the user id for a teammate) passed to
  `deleteBroadcast`, which adds `sent_by = <user>` to the `DELETE` for a teammate.
- The lists hide the button where the member may not delete (`canDeleteBroadcast`); the action still enforces it.
- A refused delete looks like an id already gone (nothing removed, list refreshed); the log line records the scope.
- No new e2e: the teammate account is owned by the serial team spec, which removes it at its end; the rule is covered
  by unit tests of the query and of the scope, and the existing broadcast and Actions e2e cover the admin's delete.

## Summary
`deleteBroadcast` takes a delete scope: an admin removes any broadcast, a teammate only one whose `sent_by` is their
own id (part of the one `DELETE`). The server action derives the scope from `hasRole(ADMIN_ROLE)`; the Broadcast
"Sent" and Actions "Runs" lists show the delete only where `canDeleteBroadcast` allows it.

## Done
#311 closes when the pull request merges; no owner step, no release.
