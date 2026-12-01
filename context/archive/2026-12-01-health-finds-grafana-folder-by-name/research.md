# Research: health-finds-grafana-folder-by-name

## How it works today
- `readHealth` (`src/adapters/observability/read-health.ts`) reads only `ops/grafana/rules.json` from the forge; a
  404 returns `absent` before Grafana is asked. A found file is parsed with `parseGrafanaRulesFile`
  (`@softure-ai/observability/node`); its `folder.uid` filters `GET /api/prometheus/grafana/api/v1/rules?folder_uid=`.
- `getGrafanaRuleStates` (`grafana-rules.ts`) flattens the groups into rule states; it drops the group's `file`
  field, which is the folder title in Grafana's Prometheus-compatible answer.
- `belongsToProject` keeps a rule when its uid is in the file or its folder uid matches.
- The stored value (`project-health.ts`) is `healthy {rules}` or `unhealthy {firing}`; nothing says where it came from.
- `createObservabilityAdapter` wraps fetch with the unreachable stop (NFR-2). Only the worker has `GRAFANA_URL`
  (`docker/prod/docker-compose.yml`), so a link to Grafana must be built in the scan and stored with the read.
- The Production tab renders `HealthDetails` (`health-chip.tsx`) from `loadProjectHealth`; the overview uses
  `getHealthView` through `build-overview.ts`.
- e2e: `e2e/health.spec.ts` with four fake repositories (`e2e/fake-forge.ts`) and a fake Grafana under `/grafana`
  that filters by `folder_uid`.

## Answers to the unknowns
- Folder filter for a missing folder: Grafana 11.4+ answers an empty `groups` list; earlier versions ignore the
  filter. COCKPIT keeps filtering on its side by folder uid, so both behave the same: no rule in the folder means
  "no folder" for the name fallback and `rules_not_applied` for a file.
- Alert list URL: the Grafana docs ("View alert rules", search syntax) list the `namespace:` filter, which matches the
  folder. Link: `<GRAFANA_URL>/alerting/list?search=namespace:<title>`, the title quoted when it has a space.
- Stored reads written before this change have no source: the value schema makes it optional and the Source row is
  left out until the next scan (30 min).

## Risks
- Every watched project without a file now costs up to three forge file reads and one Grafana call per scan
  (12 projects: 36 contents reads per 30 min), well inside the forge limits.
- A folder found by name may belong to another app: the Source row says "by name"; GH-2 overrides it.

## Modules
`@softure-ai/observability` already parses the rules file; nothing new is needed from SOFTURE packages.
