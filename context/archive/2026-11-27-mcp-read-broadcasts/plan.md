# Plan: mcp-read-broadcasts

## Approach
1. `CockpitReader` gains `readBroadcasts()` and `readBroadcast(id)`; `create-server.ts` wires `loadBroadcasts` and
   `loadBroadcast`.
2. `src/mcp/broadcast-reads.ts` (new): `toBroadcastListAnswer(views, limit)` (newest first as loaded, `total`, each
   with id, title, origin, client, sender, sent-at ISO, counts) and `toBroadcastAnswer(view, copy)` (the detail page's
   data: body, counts, per project state, issue, failure code and its text, refused token, last try, routine fires,
   whether a retry has something to do). `findBroadcastAnswer` returns `mcp.broadcast_unknown` for no broadcast.
3. `cockpit-server.ts`: one registration block `registerBroadcastReadTools` (read-only annotations) for every token;
   `tool-catalog.ts`: two read entries; copy in `messages/en.ts` and `messages/pl.ts` (`mcp.tools.listBroadcasts`,
   `mcp.tools.getBroadcast`, `mcp.errors.broadcastUnknown`), instructions mention broadcasts.

## Key decisions
- Whole answers go through `wrapAnswer` like every read tool, so repository text never leaves the markers.
- No new loader: the page loaders are the one rule.

## Phase 1: Broadcast read tools
- Files: `src/mcp/{broadcast-reads,cockpit-reader,cockpit-server,create-server,tool-catalog}.ts`, `messages/*.ts`,
  `tests/mcp/{cockpit-fixture,server,broadcast-reads}.ts`.
- Mode: TDD for the answer shapes, test-after for the server round trip.
- Done when: unit tests cover list order and counts, limit, every state (sending, sent, done, failed, fires), an
  unknown id, a hostile repository text kept inside the markers; gates green; PR CI all jobs green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Broadcast read tools

#### Automated
- [x] 1.1 Answer shapes: list newest first with counts and limit; detail per state with fires; unknown id refused — ee95725
- [x] 1.2 Server: both tools listed to read and write tokens as read-only; catalog parity; markers keep hostile text inside — ee95725
- [x] 1.3 Gates green: typecheck, lint, unit 1013/1013 (146 files), e2e mcp.spec + broadcast.spec 12/12 locally; full e2e in PR CI — ee95725
