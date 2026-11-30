# Implementation review: mcp-send-broadcast

Verdict: approve (auto).

- Drift from plan: none. `broadcast-tool.ts` (input, request, answer, hints), `broadcast-as-account.ts` (rule wiring),
  one registration block in `cockpit-server.ts`, one catalog entry, copy in both dictionaries; `sendBroadcast` is
  called, never copied, and needed no input change (CT-40 already added `origin`/`originClient`).
- Correctness: the tool exists only for a write identity (`canWrite` already folds in `MCP_ALLOW_WRITES`); the panel's
  validation (text limits, empty list, unwatched project) runs before any row or issue; a malformed name is refused
  before the rule; `requestId` is the broadcast id, so a repeat finds the stored broadcast and its sends.
- Answer: ids, states, issue numbers and URLs the forge returned, and the panel's own failure texts; no title, body or
  repository text. The run log names the tool, account, outcome and duration, never the arguments.
- Tests: endpoint tests on a real database and memory forges for the send (one issue per project, origin `mcp`, client
  name from the token, sender from the account), the repeat, the generated id, six refusals with no row and no
  issue, the read token, a label-less project answered `failed`, and `get_server_info` with the tool's schema; the
  server's tool counts, the CLI and the Polish surface tests updated.
- Language gate: no non-English text outside `messages/pl.ts`.

## Decisions (auto)
- No further findings.
