# Research: mcp-retry-broadcast-send

## How it works today (master 55da08a)
- The panel's Retry is `retryBroadcastSendAction` (`app/(app)/broadcast/actions.ts`), which calls
  `retryBroadcastSend` (`src/broadcast/send-broadcast.ts`, `RetrySendInput`: `db`, `client`, `clock`, `broadcastId`,
  `repositoryKey`, `wake`). The rule refuses `broadcast.forge_not_configured`, `broadcast.not_found`,
  `broadcast.send_not_found`, and otherwise hands the stored send to `sendToProject`, which claims or takes over a
  failed or stale send. A send already `sent` is not refused: `holdSend` answers `ok("sent")` and nothing is written.
- The panel shows Retry only on a failed send, so a sent project never reaches the rule from the panel.
- `send_broadcast` (CT-41): `src/mcp/broadcast-tool.ts` (input, refusal hints in the panel's words), the server's
  `registerSendBroadcastTool` (write identity only), `BroadcastSender` wired in `src/mcp/create-server.ts`.
- `get_broadcast` (CT-42): `src/mcp/broadcast-reads.ts`; each send answers as `toSendAnswer` (project, state, issue,
  failure with code, text and token, failedAt, routineFires, canRetryFire) from `BroadcastView` read through
  `CockpitReader.readBroadcast` (the detail page's loader in production).
- Broadcast ids are UUID columns; `loadBroadcast` answers null for a non-UUID id.
- Tests: `tests/mcp/broadcast-tool.test.ts` drives the real endpoint with access tokens, a test database and memory
  forges; `tests/mcp/server.test.ts` pins the tool list per access; `tests/locale/polish-surfaces.test.ts` checks the
  catalog in both languages.

## Unknowns settled
- "Refused with the panel's own code" for a project that is not failed: the rule has no such code. A sent project is
  refused by the rule itself with a new code `broadcast.send_already_sent` (one rule, never a copy in the tool); the
  panel never offers that retry, so its behaviour does not change. A send still `creating` within the stale window
  answers its state (`sending`), as the rule already does.
- Unknown project: a project the broadcast did not go to is the rule's `broadcast.send_not_found`; a malformed name is
  `mcp.project_invalid` (CT-41's check).
- Answer: the project's send in CT-42's shape (`toSendAnswer`), plus `broadcastId`, read after the retry through the
  same reader, wrapped like `get_broadcast`.
- Read-only identity: the tool is registered only when `canWrite`, like `send_broadcast`.

## Skipped
- `frame`: the item is a thin tool over an existing rule; the outcome is not in doubt.
