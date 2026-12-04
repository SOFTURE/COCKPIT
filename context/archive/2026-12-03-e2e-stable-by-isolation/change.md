---
change_id: e2e-stable-by-isolation
title: "The e2e suite is stable by construction: one app server and database per worker, no background scan, server actions settled before navigation"
status: archived
archived_at: 2026-12-03
roadmap_item: null
branch: claude/project-thread-yp0dur
created: 2026-12-03
updated: 2026-12-03
---

## Intent
The owner asked for the e2e suite to be stabilised once and for all instead of test by test: flaky e2e runs keep
blocking merges. Remove the race classes at their root, guard against their return with lint rules, and prove the
result with stress runs before and after.

## Context
Failures of the last days (CI runs on master and pull requests, 2026-12-01..03), each fixed one off:
- shared state between parallel workers: another spec's scan wrote forge reads a test relied on (plan-send #263,
  run 47010289285), another spec's scan end refreshed the page under a dialog (answer.spec, run 46938596272), list
  order read while other specs changed the shared lists (grouped-projects, runs 46730388963/46730488137/46732054938);
- an action not awaited before the next navigation: log out then `goto` (settings.spec, run 46949318143), a group's
  delete then `goto` (grouped-projects, run 47066586804; PR #271 adds `confirmAndWait` for dialogs);
- load: every spec's Scan now scans all ~80 projects of the shared database, so tests stretch past the 30 s budget
  under 4 workers (project-history, polish run 46914172635; project-groups run 47001516611);
- an extra refresh request counted by scan-status-navigation (run 46742406988).
The CI e2e job runs the whole suite twice (2 and 4 workers, ~9.5 + 11 min) only to catch races between specs that
share one database.

## Constraints
- No retries, no longer timeouts, no sleeps as fixes (owner rule "ultra stable").
- The asserted behaviour of every spec stays.
- The `polish`, `slow-list`, `slow-workflows` and `refresh` projects keep their own servers.
- Generic gaps in `@softure-ai/testing` / `@softure-ai/config` go to SOFTURE/AI as issues, no local copy of a package.

## Notes
- frame skipped: the failure classes are read from the CI logs listed above; the owner asked for exactly this fix.
- Package gaps filed: SOFTURE/AI#1639 (eslint fixtures rule misses @softure-ai/testing/playwright), SOFTURE/AI#1640
  (worker-isolated server and settled actions belong in @softure-ai/testing), SOFTURE/AI#1642 (on-demand schedule).
- Archived 2026-12-03: the e2e suite runs each Playwright worker on its own server and database with no background scan and settled server actions, guarded by lint rules; 12 of 13 full stress runs green after (the one red fixed), CI runs it once with 4 workers.

## Decisions (auto)
- Isolation per worker (own `next start` and PGlite database per Playwright worker) instead of auditing every spec
  for shared-database assumptions: it removes the whole class, and each worker scans only its own projects.
- The regular scan can be switched off (`SCAN_INTERVAL_MINUTES=off`); the e2e servers use it, so no scan starts that
  no test asked for. Scan now needs a schedule (`runScheduleNow` refuses a queue without one, `jobs.not_a_schedule`)
  and @softure-ai/jobs has no schedule without periods, so `off` keeps the longest period (`7d`): one run when the
  server starts (empty database) and one each Thursday 00:00 UTC (SOFTURE/AI#1642 asks for an on-demand schedule).
- Repeating specs in one run (`--repeat-each`) is not a valid stress check here: the fake forge keeps its issues,
  dispatches and runs across repeats, so the second repeat sees the first one's data. Stress is full runs instead.
- The CI e2e job runs the suite once with 4 workers: the second run existed only for shared-database races.
