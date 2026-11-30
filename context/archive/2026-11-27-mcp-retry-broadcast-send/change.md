---
change_id: mcp-retry-broadcast-send
title: "MCP tool `retry_broadcast_send`"
status: archived
roadmap_item: CT-43
branch: claude/project-thread-xctol8
created: 2026-11-27
updated: 2026-11-30
archived_at: 2026-11-30
---

## Intent
A failed project's send is retried from the assistant, as the panel's Retry does (`retryBroadcastSend`), with the same write access as CT-41; the answer is that project's state in CT-42's shape.

## Context
The roadmap item (cockpit-mcp-broadcast), verbatim:

### CT-43: MCP tool `retry_broadcast_send`
- **Change ID:** `mcp-retry-broadcast-send`
- **Status:** ready
- **Outcome:** a failed project's send is retried from the assistant, as the panel's Retry does
  (`retryBroadcastSend`), with the same write access as CT-41; the answer is that project's state in CT-42's shape.
- **Prerequisites:** CT-41, CT-42
- **Touches (estimate):** `src/mcp/broadcast-tool.ts`, `src/mcp/tool-catalog.ts`, `tests/mcp/**`.
- **Size:** S
- **Unknowns:** none
- **Risk:** a retry of a project that is not failed; refused with the panel's own code.
- **Baseline:** retry only from the panel; after: tests that a failed send is retried once, a sent or unknown project
  is refused, and a read-only grant is refused.
- **PRD refs:** FR-14
- **Input:** context/changes/mcp-retry-broadcast-send/change.md

Findings gathered while recording it (2026-11-27):
- Owner, 2026-11-27 (the roadmap pasted in the project chat): "order a broadcast through MCP, and still see on the broadcast list that it was ordered that way"; no backward compatibility, one shape of the broadcast record.
- The panel's Retry calls `retryBroadcastSend` (`src/broadcast/send-broadcast.ts:306`, `RetrySendInput`: `broadcastId`, `repositoryKey`); `retrySend` is only the row menu's handler name.

## Constraints
- Owns exclusively (lane B): `src/mcp/broadcast-tool.ts`, its registration block in `src/mcp/cockpit-server.ts` and `src/mcp/tool-catalog.ts`.
- One rule: `sendBroadcast` and `retryBroadcastSend` are called, never copied.
- Read-only toward watched repositories; the one write COCKPIT makes is creating cockpit issues (AGENTS.md).
- User-visible text through `messages/en.ts` and `messages/pl.ts`; design tokens and theme components only.
- Generic and fictional: no real person, company, client or project in code, fixtures or screenshots.
- No release, tag, publish or deploy without the owner's word.
- Every CI job green before the merge; master CI checked green after it.
- A problem found in a SOFTURE package goes to SOFTURE/AI as an issue, never a local workaround.

## Notes
- research.md, plan.md and the plan review written 2026-11-30; frame skipped: the item is a thin tool over an existing rule.

## Decisions (auto)
- A project that already has its issue is refused by the rule itself with the new code `broadcast.send_already_sent`
  (copy in `broadcast.errors`), so the panel and the tool share one rule; the panel never offers that retry.
- The tool's input is `broadcastId` (a UUID) and `project` (`owner/name`); the answer is that project's send in
  `get_broadcast`'s shape plus `broadcastId`, read after the retry through the detail page's loader.
- The retry is not attributed to the calling account, as the panel's Retry is not.

## Done
- MCP write tool `retry_broadcast_send` (`broadcastId`, `project`) over the panel's `retryBroadcastSend`; answers the
  project's send as `get_broadcast` shows it, between the untrusted-data markers; refuses a sent project, a project
  the broadcast did not go to, an unknown broadcast, a malformed name and a read identity; waiting: release
