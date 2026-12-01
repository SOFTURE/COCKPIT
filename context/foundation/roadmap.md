---
project: "COCKPIT"
roadmap: grafana-health
version: 1
status: ready
prd_version: 5
updated: 2026-12-01
---

# Roadmap grafana-health: every watched project shows its health from Grafana

> Run-wide orders, read by orchestrators (not parsed):
> - Push main branch: no
> - Archive roadmap: at the end
> - Release: not ordered (no release, tag, publish or deploy without the owner's word)
> - Parallelism: up to 3 at once (lanes below)
> - Owner at the keyboard: none (the Grafana token is an owner step, below; no item waits for it to merge)
> - Source: the owner's feedback of 2026-12-01 (F-1 below), not a PRD revision; it reverses the owner's "no" on the
>   CMP-21 owner entry (#220, `roadmaps/roadmap-later.md`)

## At a glance

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **GH-1** | `health-finds-grafana-folder-by-name` | every watched project whose alert rules live in Grafana shows its health, wherever its repository keeps the rules file or without one | — | autonomous | done_code (2026-12-01; waiting: release) |
| **GH-2** | `health-folder-set-per-project` | an admin sets, changes or turns off the Grafana folder a project's health is read from, on the project's Settings | GH-1 | autonomous | done_code (2026-12-01; waiting: release) |
| **GH-3** | `health-in-mcp-answers` | the MCP overview and project answers carry each project's health as the panel shows it | — | autonomous | done_code (2026-12-01; waiting: release) |
| **GH-4** | `project-errors-from-logs` | the project page and the MCP project answer show how many ERROR/FATAL log records the project wrote in the last 24 hours, with a link to them in Grafana | GH-1 | autonomous | done_code (2026-12-01; waiting: release) |

## Order

**Feedback points (no new PRD FR; FR-17 "Health and deploy state" covers the health part):**
- F-1 (owner, 2026-12-01, translated): "I did not know we were building this feature. Check whether we have it covered.
  If we do, prepare the whole base to connect it with the project, and I will generate the token tomorrow." The
  coordinator's brief adds the owner's scope: errors, alerts and logs per watched project, read with `GRAFANA_TOKEN`.

**What the check found (2026-12-01, master 64d1617).** Health from observability (FR-17) is built and tested, but it
reaches almost no project:
- Built: the adapter reads the project's rules file `ops/grafana/rules.json` from the forge, takes its folder UID and
  asks Grafana's rules API for the state of that folder's rules (`src/adapters/observability/read-health.ts`,
  `grafana-rules.ts`); one unreachable backend stops the scan's further calls (`observability-adapter.ts`); a firing
  rule makes the project broken (`src/status/project-status.ts`, reason `unhealthy`), shown on the overview chip
  (`src/overview/overview-row.tsx`), the project's Production and error tabs (`health-chip.tsx`, `error-tab.tsx`), the
  digest's broken list (`src/digest/build-snapshot.ts`) and the repair issue (`src/forge/issues.ts`). Tests:
  `tests/adapters/read-health.test.ts`, `tests/support/grafana-fixture.ts`, `e2e/health.spec.ts`. Deploy: the worker
  gets `GRAFANA_URL` (variable) and `GRAFANA_TOKEN` (secret) (`docker/prod/docker-compose.yml`,
  `.github/workflows/deploy.yml`, `scripts/deploy-dry-run.sh`).
- Off in production: `GRAFANA_TOKEN` was empty in the last deploy (CMP-21, declined in #220).
- Reaches 1 of 12 watched projects: of the six watched projects with alert rules in Grafana, only COCKPIT keeps the
  file at `ops/grafana/rules.json`. The others keep it at `grafana/alert-rules.json`, `grafana/pl/alert-rules.json`,
  as YAML, or not at all, so they read `absent` and show nothing. In all six the Grafana folder UID and the logs'
  `service_namespace` equal the repository name in kebab case. Filed as SOFTURE/AI#1589 (no single documented place
  for the rules file).
- Missing: health in the MCP answers (`src/mcp/answers.ts` `toProjectAnswer` has no `health`), any error or log signal
  beyond firing alert rules, a link from COCKPIT to the project's alerts in Grafana, and a way to name a project's
  Grafana folder when the convention does not hold.

**Framing.** Optimising for: everything ready before the token exists, so the owner's only steps are the secret and
the word to deploy. First proof: GH-1, health for every watched project that has rules in Grafana. Main risk: mapping
a repository to its Grafana folder; the convention (kebab-case name) holds for all six today, GH-2 is the escape
hatch. Depth: reuse the adapter, its stored reads and the existing health views; no second health model.

**Why this order.** GH-1 is the fix that turns the existing feature on for the real projects; GH-2 and GH-4 build on
its folder resolution and own different files, so they run side by side after it. GH-3 touches only the MCP answers
and runs from the start.

**Sizes:** S is a change to one surface over data that exists; M adds a data path, a migration or a new read with its
tests.

### Starting point
- Adapter: `src/adapters/observability/{observability-adapter,read-health,grafana-rules,project-health,health-view,load-health,health-chip}.ts(x)`;
  contract `src/adapters/contract.ts`; stored reads `modules/adapters/reads.ts`; scan `src/scan/scan-projects.ts`,
  `src/jobs/handlers.ts`.
- Views: overview `src/overview/build-overview.ts`, `overview-row.tsx`; project page
  `app/(app)/projects/[owner]/[name]/page.tsx` (Production tab when health or deploy reports), settings
  `src/project-page/project-settings-section.tsx`; status `src/status/project-status.ts`.
- MCP: `src/mcp/answers.ts`, `src/mcp/cockpit-server.ts`, `src/mcp/tool-catalog.ts`.
- Forge: `src/forge/client.ts` (`getJsonFile`).
- Last migration `0018`.
- Copy: `messages/en.ts`, `messages/pl.ts` (`health` block).

### Lanes
| Lane | Chain | Owns | Note |
| --- | --- | --- | --- |
| A | GH-1 → GH-2 | `src/adapters/observability/read-health.ts`, `grafana-rules.ts`, `observability-adapter.ts`, a new folder resolver, `src/project-page/project-settings-section.tsx`, the next migration, `modules/projects/*` (folder setting) | GH-2 after GH-1 |
| B | GH-3 | `src/mcp/answers.ts`, `tests/mcp/**` | parallel with everything; GH-4 adds its field to `answers.ts` after GH-3 merges or merges `answers.ts` in |
| C | GH-1 → GH-4 | `src/adapters/logs/**` (new), `src/adapters/observability/health-chip.tsx` (Production block), `src/jobs/handlers.ts` (adapter list), `docker/prod/docker-compose.yml`, `.github/workflows/deploy.yml`, `scripts/deploy-dry-run.sh`, `README.md` | after GH-1; parallel with GH-2 |

`messages/en.ts` and `messages/pl.ts` are shared: each item adds its own keys inside its own block.

### Slices
| Slice | Items | Size |
| --- | --- | --- |
| **1. Health for every project with Grafana rules** | GH-1, GH-3 | 1 M, 1 S |
| 2. The folder set by hand | GH-2 | 1 M |
| 3. Errors from logs | GH-4 | 1 M |

**Layout rule (binding, every item).** No new component where the theme or COCKPIT has one; the CT-25..CT-35 rule
holds (one component, applied app-wide; no screen less tidy than today's). Health keeps its places: the overview chip
(`HealthChip`) and the Production tab's health block (`HealthDetails`). GH-1 adds one quiet `DetailRow` "Source" under health on the Production tab (the folder title and how it was found: rules file at `<path>` or by name)
and an external link "Alerts in Grafana" to the folder's alert list. GH-4 adds one `DetailRow`
"Log errors (24 h)" in the same block, with the count, the tone `danger` above zero, and a link
"Show in Grafana" to Explore with the query; it never changes the overview chip or the project's
status. GH-2 adds one `Field` in the project's Settings section, beside the group select, with the same row anatomy.
Copy in both dictionaries (`messages/en.ts`, `messages/pl.ts`). Theme tokens only. Evidence per UI item: screenshots at 1280 and 390 px, light and dark, stored with
`softure-evidence`, never in git.

**Test rule (every item).** Each item names its tests below (unit, view and e2e against the fake forge and the Grafana
fixture); every CI job green before its merge; master CI green after it. No item needs a real Grafana or token: the
fixture (`tests/support/grafana-fixture.ts`, the e2e fake) stands in for it.

Deferred ideas (not in this roadmap, each needs the owner): health over time (a history of firing alerts); Grafana
incidents or on-call state; a per-project dashboard embed.

## Items

### GH-1: Health for every project whose rules live in Grafana
- **Change ID:** `health-finds-grafana-folder-by-name`
- **Status:** done_code (waiting: release)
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
- **Input:** context/archive/2026-12-01-health-finds-grafana-folder-by-name/change.md

### GH-2: The Grafana folder set by hand per project
- **Change ID:** `health-folder-set-per-project`
- **Status:** done_code (waiting: release)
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

### GH-3: Health in the MCP answers
- **Change ID:** `health-in-mcp-answers`
- **Status:** done_code (2026-12-01; waiting: release)
- **Outcome:** `get_overview` and `get_project` answer each project's `health` as the panel shows it: `none`, `healthy`
  (with the rule count), `unhealthy` (with the firing rule titles) or `unknown` (with the reason code), plus the source
  once GH-1 stores it. The tool descriptions in `messages/*` mention health. Titles of firing rules come from Grafana:
  they stay inside the untrusted-data markers like every other value read from the projects.
- **Prerequisites:** —
- **Touches (estimate):** `src/mcp/answers.ts`, `messages/en.ts`, `messages/pl.ts` (MCP tool descriptions),
  `tests/mcp/**`.
- **Size:** S
- **Unknowns:**
  - None: `OverviewRow.health` already holds the view (`src/overview/build-overview.ts`); the answer maps it.
- **Tests:** answers for each health kind, exact JSON; `get_project` of an unhealthy project lists the firing titles;
  a title with an instruction stays text inside the markers; the existing MCP answer tests stay green.
- **Risk:** low; the answer shape grows by one field, existing clients ignore it.
- **Baseline:** today the MCP answers carry no health (memory: "CMP-21 health not in MCP answers"); after: both read
  tools do.
- **PRD refs:** FR-13, FR-17 (F-1)
- **Input:** context/archive/2026-12-01-health-in-mcp-answers/change.md

### GH-4: Errors from the project's logs
- **Change ID:** `project-errors-from-logs`
- **Status:** done_code (2026-12-01; waiting: release)
- **Outcome:** with the optional variable `GRAFANA_LOGS_DATASOURCE_UID` set, the scan asks Grafana once per project
  (through `POST /api/ds/query` with the same token) for the number of log records with severity ERROR or FATAL in the
  last 24 hours whose `service_namespace` is the project's key (the folder UID GH-1 resolved, or GH-2's setting), and
  stores it as a second adapter read (`logs`). The project page's Production block shows "Log errors (24 h)" with the
  count and a link to Grafana Explore with that query; the MCP project answer carries `logErrors` (count, window,
  link). The count never makes a project broken: firing alert rules stay the one health signal (the projects' own
  "error series" rules already turn a burst of errors into an alert). A failed query shows unknown with its reason and
  the scan continues. Unset variable, nothing is read or shown. The deploy passes the variable to the worker; README
  and the dry run list it.
- **Prerequisites:** GH-1
- **Touches (estimate):** `src/adapters/logs/` (new: `read-log-errors.ts`, `logs-adapter.ts`, `log-errors-view.ts`),
  `src/jobs/handlers.ts` (the adapter list), `src/adapters/observability/health-chip.tsx` (Production block row),
  `app/(app)/projects/[owner]/[name]/page.tsx` (load the read; Production tab also when only logs report),
  `src/mcp/answers.ts` (`logErrors`, after GH-3), `docker/prod/docker-compose.yml`, `.github/workflows/deploy.yml`
  (comment only: variables come through `app-vars`), `scripts/deploy-dry-run.sh`, `README.md`, `messages/en.ts`,
  `messages/pl.ts`, `tests/**`, `e2e/**`.
- **Size:** M
- **Unknowns:**
  - The LogQL that counts ERROR/FATAL records across the projects' log shapes (`severity_text` from OpenTelemetry, as
    the projects' own error rules use: `{service_namespace="<key>"} | severity_text=~"(?i)error|fatal"`), and whether
    one instant `count_over_time(...[24h])` query per project fits NFR-2; recommended: one query per project, timed in
    research against the fixture. (owner: research; blocks: no)
  - The Explore link format for a Loki query in current Grafana. (owner: research; blocks: no)
- **Tests:** the query body (datasource UID, expression, time range) exact; answers: a count, zero, no series (0),
  refused (401/403), unavailable, invalid; unset variable reads nothing; the view: count, zero (no danger tone),
  unknown with reason; the project page shows the Production tab when only logs report; MCP `logErrors`; the dry run
  passes the variable to the worker only; e2e with the fixture: a project with 12 errors shows "12" and the link; at
  1280 and 390 px.
- **Risk:** query cost on a large log volume; one instant count per project per scan, and the backend stop after the
  first unreachable answer as GH-1 has.
- **Baseline:** today COCKPIT shows no error signal from a project's logs; after: a 24-hour count per project with a
  link to the records.
- **PRD refs:** FR-17, NFR-2, NFR-6 (F-1)
- **Input:** context/archive/2026-12-01-project-errors-from-logs/change.md

## Owner decisions and checks

- [ ] **GH-1** Create a Grafana token for COCKPIT and store it as the secret `GRAFANA_TOKEN`
  - why: without the token the scan never asks Grafana, so no project shows health or log errors (GH-1..GH-4 only work with it); it reverses the earlier "no" on CMP-21 (#220)
  - steps:
    1. In Grafana Cloud open Administration → Users and access → Service accounts → Add service account: name `cockpit-health`, role Viewer (it reads alert rules and queries data sources, changes nothing).
    2. In that account choose Add service account token, with no expiry or one year out, and copy the token (`glsa_…`).
    3. In GitHub, the COCKPIT repository → Settings → Environments → `production` → Environment secrets: add `GRAFANA_TOKEN` with that token.
    4. In the same environment, Environment variables: check that `GRAFANA_URL` holds your Grafana's address (no trailing slash); add it when missing.
    5. Once GH-4 is merged, add the variable `GRAFANA_LOGS_DATASOURCE_UID` there with the UID of your Grafana's Loki logs data source (Connections → Data sources → the logs source → the UID in its address).
    6. Give the word to deploy; after it the agent checks the first scan (project health, the worker log).
  - done: after the deploy the agent checks the scan and closes the entry with its evidence
  - no: health from Grafana stays off; the code waits, ready
  - later: the entry stays in the queue; the items still merge into master
  - refs: `README.md` (Health from observability)

## Done

- **GH-1** `health-finds-grafana-folder-by-name`: every watched project whose alert rules live in Grafana shows its health, found by rules file or repository name; archived in `archive/2026-12-01-health-finds-grafana-folder-by-name/`
- **GH-2** `health-folder-set-per-project`: an admin sets, clears or turns off the Grafana folder a project's health is read from, on its Settings; archived in `archive/2026-12-01-health-folder-set-per-project/`
- **GH-4** `project-errors-from-logs`: the Production tab and the MCP answers show each project's ERROR/FATAL log records of the last 24 hours with a link to Grafana Explore; archived in `archive/2026-12-01-project-errors-from-logs/`

## Decisions (auto)

- Roadmap mode → a new main roadmap from feedback F-1 (no `roadmap.md` existed; the only queued roadmap,
  roadmap-later, holds owner entries only).
- Baseline probes → run in this thread by reading the adapter, views, MCP answers, deploy files, six watched
  repositories' trees and Grafana's folders, rules and log labels; not confirmed with the owner (autonomous).
- Optimising for → everything ready before the token (the owner's words: "prepare the whole base … I will generate the
  token tomorrow").
- Mapping a repository to Grafana → known rules file paths, then the kebab-case name, then a per-project setting
  (GH-2); the name convention held for all six projects with rules, so GH-2 is an override, not a prerequisite.
- Errors and logs → an error count per project (GH-4), never a broken reason: the projects' own error-series alert
  rules already decide health, so a second threshold in COCKPIT would disagree with them.
- Token → one Grafana service account with the Viewer role for both the rules API and the logs query, one secret.
- Owner entry → under GH-1, the first item it makes visible; no item waits for it to merge.
