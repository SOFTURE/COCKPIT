# Research: broadcast-origin-shown

## How it works today (master a76dece)
- `projects.broadcasts` (migration 0005) holds `id, title, body, sent_by, sent_by_name, created_at`; drizzle schema in
  `modules/projects/schema.ts`, rows read and written only through `modules/projects/broadcasts.ts`
  (`saveBroadcast`, `findBroadcast`, `findBroadcasts`).
- `sendBroadcast` (`src/broadcast/send-broadcast.ts`) is called by the panel (`app/(app)/broadcast/actions.ts`) and by
  scheduled tasks (`src/scheduled/run-scheduled-task.ts`). `retryBroadcastSend` reads the stored broadcast and never
  writes the row, so it needs no origin.
- The list row (`app/(app)/broadcast/page.tsx`) is a theme `ListEntry`; its details line is
  "<summary> · Sent <time>"; the list row does not show the sender. The detail page names the sender in the page
  header's description ("Sent <time> by <name>"), which takes a ReactNode.
- `buildBroadcastView` copies the stored fields into `BroadcastView`; `loadBroadcasts` / `loadBroadcast` feed it.
- Badges: the theme `Badge variant="tag" color="gray"` is the quiet tag used on overview rows.
- Migrations: last on master is `0012`; PR #176 adds `0013_routines_follow_repository.sql`.
- Tests: migration tests roll back with the header's statement, insert old rows, rerun the file
  (`tests/projects/routine-provider-migration.test.ts`); e2e seeds data the UI cannot create yet in `e2e/prepare.ts`.

## Unknowns settled
- Scheduled tasks: record `panel` (recommended in the item); a list that tells them apart is not asked for.
- `origin_client` before SOFTURE/AI#1524: stored and shown when given; CT-41 fills it; null shows "MCP".
