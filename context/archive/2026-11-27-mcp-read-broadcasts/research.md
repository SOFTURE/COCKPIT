# Research: mcp-read-broadcasts

## How it works today (master ba1c914)
- `src/mcp/cockpit-server.ts` registers `get_overview`, `get_inbox`, `get_project` for every token and `answer_entry`
  for a write token. Each tool runs through `runLoggedTool` (logs tool, account, outcome, duration) and answers with
  `wrapAnswer`, which puts the whole JSON between the untrusted-data markers and defuses a marker inside the text.
  Refusals are `{ ok: false, error: "<code>" }` mapped to copy through `hints`.
- `src/mcp/cockpit-reader.ts` is the reader interface the server reads through; production wires the screens' loaders
  in `src/mcp/create-server.ts`; tests pass `FIXTURE_READER` (`tests/mcp/cockpit-fixture.ts`).
- `src/mcp/tool-catalog.ts` lists the tools with localized copy for the token page; `tests/mcp/server.test.ts`
  checks catalog parity and the read/write tool counts.
- Broadcasts: `loadBroadcasts()` (every broadcast, newest first) and `loadBroadcast(id)` (null for an unknown or
  non-UUID id) in `src/broadcast/load-broadcasts.ts` build `BroadcastView` with `buildBroadcastView`: per send the
  state (`sending`, `sent`, `done` when the scan stored its issue closed, `failed` with a reason code, refused token
  and last try), the issue link and the routine fires (`IssueWake`), plus counts per state, origin and client. No
  forge call.
- Copy: `messages/{en,pl}.ts` → `mcp.tools.*`, `mcp.errors.*`; failure texts in `broadcast.failures`.

## Unknowns settled
- "Issue titles inside the markers": the view holds repository text in `fullName`, issue URLs and fire reasons; the
  tools answer through `wrapAnswer`, so all of it is inside the markers, and a hostile marker is defused (test).
- Reader: extend `CockpitReader` with `readBroadcasts` and `readBroadcast(id)` so tests use fixtures and production the
  page loaders (one rule, never a copy).
- `limit`: optional, 1..100, default 20; the answer carries `total` so the assistant knows more exist.
