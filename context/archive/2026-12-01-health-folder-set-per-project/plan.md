# Plan: health-folder-set-per-project

## Approach
1. Migration `0019_add_health_folder.sql`: `repositories.health_folder_uid` (nullable, CHECK
   `^[A-Za-z0-9_-]{1,40}$`) and `repositories.is_health_off` (NOT NULL DEFAULT false). Every watched project stays
   automatic.
2. `modules/projects/health-folder.ts`: `findHealthFolderSettings(db)` (map by key), `findHealthFolderSetting(db, key)`,
   `setRepositoryHealthFolder(db, key, setting)` (`projects.repository_not_found` as a value).
3. Resolver: `AdapterProject.healthFolder` (optional). `readHealth`: off → `absent` without any call; a folder set by
   hand wins over the file and the name (`source: {kind: "set"}`), with no forge read; its backend failure reads
   unknown with the backend reason; an empty folder reads unknown `folder_empty`. Cleared → GH-1's search.
4. Scan: `scanAll` loads the settings once and passes each project's one.
5. `src/project-page/set-health-folder.ts` (validation, admin from the caller) + `setHealthFolderAction` (requireAdmin).
6. Settings tab: a second card "Health" (`project-health-settings.tsx`): a Source row saying where the health comes
   from now (file, name, "set by hand", none found, turned off, or unknown with its reason), a "Read health" switch
   saving at once, and a "Grafana folder" field with Save (empty = automatic; a refused UID shows its message).
7. Copy in `messages/en.ts` and `messages/pl.ts`: `projectSettings.health`, `health.sourceSet`,
   `health.unknownReasons.folder_empty`.

## Key decisions
- Off and the folder are two settings: turning health back on keeps the folder set by hand.
- A folder set by hand that Grafana does not answer reads unknown, not absent: the admin asked for it explicitly.
- Settings stay out of `WatchedRepository` to keep the change small (27 literal sites).

## Phase 1: Folder set by hand
- Mode: TDD for the module, the resolver and the action; view test after markup; e2e after.
- Done when: the tests change.md lists pass; gates green; screenshots at 1280 and 390 px inspected; PR CI all green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Folder set by hand

#### Automated
- [x] 1.1 Migration 0019 and the settings read/write, with the migration test on watched projects — 2b4ebb1
- [x] 1.2 Resolver: set folder wins over file and name, off reads absent, cleared falls back; scan passes the setting — 2b4ebb1
- [x] 1.3 Action: non-admin refused, invalid UID refused with its message, valid one stored — 2b4ebb1
- [x] 1.4 Settings card: Source row ("set by hand"), switch and field; view test; copy in both dictionaries — 2b4ebb1
- [x] 1.5 E2e: an admin sets a folder and the next scan reads it, turns health off and the chip disappears (1280, 390) — 2b4ebb1
- [x] 1.6 Gates green: typecheck, lint, unit, e2e — 2b4ebb1 (verified by agent: unit 1355/1355; e2e health-folder, health, project-settings 10/10)

#### Manual
- [x] 1.7 Screenshots at 1280 and 390 px, light and dark, inspected — 2b4ebb1 (verified by agent: cockpit/evidence/health-folder-set-per-project/01-health-settings-set, 02-health-settings-off at 1280/390 light/dark)
