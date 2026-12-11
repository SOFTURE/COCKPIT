# Plan review: prod-stack-least-privilege

Verdict: approved, two findings applied.

- Warning (applied): the package keeps app and worker writable; making them read-only goes beyond it, so the dry run
  must prove the write paths (Next cache, `/tmp`, the worker's health file) instead of trusting the config. Step
  added to the dry run.
- Warning (applied): Dependabot's docker-compose updater would offer `postgres:17`, which needs a dump and restore of
  the volume; the entry ignores Postgres majors.
- Checked: the 0.7.15 pin `postgres:16.16` is not older than production's `postgres:16` (pulled three weeks ago, a
  16.x minor), so no on-disk downgrade; a minor move inside a major keeps the data format.
- Checked: deploy.sh's `compose exec` ops scripts (create-account, grant-role) only read the image and talk to the
  database; the dry run runs create-account against the read-only app.
