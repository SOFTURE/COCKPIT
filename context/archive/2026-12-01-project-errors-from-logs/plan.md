# Plan: project-errors-from-logs

## Approach
1. `src/adapters/observability/project-health.ts`: `origin` gains an optional `folderUid` (the resolved folder);
   `read-health.ts` sets it.
2. `src/adapters/log-errors/read-log-errors.ts` (the folder is not `logs/`, which `.gitignore` ignores):
   `getLogErrorsExpression(namespace)` and `getLogErrorsQueryBody` (the exact query), `getExploreUrl`,
   `queryLogErrors(source, datasourceUid, namespace)` through `POST /api/ds/query`, answers mapped to a count or a
   failure kind (`refused`, `unavailable`, `query_failed`, `invalid_answer`).
3. `src/adapters/log-errors/logs-adapter.ts`: `getLogsDatasourceUid(env)` (the logs read needs it beside `GRAFANA_URL`
   and `GRAFANA_TOKEN`); `createGrafanaAdapters(env)` returns the observability adapter and the logs
   adapter sharing one unreachable-stop fetch and a per-scan map of resolved folder uids: the logs adapter reads only
   a project whose health read resolved a folder in the same scan; otherwise `absent`. Stored value
   `{count, windowHours: 24, exploreUrl}`; unknown reasons `logs_refused`, `logs_unavailable`, `logs_query_failed`,
   `logs_invalid_answer`.
4. `src/adapters/log-errors/log-errors-view.ts`: `getLogErrorsView(reads, key)` → `none` | `counted` | `unknown`.
5. `HealthDetails` takes the log errors view: one more `DetailTable` row "Log errors (24 h)" (`data-detail="log-errors"`)
   with a `ResultBadge` (tone `danger` above zero, `muted` at zero, `muted` "Unknown" with the reason as hint) and
   the link "Show in Grafana". The overview chip and the status never change.
6. Page: load the view, `hasProduction` also when only logs report; `HealthDetails` renders the block when either
   reports. MCP: the overview row carries `logErrors`; the answer gives `logErrors` (`null`, counted with
   `count`, `window: "24h"`, `link`, or unknown with its reason).
7. Deploy: compose passes `GRAFANA_LOGS_DATASOURCE_UID` to the worker; deploy.yml comment names it among the app-vars;
   dry run sets it and checks worker yes, app no; production-stack test lists it; README and `.env.example`.
8. e2e: the fake Grafana answers `POST /grafana/api/ds/query` by namespace (upsilon 12, phi none); the playwright env
   sets the datasource uid; `health.spec.ts` checks "12", the danger tone and the link at 1280 and 390 px.

## Key decisions
- The logs key is the folder uid the health read resolved in the same scan, passed through a per-scan map shared by
  the two adapters `createGrafanaAdapters` builds: no second rules-file search, no contract change, GH-2's setting
  flows through automatically.
- A project without a resolved folder reads nothing (not 0).
- The count lives in the health block (one row), never in the overview chip or the status.
- `DetailRow` has no tone (SOFTURE/AI#1577): the count is a `ResultBadge` inside the row's value, as elsewhere.

## Phase 1: Log errors read, shown and answered
- Files: as change.md's Owns, plus `src/adapters/observability/project-health.ts`, `read-health.ts`,
  `src/overview/build-overview.ts` (the row's `logErrors`), `.env.example`, `playwright.config.ts`, `e2e/fixtures.ts`,
  `e2e/fake-forge.ts`, `tests/support/grafana-fixture.ts`.
- Mode: TDD for the query, the read and the view; view tests after the markup; e2e after.
- Done when: the tests change.md lists pass; gates green; screenshots at 1280 and 390 px, light and dark, inspected;
  PR CI all green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Log errors read, shown and answered

#### Automated
- [x] 1.1 Query body, Explore link and answer mapping (count, zero, no series, refused, unavailable, failed, invalid) — 9f51eaa
- [x] 1.2 Logs adapter: reads only a project with a resolved folder; unset variable reads nothing; unreachable stop shared — 9f51eaa
- [x] 1.3 Production block row "Log errors (24 h)" with tone and link; tab shown when only logs report; copy in both dictionaries — 9f51eaa
- [x] 1.4 MCP `logErrors` in the overview and project answers — 9f51eaa
- [x] 1.5 Deploy: compose, deploy.yml comment, dry run, production-stack test, README, .env.example — 9f51eaa
- [x] 1.6 E2e: a project with 12 errors shows "12" and the link; one with none shows 0 without danger — 9f51eaa
- [x] 1.7 Gates green: typecheck, lint, unit, e2e — 9f51eaa (verified by agent: unit 1367/1367, lint, typecheck; e2e health, mcp and project-page specs 21/21 locally; full e2e in PR CI)

#### Manual
- [x] 1.8 Screenshots at 1280 and 390 px, light and dark, inspected — 9f51eaa (verified by agent: cockpit/evidence/project-errors-from-logs/01-log-errors-after at 1280/390 light/dark)
