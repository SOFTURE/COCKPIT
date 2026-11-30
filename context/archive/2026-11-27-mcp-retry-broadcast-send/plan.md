# Plan: mcp-retry-broadcast-send

## Approach
1. `retryBroadcastSend` refuses a send already sent with `broadcast.send_already_sent`; copy in `broadcast.errors`
   (en, pl) so both paths say the same.
2. `src/mcp/broadcast-tool.ts`: `createRetryBroadcastSendInput` (`broadcastId` UUID, `project` owner/name),
   `toRetryRequest` (project parsed to its key, `mcp.project_invalid` otherwise), the `BroadcastRetrier` type.
3. `src/mcp/broadcast-reads.ts`: export `toSendAnswer`'s use as `findSendAnswer(view, key, failures)`, the send in
   CT-42's shape with `broadcastId`.
4. `cockpit-server.ts`: `registerRetryBroadcastSendTool` (write identity only, the same hints as send plus
   `mcp.broadcast_unknown`); `CockpitServerOptions.retry`; `create-server.ts` wires `retryBroadcastSend` with the
   forge, the clock and the wake; catalog entry and copy (`mcp.tools.retryBroadcastSend`).

## Key decisions
- The refusal of a sent project lives in the rule, not in the tool (one rule).
- The answer is read after the retry through the reader, so it is exactly what `get_broadcast` would show.

## Phase 1: Retry tool
- Files: `src/broadcast/send-broadcast.ts`, `src/mcp/{broadcast-tool,broadcast-reads,cockpit-server,create-server,tool-catalog}.ts`,
  `messages/{en,pl}.ts`, `tests/broadcast/send-broadcast.test.ts`, `tests/mcp/{broadcast-tool,server}.test.ts`,
  `tests/cli/run-cli.test.ts`, `tests/locale/polish-surfaces.test.ts`.
- Mode: TDD for the rule's refusal and the tool round trip.
- Done when: tests show a failed send retried once (one issue, state sent), a sent project refused, an unknown
  broadcast and an unknown project refused, a read token refused with nothing written; gates green; PR CI all green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Retry tool

#### Automated
- [x] 1.1 Rule: a sent send is refused with `broadcast.send_already_sent` — a03aa29
- [x] 1.2 Tool: failed send retried once in CT-42's shape; sent, unknown broadcast, unknown project and read token refused — a03aa29
- [x] 1.3 Gates green: typecheck, lint, unit 1054/1054 (149 files); e2e in PR CI — a03aa29
