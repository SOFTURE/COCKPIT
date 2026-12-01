---
change_id: health-finds-grafana-folder-by-name
title: "Health for every project whose rules live in Grafana"
status: archived
roadmap_item: GH-1
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
the scan finds each watched project's Grafana alert folder in this order and reads its health from it: (1) a rules file at one of the known paths, first found wins (`ops/grafana/rules.json`, `grafana/alert-rules.json`, `grafana/pl/alert-rules.json`), whose `folder.uid` names the folder; (2) otherwise the folder whose UID is the repository name in kebab case (`MY_APP` → `my-app`), when Grafana holds at least one alert rule in it. Every rule in the folder counts for the project (a file's own rule UIDs are no longer required); `rules_not_applied` stays only for a file whose folder holds no rules. A project with neither shows nothing, as today. The read stays one rules call per project (folder filter) and keeps the unreachable-backend stop. The stored read carries the source (`file:<path>` or `name`) and the folder title; the Production tab shows it in a "Source" row and links to the folder's alert list in Grafana (`<GRAFANA_URL>/alerting/list?search=namespace:<folder title>` or the form research confirms). README documents the order and the token: a Grafana service account with the Viewer role (it may read alert rules and query data sources).

## Context
The roadmap item (grafana-health), verbatim:

### GH-1: Health for every project whose rules live in Grafana
- **Change ID:** `health-finds-grafana-folder-by-name`
- **Status:** ready
- **Outcome:** the scan finds each watched project's Grafana alert folder in this order and reads its health from it:
  (1) a rules file at one of the known paths, first found wins (`ops/grafana/rules.json`, `grafana/alert-rules.json`,
  `grafana/pl/alert-rules.json`), whose `folder.uid` names the folder; (2) otherwise the folder whose UID is the
  repository name in kebab case (`MY_APP` → `my-app`), when Grafana holds at least one alert rule in it. Every rule in
  the folder counts for the project (a file's own rule UIDs are no longer required); `rules_not_applied` stays only for
  a file whose folder holds no rules. A project with neither shows nothing, as today. The read stays one rules call per
  project (folder filter) and keeps the unreachable-backend stop. The stored read carries the source (`file:<path>` or
  `name`) and the folder title; the Production tab shows it in a "Source" row and links to the folder's alert list in
  Grafana (`<GRAFANA_URL>/alerting/list?search=namespace:<folder title>` or the form research confirms). README
  documents the order and the token: a Grafana service account with the Viewer role (it may read alert rules and query
  data sources).
- **Prerequisites:** —
- **Touches (estimate):** `src/adapters/observability/read-health.ts`, `grafana-rules.ts` (folder title),
  `project-health.ts` (source in the stored value), `health-view.ts`, `health-chip.tsx`, a new
  `src/adapters/observability/find-grafana-folder.ts`, `messages/en.ts`, `messages/pl.ts` (`health` block), `README.md`,
  `tests/adapters/read-health.test.ts`, `tests/support/grafana-fixture.ts`, `e2e/health.spec.ts`, `e2e/fake-forge.ts`.
- **Size:** M
- **Unknowns:**
  - Whether Grafana's rules API with a `folder_uid` filter answers an empty list or an error for a folder that does not
    exist, and whether versions before 11.4 (filter ignored) need the folder check on COCKPIT's side; recommended:
    filter again on COCKPIT's side, as today. (owner: research; blocks: no)
  - The alert list URL form that filters by folder in current Grafana; research reads the Grafana docs. (owner:
    research; blocks: no)
  - Stored reads written before this change have no source: they read as "unknown source" until the next scan.
    (owner: research; blocks: no)
- **Tests:** folder resolution: a file at each known path, two files (first wins), an invalid file (`rules_invalid`,
  no fallback), no file and a folder by name, no file and no folder (`absent`), a name with underscores and capitals;
  health: every folder rule counts, firing titles listed, a file whose folder is empty reads `rules_not_applied`;
  the unreachable stop after the first failure; the stored value with its source; view tests of the Source row and the
  link; e2e with the fake forge and the Grafana fixture: a project with a file at `grafana/alert-rules.json` and one with
  no file both show health, a firing rule makes the project broken; at 1280 and 390 px.
- **Risk:** a folder found by name that belongs to another app with the same name; the Source row shows where it came
  from and GH-2 overrides it.
- **Baseline:** today 1 of the 6 watched projects with rules in Grafana would show health (once the token is set);
  after: 6 of 6 (checked on the Grafana fixture in CI, and on production after the owner's deploy).
- **PRD refs:** FR-17, NFR-2, NFR-6 (F-1)
- **Input:** context/changes/health-finds-grafana-folder-by-name/change.md

Owner input (2026-12-01, translated): "I did not know we were building this feature. Check whether we have it
covered. If we do, prepare the whole base to connect it with the project, and I will generate the token tomorrow."
The coordinator's brief: errors, alerts and logs per watched project, read with `GRAFANA_TOKEN`; this reverses the
owner's "no" on CMP-21 (#220).

Findings of the roadmap run (2026-12-01, master 64d1617):
- `readHealth` (`src/adapters/observability/read-health.ts`) reads only `RULES_FILE_PATH = "ops/grafana/rules.json"`;
  `not_found` returns `absent`, so a project with its file elsewhere shows nothing.
- A survey of the six watched repositories that have alert rules in Grafana: one keeps the file at
  `ops/grafana/rules.json`, one at `grafana/alert-rules.json`, two at `grafana/pl/alert-rules.json`, one as YAML under
  `server/grafana/pl/`, one has no file. The non-YAML files share the `softure-observability` shape (`folder`,
  `receiver`, `group`, `rules`).
- Grafana's rules API lists one folder per project; each folder UID equals the repository name in kebab case, and so
  does the logs' `service_namespace` label.
- `belongsToProject` keeps rules by UID or folder; with the name fallback there is no file, so every rule in the folder
  counts.
- The token needs only reads: the Viewer role of a Grafana service account (alert rules read, data source query).
- Filed: SOFTURE/AI#1589 (no single documented place for the rules file).

## Constraints
- Owns (estimate): `src/adapters/observability/read-health.ts`, `grafana-rules.ts` (folder title), `project-health.ts` (source in the stored value), `health-view.ts`, `health-chip.tsx`, a new `src/adapters/observability/find-grafana-folder.ts`, `messages/en.ts`, `messages/pl.ts` (`health` block), `README.md`, `tests/adapters/read-health.test.ts`, `tests/support/grafana-fixture.ts`, `e2e/health.spec.ts`, `e2e/fake-forge.ts`.
- `messages/en.ts` and `messages/pl.ts` are shared: add keys only inside this item's own block.
- No real names of watched projects, people or hosts in the repository (AGENTS.md, open source).
- Read-only toward Grafana: no write call to it.

## Notes
Archived 2026-12-01: the scan finds each project's Grafana folder by rules file (three known paths) or by the kebab-case repository name and shows the source with a link to its alerts.
