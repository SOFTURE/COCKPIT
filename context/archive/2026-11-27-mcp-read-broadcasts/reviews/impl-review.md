# Implementation review: mcp-read-broadcasts

Verdict: approve (auto).

## Checked
- Drift from plan: none. The tools read through `CockpitReader`, which production wires to the broadcast pages'
  loaders (`loadBroadcasts`, `loadBroadcast`), so the answers and the pages come from one rule.
- Untrusted text: both tools answer through `wrapAnswer`; the server test pins a hostile fire reason defused inside
  the markers (one close marker in the answer).
- Refusals: an unknown or malformed id answers `mcp.broadcast_unknown` with copy naming `list_broadcasts`; a `limit`
  above 100 is refused by the input schema.
- Access: both tools are read-only (annotations) and listed to read and write tokens; catalog parity holds.
- Copy: `messages/en.ts` and `messages/pl.ts` (the Polish copy uses the term of the broadcast pages); README and CHANGELOG list the tools.

## Findings
1. Suggestion, the failure text is in the app's locale while the code stays English; the assistant gets both. Kept.
