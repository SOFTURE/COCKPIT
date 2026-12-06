# Research: e2e-sign-in-under-load

## The cause and where it is fixed
- `submitLogin` in `@softure-ai/testing` 0.8.1 (`dist/playwright/auth.js`), the version master uses since
  `9e20157`, awaits the login request's end (`watchRequestEnds(...).waitForEnd(...)`) before it checks
  `form button[aria-busy]`. The landing page's streamed render now counts against the test timeout, and the 5 s
  expect timeout covers only React's commit of the action's render. This is the fix SOFTURE/AI#1554 asked for
  (closed), shipped in 0.6.1/0.6.2 and adopted here by `bump-softure-packages-2026-12-01`
  (`context/archive/2026-12-01-bump-softure-packages-2026-12-01/change.md`).
- The header's scan refresh is not part of it: the login form lives on `/login`, outside the `app/(app)` layout that
  mounts `RefreshControl` (#187, comment of 2026-11-30).
- Since `bf99120` (2026-12-03) each `chromium` worker runs its own `next start` on its own database with no scheduled
  scan, so no other spec's scan loads the server a sign-in waits on.

## Evidence that the flake is gone
- CI: every `ci` run on any branch created since 2026-12-01 that failed or needed a second attempt (47325662766,
  47066586804, 47029456963, 47010289285, 47001516611, 46949318143, 46938596272, 46914172635, 46839544621) was read job by
  job: none failed in `submitLogin` or on a busy sign-in button. The causes were other specs, each handled by its own
  change. The last `submitLogin` failure is run 46479406573 (2026-11-30), before the fix landed.
- Local: the full suite under `--workers=4` passes, and three more full runs with two extra CPU-bound processes
  (see `plan.md` Progress).

## What is left
Nothing in this repository: no code change. The change records the evidence and closes #187.
