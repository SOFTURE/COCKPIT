# Plan: mcp-send-broadcast

## Approach
1. `broadcast-tool.ts`: `createSendBroadcastInput(copy)` (title, body with 2x panel limits so the rule names the
   limit; `projects` up to 500 names; optional `requestId` UUID), `toBroadcastRequest` (parses `owner/name`, generates
   the id), `toBroadcastSentValue` (id, link, per-project state from the stored sends, message), and
   `getBroadcastErrorHints` (the panel's `broadcast.errors`).
2. `broadcast-as-account.ts`: `sendBroadcastAsAccount` looks up the account's name, calls `sendBroadcast` with
   `origin: 'mcp'` and the identity's client name, then reads the sends.
3. `cockpit-server.ts`: `registerSendBroadcastTool` only when `canWrite`; the factory takes `send` and `appOrigin`;
   `create-server.ts` wires the database, forge, clock, wake and `config.appOrigin`.
4. Catalog entry (`write`) and copy in both dictionaries; the server instructions name the new write.

## Key decisions
- See `change.md` → Decisions (auto).

## Phase 1: send_broadcast over MCP
- Files: as in research.md.
- Mode: TDD through the MCP endpoint (real PGlite database, memory forges).
- Done when: gates green (typecheck, lint, unit), full e2e green, PR CI all jobs green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: send_broadcast over MCP

#### Automated
- [x] 1.1 A write token's call creates one cockpit issue per project and a row with origin mcp and the client's name — 399c8b8
- [x] 1.2 The same requestId twice gives one broadcast and no second issue — 399c8b8
- [x] 1.3 An unwatched project, a malformed name, no projects and over-long text are refused before any issue — 399c8b8
- [x] 1.4 A read token is refused and nothing is written; get_server_info lists the tool with its schema — 399c8b8
- [x] 1.5 A project without the label answers failed with the panel's reason — 399c8b8
- [x] 1.6 Gates and full e2e green: typecheck, lint, unit 1017/1017 (146 files), e2e 130/130 — 399c8b8
