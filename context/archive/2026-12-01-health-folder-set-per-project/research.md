# Research: health-folder-set-per-project

## How it works today (master 0b4c295)
- `src/adapters/observability/read-health.ts` resolves a project's Grafana folder (GH-1): its rules file at one of
  `RULES_FILE_PATHS` (`find-grafana-folder.ts`), else the kebab-case repository name. The stored value carries
  `origin: {source: file|name, folderTitle, alertsUrl}`; `HealthDetails` (`health-chip.tsx`) shows it as a "Source" row
  on the Production tab.
- The scan (`src/scan/scan-projects.ts`, `scanAll` → `scanProject`) runs every adapter with
  `AdapterContext {client, project: {owner, name, branch}}` (`src/adapters/contract.ts`); the adapter knows nothing of
  per-project settings.
- Per-project settings: the group lives on `projects.repositories.group_id` (migration 0009), written by
  `setRepositoryGroup` (`modules/projects/groups.ts`) through `setProjectGroup` (`src/project-page/set-project-group.ts`)
  and the server action `setProjectGroupAction` (`app/(app)/projects/[owner]/[name]/actions.ts`, `requireAdmin`).
  The Settings tab (`project-settings-section.tsx`) is shown to admins only (`hasSettings: isAdmin`).
- Last migration: `0018_add_broadcast_send_run.sql`; migration tests run the header's rollback, then the migration
  (`tests/projects/read-failure-detail-migration.test.ts`).
- `WatchedRepository` literals appear in 27 test/e2e/src files: adding fields to it would touch all of them.

## Answers to the unknowns
- Storage: two columns on `projects.repositories` (as the group): `health_folder_uid text` (nullable, CHECK on the UID
  shape) and `is_health_off boolean NOT NULL DEFAULT false`. Off is independent of the folder, so turning health back
  on keeps the folder set by hand. Read through new functions in `modules/projects/health-folder.ts` (a map by key),
  not through `WatchedRepository`.
- The scan loads the map once per run and passes each project's setting in `AdapterProject.healthFolder`.

## Risks
- The only migration of the roadmap; GH-4 runs in parallel and adds none.
- `messages/*.ts` shared with GH-4: keys only in `projectSettings.health` and one `health.sourceSet`/`folder_empty`.

## SOFTURE modules
- Form controls from `@softure-ai/theme-notion` (Input, Switch, Button, FieldError, DetailTable), `SettingsRow`,
  `SectionCard`; admin check `requireAdmin` (`@softure-ai/auth`). Nothing new needed.
