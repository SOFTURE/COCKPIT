---
change_id: e2e-sign-in-under-load
title: "e2e: sign-in never stays busy for 5 s under load (#187)"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-odp8xu
created: 2026-12-06
updated: 2026-12-06
archived_at: 2026-12-06
---

## Intent
`submitLogin` (`@softure-ai/testing/playwright`) finishes the sign-in of every e2e spec under `--workers=4`, so
`e2e/overview.spec.ts` (390 px) and every other spec that signs in pass on every run (SOFTURE/COCKPIT#187).

## Context
- The owner's order: cockpit issue SOFTURE/COCKPIT#288 (fix the cause of #187 and #214, each its own change, close
  each issue with the pull request that fixes it, no timeout raised, no test disabled, no release, no deploy).
- #187 (2026-11-30): the busy login button stayed for 5 s after the login POST answered (run 46403451453). The cause
  was found in the issue's own thread: the login action streams the landing page's server render in its body after the
  headers, and `submitLogin` waited only for the headers, then gave the busy button the default 5 s. Filed upstream as
  SOFTURE/AI#1554.

## Constraints
- No local copy of the helper (AGENTS.md: a gap any app would hit is fixed in SOFTURE/AI).
- No retry, no raised timeout, no skipped test.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the cause is named in #187 and its upstream fix is known.

## Summary
The sign-in flake of #187 is gone at its cause: `submitLogin` in `@softure-ai/testing` (SOFTURE/AI#1554, on master
since 2026-12-01) waits for the login request's end before the busy check, and since 2026-12-03 every worker has its
own server. No code change here; four full local runs under `--workers=4` (three with extra CPU load) and the CI history
since the fix show no sign-in failure.

## Done
#187 closed by its evidence; no owner step, no release.
