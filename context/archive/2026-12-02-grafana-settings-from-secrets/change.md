---
change_id: grafana-settings-from-secrets
title: "Grafana settings stored as secrets reach the worker"
status: archived
roadmap_item: null
branch: claude/project-thread-4fors0
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02
---

## Intent
`GRAFANA_URL` and `GRAFANA_LOGS_DATASOURCE_UID` reach `.env.prod` and the worker whether the production environment
stores them as variables or as secrets.

## Context
The deploy step renders only the names in `secret-names` from secrets; `GRAFANA_URL` and
`GRAFANA_LOGS_DATASOURCE_UID` came only through `app-vars` (variables). The production environment holds both as
secrets, so the worker's health read (FR-16) would start without a Grafana URL. `OTEL_EXPORTER_OTLP_ENDPOINT` and
`APP_LOCALE` had the same gap and are already passed as secrets too (a variable of the same name wins, `app-vars`
renders over a secret).

## Constraints
- A variable of the same name still wins over the secret.
- The `deploy-dry-run` worker-only check stays green: the app never gets the Grafana settings.
- No release, tag or deploy: the fix rides the next release the owner orders.

## Notes
- Research skipped: the gap and its fix are the existing pattern for `OTEL_EXPORTER_OTLP_ENDPOINT` and `APP_LOCALE`
  in `.github/workflows/deploy.yml`, guarded by `tests/deploy/production-stack.test.ts`.
- Frame skipped: the outcome is fixed (the values are stored as secrets and stay so).

## Decisions (auto)
- Both names join `secret-names` and the deploy step's `env` as optional secrets; the compose file is unchanged
  (both are already optional, worker-only, `${NAME:-}`).
- Archived 2026-12-02: the deploy step reads both Grafana settings from secrets too; a variable still wins.

## Done
`GRAFANA_URL` and `GRAFANA_LOGS_DATASOURCE_UID` are passed to the deploy step as optional secrets, so values stored as
secrets reach `.env.prod` and the worker; the guard test was seen red first. Rides the next release; no owner step.
