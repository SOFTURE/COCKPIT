# Plan review: mcp-send-broadcast

Verdict: approve (auto).

## Findings
1. Warning, parallel edits with CT-42 in `cockpit-server.ts`, `tool-catalog.ts` and the dictionaries: keep one
   self-contained block per item; whichever merges second re-merges master. Accepted.
2. Warning, an empty `projects` must reach the rule (panel message), not die in zod with a schema text: no `.min(1)`
   on the array. Accepted.
3. Suggestion, `sendBroadcast` returns an error after a partial send when storage fails mid-way: the tool answers that
   error (the panel does the same) and the sends already made stay on the broadcast page. Accepted, no change.
4. Suggestion, the answer must carry no repository text: per-project states, numbers and URLs only; the title stays
   out. Accepted.

## Decisions (auto)
- No e2e spec: the tool has no screen; the endpoint tests run the real database and the MCP protocol, and the CLI and
  e2e suites keep running on the factory.
