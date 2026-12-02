# Plan: grafana-settings-from-secrets

## Approach
Pass `GRAFANA_URL` and `GRAFANA_LOGS_DATASOURCE_UID` to the deploy step as optional secrets, the same way as
`OTEL_EXPORTER_OTLP_ENDPOINT` and `APP_LOCALE`; `app-vars` keeps a variable of the same name winning.

## Phase 1: Read the Grafana settings from secrets

- Files: `tests/deploy/production-stack.test.ts`, `.github/workflows/deploy.yml`.
- Mode: TDD. The guard first expects both names in `secret-names` and as `${{ secrets.NAME }}` in the step's `env`
  (red), then the workflow changes (green).
- Done when: the guard is green, typecheck, lint and test are green, `scripts/deploy-dry-run.sh` still passes in CI
  (worker gets the settings, the app does not), and every CI job on the pull request is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Read the Grafana settings from secrets

#### Automated
- [x] 1.1 Guard `tests/deploy/production-stack.test.ts` red before the workflow change (2 failed), green after (24/24)
- [x] 1.2 Gates green: typecheck, lint, test (189 files, 1390 tests)
