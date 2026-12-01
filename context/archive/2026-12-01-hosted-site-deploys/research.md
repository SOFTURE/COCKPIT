# Research: hosted-site-deploys

Master ee6d691 (2026-12-01). Research done in the thread itself (no subagents).

## How it works today
- `readDeploy` reads `GET /repos/{o}/{r}/actions/workflows/deploy.yml/runs?per_page=20`; 404 or no runs is `absent`,
  other failures `unknown` (`runs_unreadable`, `runs_invalid`), 429 `rate_limited`. With runs it reads the releases
  (deployment rows in release reports) and `readWaiting` (compare, compose files).
- `DeployState` = `production` (version, at), `last` (result, version, verify, failedStep, url, at), `waiting`.
- The Deploys page lists every project whose view is not `none` (`getDeployRows`); `DeploysList` shows the release
  badge, the production badge, the last deploy time link, then the merged/secrets lines (or "not read yet").
- The Production tab (`DeployDetails`) shows the production card and the last deploy card with deploy → verify badges
  and "Open the run".

## Forge deployments (the new source)
- `GET /repos/{o}/{r}/deployments?per_page=20`: newest first; each has `id`, `sha`, `ref`, `environment`,
  `production_environment` (optional), `creator.login`, `created_at`.
- `GET /repos/{o}/{r}/deployments/{id}/statuses?per_page=1`: newest status first; `state` in `error | failure |
  inactive | in_progress | queued | pending | success`, `environment_url`, `log_url`, `target_url`, `created_at`.
- Platforms name the production environment `Production` (some `Production – <project>`), previews `Preview`.
- A fine-grained token needs `Deployments: read`; without it the forge answers 403 (`refused`).
- The platform deployment that is live: the newest production deployment whose newest status is `success`; a newer
  one that failed or still builds leaves the earlier one live. A rollback made only in the platform's dashboard writes
  nothing to the forge, so it is not seen (documented).

## Answers
- Where the change belongs: COCKPIT (the adapter's fallback source). Skills need nothing: no declaration is needed.
- Budget: one deployments read per project without a deploy workflow, plus at most 5 status reads (newest
  production deployments first, stopping at the first success).
