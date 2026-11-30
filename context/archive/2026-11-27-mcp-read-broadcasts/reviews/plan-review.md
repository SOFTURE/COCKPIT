# Plan review: mcp-read-broadcasts

Verdict: approve (auto).

## Findings
1. Warning, parallel CT-41 edits the same registration area and the tool-count test in `tests/mcp/server.test.ts`.
   Accepted: separate registration function and catalog entries; the second to merge re-merges master and sums counts.
2. Suggestion, `loadBroadcasts` calls `connection()` from `next/server`: fine in the MCP route handler (request time),
   and tests use the fixture reader. Accepted.
3. Suggestion, give the failure reason as text too, not only the code, so the assistant can relay it. Accepted
   (`broadcast.failures` copy in the app's locale).

## Decisions (auto)
- Default `limit` 20, max 100.
