# Plan: broadcast-origin-shown

## Approach
1. Migration `0013_add_broadcast_origin.sql`: `origin text NOT NULL DEFAULT 'panel' CHECK (origin IN ('panel','mcp'))`,
   `origin_client text`, a CHECK that a client name is only on `mcp` and never empty; then drop the default.
2. `StoredBroadcast` gains `origin: BroadcastOrigin` and `originClient`; `sendBroadcast` takes both as required input
   and stores a blank client as null (only for `mcp`). The panel action and the scheduled run pass `panel`.
3. `BroadcastView` carries both; one shared component `BroadcastOriginBadge` (theme `Badge`, tag, gray) with
   `getOriginLabel`, used on the list row's details line and in the detail page's header description next to the
   sender. Copy in `messages/en.ts` and `messages/pl.ts` (`broadcast.origin`).
4. e2e: `e2e/prepare.ts` seeds one MCP broadcast; the broadcast spec checks its badge on the list and the page and
   that a panel broadcast has none; the 390 px spec's overflow check covers the list with the badge.

## Key decisions
- See `change.md` → Decisions (auto).

## Phase 1: Origin recorded and shown
- Files: migration, `modules/projects/{schema,broadcasts}.ts`, `src/broadcast/{send-broadcast,build-broadcast-view}.ts`,
  `src/broadcast/broadcast-origin-badge.tsx` (new), `src/scheduled/run-scheduled-task.ts`, `app/(app)/broadcast/**`,
  `messages/*.ts`, tests, `e2e/{fixtures,prepare,broadcast.spec}.ts`.
- Mode: test-after for the migration (rollback + rerun on old rows), TDD-style unit tests for storage, view and badge.
- Done when: gates green (typecheck, lint, unit), full e2e green, evidence at 1280/390 light/dark looked at, PR CI all
  jobs green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Origin recorded and shown

#### Automated
- [x] 1.1 Migration 0013 backfills old rows as panel and refuses a row without an origin — f3298c9
- [x] 1.2 sendBroadcast stores origin and client (MCP client trimmed, blank as null, none for panel) — f3298c9
- [x] 1.3 View and shared badge: MCP · client, MCP alone, no badge for panel — f3298c9
- [x] 1.4 e2e: MCP badge on list and page, none on a panel broadcast; 390 px overflow check — 3a61c99
- [x] 1.5 Gates and full e2e green: typecheck, lint, unit 994/994 (142 files), e2e 126 passed then broadcast.spec 7/7 after the locator fix — 3a61c99

#### Manual
- [x] 1.6 Evidence screenshots (list and page, 1280/390, light/dark) looked at and stored: `/mnt/project-files/cockpit/evidence/broadcast-origin-shown/01-list-mcp-after-*.webp`, `02-detail-mcp-after-*.webp` — 3a61c99
