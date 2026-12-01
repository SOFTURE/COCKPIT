---
change_id: project-errors-from-logs
title: "Errors from the project's logs"
status: archived
roadmap_item: GH-4
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
with the optional variable `GRAFANA_LOGS_DATASOURCE_UID` set, the scan asks Grafana once per project (through `POST /api/ds/query` with the same token) for the number of log records with severity ERROR or FATAL in the last 24 hours whose `service_namespace` is the project's key (the folder UID GH-1 resolved, or GH-2's setting), and stores it as a second adapter read (`logs`). The project page's Production block shows "Log errors (24 h)" with the count and a link to Grafana Explore with that query; the MCP project answer carries `logErrors` (count, window, link). The count never makes a project broken: firing alert rules stay the one health signal (the projects' own "error series" rules already turn a burst of errors into an alert). A failed query shows unknown with its reason and the scan continues. Unset variable, nothing is read or shown. The deploy passes the variable to the worker; README and the dry run list it.

## Context
The roadmap item (grafana-health), verbatim:

### GH-4: Errors from the project's logs
- **Change ID:** `project-errors-from-logs`
- **Status:** ready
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
- **Input:** context/changes/project-errors-from-logs/change.md

Owner input (2026-12-01, translated): "I did not know we were building this feature. Check whether we have it
covered. If we do, prepare the whole base to connect it with the project, and I will generate the token tomorrow."
The coordinator's brief: errors, alerts and logs per watched project, read with `GRAFANA_TOKEN`; this reverses the
owner's "no" on CMP-21 (#220).

Findings of the roadmap run (2026-12-01, master 64d1617):
- The owner asked for errors, alerts and logs per watched project. Grafana holds the projects' logs in a Loki data
  source; the `service_namespace` label of the six projects with rules equals the repository name in kebab case.
- The projects' own "error series" alert rules count `{service_namespace="<key>"} | severity_text=~"(?i)error|fatal"`
  over 15 minutes; this item counts the same records over 24 hours for display only.
- The data source UID is runtime configuration (`GRAFANA_LOGS_DATASOURCE_UID`), never committed.

## Constraints
- Owns (estimate): `src/adapters/logs/` (new: `read-log-errors.ts`, `logs-adapter.ts`, `log-errors-view.ts`), `src/jobs/handlers.ts` (the adapter list), `src/adapters/observability/health-chip.tsx` (Production block row), `app/(app)/projects/[owner]/[name]/page.tsx` (load the read; Production tab also when only logs report), `src/mcp/answers.ts` (`logErrors`, after GH-3), `docker/prod/docker-compose.yml`, `.github/workflows/deploy.yml` (comment only: variables come through `app-vars`), `scripts/deploy-dry-run.sh`, `README.md`, `messages/en.ts`, `messages/pl.ts`, `tests/**`, `e2e/**`.
- `messages/en.ts` and `messages/pl.ts` are shared: add keys only inside this item's own block.
- No real names of watched projects, people or hosts in the repository (AGENTS.md, open source).
- Read-only toward Grafana: no write call to it.

## Notes
- `frame` skipped: the roadmap item already settled what to build (the owner asked for errors per project); research found no cheaper path.
- Archived 2026-12-01: the scan counts each project's ERROR/FATAL log records of the last 24 hours in the folder its health read resolved; the Production tab shows the count with a link to Grafana Explore and MCP answers `logErrors`.

## Done
- With `GRAFANA_LOGS_DATASOURCE_UID` set, the Production tab shows "Log errors (24 h)" with the count (danger above zero) and a link to the records in Grafana Explore; `get_overview` and `get_project` answer `logErrors`. Owner step: the variable `GRAFANA_LOGS_DATASOURCE_UID` (step 5 of the GH-1 owner entry).
