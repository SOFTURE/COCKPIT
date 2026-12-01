---
change_id: health-folder-set-per-project
title: "The Grafana folder set by hand per project"
status: archived
roadmap_item: GH-2
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
on a project's Settings an admin sees which Grafana folder its health comes from and how it was found, and can set another folder UID or turn health off for the project; clearing the field goes back to GH-1's automatic search. The setting is stored per watched repository (one nullable column or a small table, one migration) and wins over the file and the name at the next scan. The field validates a folder UID shape (letters, digits, `-`, `_`, at most 40) and the server action checks the admin role. The Source row says "set by hand" for such a project.

## Context
The roadmap item (grafana-health), verbatim:

### GH-2: The Grafana folder set by hand per project
- **Change ID:** `health-folder-set-per-project`
- **Status:** ready
- **Outcome:** on a project's Settings an admin sees which Grafana folder its health comes from and how it was found,
  and can set another folder UID or turn health off for the project; clearing the field goes back to GH-1's automatic
  search. The setting is stored per watched repository (one nullable column or a small table, one migration) and wins
  over the file and the name at the next scan. The field validates a folder UID shape (letters, digits, `-`, `_`, at
  most 40) and the server action checks the admin role. The Source row says "set by hand" for such a project.
- **Prerequisites:** GH-1
- **Touches (estimate):** `modules/projects/migrations/0019_add_health_folder.sql` (or the next free number),
  `modules/projects/*` (repository settings read and write), `src/project-page/project-settings-section.tsx`,
  `src/project-page/` (a new server action), `src/adapters/observability/find-grafana-folder.ts`,
  `src/scan/scan-projects.ts` (pass the setting), `messages/en.ts`, `messages/pl.ts`, `tests/**`, `e2e/health.spec.ts`.
- **Size:** M
- **Unknowns:**
  - Whether the per-repository setting joins an existing repositories table or a new `project_settings` table;
    research picks the one the group setting (`set-project-group.ts`) uses. (owner: research; blocks: no)
- **Tests:** the migration on a database with watched projects (all automatic); the resolver: setting wins over file
  and name, "off" reads `absent`, cleared falls back; the action: a non-admin is refused, an invalid UID is refused
  with its message, a valid one is stored; view test of the field and the Source row "set by hand"; e2e: an admin sets
  a folder, the next scan reads it, an admin turns health off and the chip disappears; at 1280 and 390 px.
- **Risk:** the only migration of this roadmap; GH-4 adds none.
- **Baseline:** after GH-1 a project whose folder does not follow the convention shows nothing; after: an admin points
  it at its folder in one field.
- **PRD refs:** FR-17 (F-1)
- **Input:** context/archive/2026-12-01-health-folder-set-per-project/change.md

Owner input (2026-12-01, translated): "I did not know we were building this feature. Check whether we have it
covered. If we do, prepare the whole base to connect it with the project, and I will generate the token tomorrow."
The coordinator's brief: errors, alerts and logs per watched project, read with `GRAFANA_TOKEN`; this reverses the
owner's "no" on CMP-21 (#220).

Findings of the roadmap run (2026-12-01, master 64d1617):
- Per-project settings today: the group select (`src/project-page/project-settings-section.tsx`,
  `src/project-page/set-project-group.ts`); last migration `0018`.
- The kebab-case name convention held for all six watched projects with rules in Grafana, so this item is an override
  for projects that will not follow it, not a prerequisite of health.

## Constraints
- Owns (estimate): `modules/projects/migrations/0019_add_health_folder.sql` (or the next free number), `modules/projects/*` (repository settings read and write), `src/project-page/project-settings-section.tsx`, `src/project-page/` (a new server action), `src/adapters/observability/find-grafana-folder.ts`, `src/scan/scan-projects.ts` (pass the setting), `messages/en.ts`, `messages/pl.ts`, `tests/**`, `e2e/health.spec.ts`.
- `messages/en.ts` and `messages/pl.ts` are shared: add keys only inside this item's own block.
- No real names of watched projects, people or hosts in the repository (AGENTS.md, open source).
- Read-only toward Grafana: no write call to it.

## Notes
Archived 2026-12-01: on a project's Settings an admin sees where its health comes from, sets a Grafana folder UID by hand (wins over the rules file and the name at the next scan), clears it, or turns health off (migration 0019).
