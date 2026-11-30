# Implementation review: mcp-retry-broadcast-send

Verdict: approve (auto).

## Checked
- Drift from plan: none. The tool calls `retryBroadcastSend` (wired in `create-server.ts` with the forge, the clock and
  the wake), never a copy; the refusal of a sent project lives in the rule (`broadcast.send_already_sent`).
- Answer: read after the retry through `CockpitReader.readBroadcast` (the detail page's loader in production) and
  shaped by CT-42's `toSendAnswer`, between the untrusted-data markers like `get_broadcast`.
- Refusals in the panel's words: sent project, project the broadcast did not go to, unknown broadcast, malformed
  name; a non-UUID id is refused by the input schema before the database is asked.
- Access: registered only for a write identity; a read token gets "Tool retry_broadcast_send not found" and nothing
  is written (test). Catalog parity and tool counts (read 7, write 10) pinned in `tests/mcp/server.test.ts`.
- Panel: Retry is offered only on a failed send, so the new refusal changes nothing there; a refused retry is logged
  as before.
- Copy: `messages/en.ts`, `messages/pl.ts` (tool, error, server instructions); README and CHANGELOG list the tool.

## Findings
1. Suggestion, the retry is not attributed to the calling account; the panel's Retry records no actor either. Kept.
