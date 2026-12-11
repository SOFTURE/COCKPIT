# Implementation review: prod-stack-least-privilege

Verdict: approved, one finding fixed during the run.

- Fixed (Critical, found by the pre-push suite): `tests/deploy/production-stack.test.ts` requires the SOFTURE/AI
  workflow pins to match the locked deploy version and asserted the old floating helper image lines. The workflows
  now call `deploy@0.7.15` (`34967a8`; `git diff` of `deploy-app.yml`, `deploy-report.yml`, `deploy-cut-release.yml`
  and `actions/deploy` between 0.7.13 and 0.7.15 shows only action SHA pins and the CLI default), and the test
  asserts the pinned helper image sources.
- Plan drift: none beyond that fix. Compose keeps COCKPIT's env, edge network, unpublished Postgres port and
  compose-exec backups; only the hardening and the Postgres pin moved in.
- Read-only app and worker: proven, not assumed. The dry run inspects each container, writes to the app's
  `/tmp` and `/app/.next/cache`, the worker's `/tmp`, and fails if `/app` accepts a write; create-account runs
  against the read-only app; the worker's health check (its file in `/tmp`) passes under `up --wait`.
- Tests: the new hardening test fails on master's files (5 of 6) and passes after; the unit suite is 1799 green.
- Security: no secret, no new write path; Dependabot ignores Postgres majors (a major needs a dump and restore).
- Owner step: none beyond the next release's deploy; the post-deploy check (containers healthy, build route,
  worker jobs, migrate exit 0) is a run check of that release.
