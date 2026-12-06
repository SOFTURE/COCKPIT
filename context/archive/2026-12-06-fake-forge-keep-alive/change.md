---
change_id: fake-forge-keep-alive
title: "e2e: the fake forge keeps idle keep-alive connections open (#290)"
status: archived
roadmap_item: null
branch: claude/project-thread-34nw9p
created: 2026-12-06
updated: 2026-12-06
archived_at: 2026-12-06
---

## Intent
`e2e/actions-workflow-run.spec.ts` and every other spec that calls the fake forge's control endpoints through
Playwright's `request` context pass on every run: a call sent on a reused keep-alive connection never ends in
ECONNRESET (SOFTURE/COCKPIT#290).

## Context
- #290: run 47628048848 failed once in "the scan shows each dispatch's run" on the second `request.post` to
  `/__runs/example-org/relay-app/7000`, about 5 s after the first, with `socket hang up (ECONNRESET)`.
- The fake forge (`e2e/fake-forge.ts`) used `http.createServer` with Node's default `keepAliveTimeout` of 5 s.

## Constraints
- No retry, no raised test timeout, no skipped test (AGENTS.md, e2e lint).
- Untouched: #214 and #288 (the COCKPIT command routine carries them).
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the cause is reproduced (research.md) and the fix is the issue's own expected outcome.

## Decisions (auto)
- `keepAliveTimeout = 0` (never close an idle socket from the server) instead of `Connection: close` on the control
  endpoints: it covers every route the specs call, the race cannot come back with a longer test, and the fake forge
  lives for one e2e run only.

## Summary
The fake forge's servers come from `e2e/fake-forge-server.ts` `createFakeForgeServer`, which turns Node's idle
keep-alive timeout off, so a spec's `request` call on a reused connection is never written onto a socket the server
is closing. `tests/e2e/fake-forge-server.test.ts` reproduces the race on a raw socket (fails with the old 5 s timeout).

## Done
#290 closed by this change's pull request; no owner step, no release.
