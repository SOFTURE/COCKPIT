---
change_id: production-version-from-cut-releases
title: "The deploys page names the version in production for a release cut by the release workflow"
status: archived
roadmap_item: null
branch: claude/project-thread-s324za
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
A project whose releases are cut by `release.yml` (`deploy-cut-release.yml`) shows the tag running in production on
the deploys page and the project page, and the required secrets added since that tag, instead of "version in
production unknown".

## Context
Reported by the owner in chat: this repository's own row reads "version in production unknown" and "the required
secrets could not be compared with the version in production", though v2026.11.30-2 deployed successfully
(run 46499774212).

The deploy adapter (`src/adapters/deploy/read-deploy.ts`) takes production from two sources:
1. the `## Deployments` rows `deploy-report.yml` writes into a release body;
2. a passed deploy run whose `event` is `release`, on its tag (`head_branch`).

Neither holds for a cut release:
- `deploy-cut-release.yml` creates the release with `GITHUB_TOKEN`, which fires no `release: published`; it starts
  `deploy.yml` with `workflow_dispatch` on the tag. Every deploy of this app since the first cut release has
  `event: workflow_dispatch`, `head_branch: <tag>`; the adapter ignores dispatched runs.
- The app's `deploy.yml`, written by `softure-deploy init`, has no `report` job, so no release body carries a
  Deployments section. The init template lacks the job the package README and `examples/deploy.yml` describe:
  filed as SOFTURE/AI#1569.

The secrets comparison (`read-waiting.ts`) reads the compose file at the production tag, so it follows once the tag
is known.

## Constraints
- COCKPIT stays read-only toward watched repositories: the fix is in how runs are read.
- A dispatched run on a branch is never taken for a version (a redeploy started from the default branch names the
  branch, not the tag).
- No release, tag or deploy: the deploys page shows the fix once the owner deploys it.

## Notes
- Research skipped: the forge's own answers (deploy runs and release bodies of this repository) and the two adapter
  files are the whole investigation, recorded under Context.
- Frame skipped: the observation and its cause are both shown by the forge's data.

## Decisions (auto)
- A dispatched run's ref counts as the deployed version only when it equals one of the release tags the adapter
  already reads (the newest 20). A tag outside that page stays unknown, as before.
- The app's `deploy.yml` gets the `report` job of `examples/deploy.yml`, pinned to the same SOFTURE/AI commit as the
  other `uses:` lines, so later deploys also record their verify result and failed step.

## Done
The adapter reads the version from a passed run dispatched on a release tag; the deploy workflow writes the release
report. Shows on the next deploy (the owner's word). SOFTURE/AI#1569 filed for the init template.
