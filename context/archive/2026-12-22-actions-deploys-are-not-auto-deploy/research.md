# Research: actions-deploys-are-not-auto-deploy

- `src/adapters/deploy/read-deploy.ts` reads the runs of `deploy.yml`; without them `readWithoutWorkflow` sets
  `autoDeploy: true` for any production deployment `read-platform-deploys.ts` finds, whoever wrote it.
- GitHub writes a deployment for each job with `environment:`; its `creator.login` is `github-actions[bot]`, its `ref` is
  the tag or branch of the run and its status links to the run (read on this repository, 2026-12-22).
- The affected project deploys on release tags, and three more of its workflows declare `environment: production` only for
  secrets, on the main branch. They write deployments too, so the newest one is not always a deploy.
- Of the 12 watched projects two are marked auto-deployed: the affected one, and one that Vercel does deploy (right).
- `src/state/release-status.ts` treats a project with `platform` as released once published; without it the release must
  run in production, so the version must be the tag, not a short commit.
- The request budget (NFR-2) has room for one such project among 30: it reads the releases, a status and the compose file.
