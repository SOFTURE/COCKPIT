---
change_id: actions-deploys-are-not-auto-deploy
title: "A project released from its own workflow file is not auto-deployed"
status: archived
roadmap_item: null
branch: claude/project-thread-csrv0t
created: 2026-12-22
updated: 2026-12-22
archived_at: 2026-12-22
---

## Intent
A project whose release workflow is not `deploy.yml` is released by hand, so it can become due for a release (issue #385).

## Context
The deploy adapter takes every production deployment on the forge for a hosting platform's, also one GitHub Actions wrote
for a job with `environment: production`, and marks the project auto-deployed.

## Constraints
- Watched repositories are only read; no new forge permission; fixtures are fictional.
- No release and no deploy: the fix waits for the owner's word.

## Notes
- Frame skipped: the cause was confirmed in the code and on the forge.
- Archived 2026-12-22: only a hosting platform or a deploy workflow on a push marks a project auto-deployed.

## Decisions (auto)
- A deployment written by GitHub Actions is handled like a run of the deploy workflow, not like a platform's.
- A project with releases counts only the Actions deployments made on a release tag: other jobs declare the production
  environment just to read its secrets.
- A project without a release keeps its newest Actions deployment as its last deploy, with no version named.

## Done
A project released from its own workflow file becomes due for a release (issue #385). It reaches production with the next
release, on the owner's word.
