---
change_id: broadcast-retry-by-sender
title: "security: only the sender or an admin retries a broadcast send (#319)"
status: archived
roadmap_item: null
branch: claude/project-thread-ei09nr
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
A teammate retries a failed or stuck project send only on a broadcast they sent; an admin retries any. A workflow
run's send is retried only by an admin (the retry half of #318, agreed with that thread). Closes #319.

## Context
- `retryBroadcastSendAction` (`app/(app)/broadcast/actions.ts`) and the MCP tool `retry_broadcast_send`
  (`src/mcp/cockpit-server.ts`, wired in `src/mcp/create-server.ts`) call `retryBroadcastSend` with no check of who
  asks. A retry creates the cockpit issue (or dispatches the workflow) again, and that is the sender's word.
- The same kind of action was limited since: "Run now" of a scheduled task (#308), deleting a broadcast (#311).
- `broadcasts.sent_by` is a user id on every path (panel, MCP token's account, scheduled task's creator).
- The panel asks the session with `hasRole(ADMIN_ROLE)`; an MCP call knows only the token's user id, so its roles
  are read with `findUserRoles` from `@softure-ai/auth/server` (stored and configured admins alike).

## Constraints
- One shared rule for the action, the MCP tool and the pages' Retry button.
- No migration, no release, tag, publish or deploy.

## Notes
- Research skipped beyond Context: one rule, two callers, two detail pages.
- Frame skipped: the review names the problem and its fix.

## Decisions (auto)
- Rule `canRetryBroadcastSend(actor, broadcast)` in `src/broadcast/broadcast-retry-access.ts`: an admin always; a
  member only the sends of a message broadcast whose `sentBy` is their id. Workflow runs are admin only (#318's
  retry half, owned here so both issues share one check).
- The check sits inside `retryBroadcastSend` (after the broadcast is read, before any forge call), with a new code
  `broadcast.retry_not_allowed`, so no caller can skip it; `RetrySendInput.actor` is required.
- MCP: `retryAsAccount` reads the account's admin role (`findIsAdmin` in `src/team/members.ts`); an account that no
  longer exists is refused like a teammate.
- The detail pages pass `canRetrySend` to `BroadcastDetail` / `SendRow`, which hide Retry send where the rule says
  no; the action still enforces it. Retry fire (waking routines for an existing issue) is unchanged.
- No new e2e: the teammate account belongs to the serial team spec; the rule is covered by unit tests of the rule,
  of `retryBroadcastSend` (issue and workflow), of the MCP tool with a teammate's and an admin's token, and of the
  row markup. Existing e2e retries run as the owner (admin) and stay valid.

## Summary
`retryBroadcastSend` refuses with `broadcast.retry_not_allowed` unless the actor is an admin or, for a message
broadcast, its sender. The panel action passes the session's admin role, the MCP tool the token account's role, and
the Broadcast and Actions detail pages hide Retry send for members who may not retry.

## Done
#319 closes when the pull request merges; #318 closes after its own pull request also merges. No owner step, no release.
