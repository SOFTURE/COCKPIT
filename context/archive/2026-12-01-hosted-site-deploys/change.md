---
change_id: hosted-site-deploys
title: "Sites deployed by a hosting platform show their deploys"
status: archived
archived_at: 2026-12-01
roadmap_item: null
branch: claude/project-thread-krnq0d
created: 2026-12-01
updated: 2026-12-01
---

## Intent
A watched project that a hosting platform deploys from its repository (a static site or web app built and served by
the platform's git integration, no `.github/workflows/deploy.yml`) shows its deploys like an app deployed by
`softure-deploy`: on the Deploys page and on its page's Production tab, with the deployment that is live in
production (its commit, when it went live, a link to it on the platform), the last production deployment's result,
and the platform's name. The source is the forge's Deployments API, which the platforms' git integrations write
(environment `Production` / `Preview`), read with the token COCKPIT already has (plus `Deployments: read`); no
platform token.

## Context
Asked by the owner in the project chat (2026-12-01): the website projects deploy through a hosting platform's git
integration and do not show on the Deploys tab; COCKPIT should detect which platform deployment is live and list
them there, and the owner asked whether the change belongs to the skills or to COCKPIT.

Findings (2026-12-01, master ee6d691):
- The deploy adapter (`src/adapters/deploy/read-deploy.ts`) reads only the runs of `.github/workflows/deploy.yml` and
  the release reports; a project without that workflow is `absent` and is left out of the Deploys page
  (`deploys-view.ts`) and the Production tab.
- On a watched website repository the platform's bot posts a commit status per push ("Deployment has completed",
  linking the platform deployment) and the platform project's latest deployment has target `production`; platform git
  integrations also create forge deployments (environment `Production`, statuses with `environment_url`/`log_url`).
- Nothing in the skills or `context/state.json` declares how a project deploys, and nothing needs to: the forge's
  deployments are detected per repository. The change belongs to COCKPIT only; no SOFTURE issue.

## Constraints
- Read-only toward watched repositories (NFR-7): only GET reads are added.
- `Deployments: read` joins the token permissions (NFR-5, README); without it a project without a deploy workflow
  stays as today (no deploys shown), never an error.
- Generic: no real project, platform account or site in code, fixtures or tests; fixtures are fictional.
- Layout: no new components; the Deploys row and the Production cards keep their CT-2/CT-19 layout. Platform rows
  replace the release badge with the platform's name and drop the release/secrets lines (a platform deploys every
  push and has no release to compare); the Last deploy card drops the verification step and links "Open the
  deployment".
- Tests: adapter (production picked as the newest successful production deployment, a failed newest deployment over
  an earlier live one, preview deployments ignored, deploy workflow wins, missing permission is absent, rate limit,
  invalid answer, link protocol), view and list/details rendering, e2e on the fake forge at 1280 and 390 px.

## Notes
- frame skipped: the owner named the outcome; research found the forge already holds the data.
- Archived 2026-12-01: sites a hosting platform deploys show the deployment live in production and their last deployment on the Deploys page and the Production tab, from the forge deployments.
