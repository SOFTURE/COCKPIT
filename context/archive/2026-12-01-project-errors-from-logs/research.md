# Research: project-errors-from-logs

## How it works today
- The scan (`src/scan/scan-projects.ts`) runs the adapters `src/jobs/handlers.ts` lists, one after another for each
  project, in list order: observability, deploy, packages. Each read is stored per project and adapter
  (`modules/adapters/reads.ts`); `unknown` carries a reason code.
- The observability adapter (`read-health.ts`) resolves the project's Grafana folder (GH-1: rules file at a known path,
  else the kebab-case repository name, only when Grafana holds rules in it) and stores `origin` with the folder title
  and the alert list link built from `GRAFANA_URL` (only the worker has it). The resolved folder uid is not kept.
- `stopAfterUnreachable` wraps fetch so an unreachable Grafana is asked once per scan (NFR-2).
- The Production tab (`page.tsx`) shows `HealthDetails` and `DeployDetails`; it exists when either reports.
  `HealthDetails` already renders a `DetailTable` with the "Source" row.
- The MCP answers (`src/mcp/answers.ts`, GH-3) map the overview row, which carries `health` from `getHealthView`.
- `DetailRow` of `@softure-ai/theme-notion` has no tone (SOFTURE/AI#1577 is open); a `ResultBadge` inside the row's
  value carries a tone today and is the shared component for a result with a tone.
- Deploy: `docker/prod/docker-compose.yml` passes `GRAFANA_URL`/`GRAFANA_TOKEN` to the worker only; variables reach
  `.env.prod` through `app-vars`; `scripts/deploy-dry-run.sh` checks the worker has them and the app has not;
  `tests/deploy/production-stack.test.ts` lists the optional names.
- e2e: a fake Grafana in `e2e/fake-forge.ts` under `/grafana`; `playwright.config.ts` passes `GRAFANA_URL`/`TOKEN`.

## Answers to the unknowns
- Query: one instant query per project through `POST /api/ds/query` with body
  `{"queries":[{"refId":"A","datasource":{"uid":<uid>},"expr":<expr>,"queryType":"instant","instant":true}],"from":"now-24h","to":"now"}`,
  expression `sum(count_over_time({service_namespace="<key>"} | severity_text=~"(?i)error|fatal" [24h]))`, the same
  selector and filter as the projects' own error rules. `sum` folds every stream into one series; no matching record
  answers no frame (or an empty one), which is 0. One call per project per scan (12 per 30 min) fits NFR-2; the
  unreachable stop is shared with the health read.
- Answer: `results.A.frames[].data.values` holds the time column then the value column; a query error is
  `results.A.error` (HTTP 200 or 400). 401/403 refused; 5xx, 429 or no answer unavailable; another 4xx (unknown data
  source, bad query) or `results.A.error` a failed query; anything else an invalid answer.
- Explore link: `<GRAFANA_URL>/explore?schemaVersion=1&orgId=1&panes=<JSON>` with one pane
  `{"a":{"datasource":<uid>,"queries":[{"refId":"A","expr":<records selector>,"datasource":{"type":"loki","uid":<uid>}}],"range":{"from":"now-24h","to":"now"}}}`,
  URL-encoded. The link shows the records themselves (`{service_namespace="<key>"} | severity_text=~…`), not the count.
- The project's key: the folder uid the health read resolved in the same scan (GH-2's setting flows through the same
  resolution). A project without a resolved folder (no health source, health unknown) reads nothing: COCKPIT cannot
  tell its namespace, and a "0" for a project outside Grafana would mislead.

## Risks
- Query cost on a large log volume: one instant count per project per scan; Loki answers it from its index chunks.
- The adapters' order becomes significant (logs after observability); a test pins it.

## Modules
`@softure-ai/core` `requestJson` covers the call; nothing new from SOFTURE packages.
