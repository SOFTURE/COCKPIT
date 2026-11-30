# Research: mcp-send-broadcast

## How it works today
- `sendBroadcast` (`src/broadcast/send-broadcast.ts`) validates title/body (`broadcast-limits.ts`), refuses an empty
  project list and an unwatched project before saving, saves the broadcast by its id (a repeat finds the first row and
  its text), then claims each project's send, looks for an issue with the broadcast's marker and creates at most one
  labelled issue per project; `wakeAfterIssue` fires the routines (CT-10). It returns only `{ id }`; each project's
  outcome is on its `StoredSend` (`findSends`: status `creating|sent|failed`, failure, issue number and URL).
- Since CT-40 it takes `origin` and `originClient` as required input and stores a blank client as null.
- MCP: `src/mcp/cockpit-server.ts` registers read tools for everyone and `answer_entry` only when `canWrite`
  (`MCP_ALLOW_WRITES` and a write token or grant, decided by `@softure-ai/mcp-access`). `answer-tool.ts` holds the
  input schema, the request mapping and the error hints; `answer-as-account.ts` wires the rule with the account's name
  (`findAnswererName`); `create-server.ts` wires production (database, forge, clock, wake).
- `src/mcp/tool-catalog.ts` lists the tools for the token page; `expectToolCatalogMatchesServer` pins parity.
- `@softure-ai/mcp-access` 0.7.10 (installed, pinned in the lock file) already adds `via` and `clientName` to
  `McpServerIdentity` (the answer to SOFTURE/AI#1524).
- `config.appOrigin` (`APP_ORIGIN`) is the app's public origin, already used by the digest's links.

## Files the change touches
- `src/mcp/broadcast-tool.ts` (new): input schema, request mapping, answer value, error hints.
- `src/mcp/broadcast-as-account.ts` (new): the account's name, `sendBroadcast` with `origin: 'mcp'`, then `findSends`.
- `src/mcp/cockpit-server.ts` (registration block, `send` and `appOrigin` options), `src/mcp/create-server.ts`.
- `src/mcp/tool-catalog.ts` (one entry), `messages/en.ts`, `messages/pl.ts` (`mcp.tools.sendBroadcast`).
- Tests: `tests/mcp/broadcast-tool.test.ts` (new), `tests/mcp/server.test.ts` (counts), other factory callers.

## Risks
- CT-42 edits the same registration and catalog files in parallel: separate blocks; the second to merge re-merges.
- A write tool an assistant can call on text it read: the description is the guard rail; validation runs before any
  issue.
