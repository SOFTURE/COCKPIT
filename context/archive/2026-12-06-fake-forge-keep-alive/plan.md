# Plan: fake-forge-keep-alive

## Approach
Create the fake forge's servers through one small factory, `e2e/fake-forge-server.ts` `createFakeForgeServer`,
that turns Node's idle keep-alive timeout off. A vitest test reproduces the race on a raw socket.

## Decisions (auto)
- See change.md `## Decisions (auto)`.
- The test lives in `tests/e2e/` (vitest includes `tests/**`) and drives a raw `net` socket, because a pooled HTTP
  agent drops a server-closed socket and would hide the race.

## Phase 1: Keep idle connections open (TDD)
- Files: `e2e/fake-forge-server.ts` (new), `e2e/fake-forge.ts` (use it), `tests/e2e/fake-forge-server.test.ts` (new).
- Done when: the test fails with the old 5 s timeout and passes with the fix; gates green; the full e2e suite passes
  locally under `--workers=4`; the pull request's CI is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Keep idle connections open

#### Automated
- [x] 1.1 `tests/e2e/fake-forge-server.test.ts` fails with `keepAliveTimeout` 5 000 ms and passes with the fix: 2 failed ("the fake forge closed the connection", `Keep-Alive` hint sent) before, 2 passed after — bc66dda
- [x] 1.2 typecheck, lint and unit tests pass: `npm test` 1689 passed (214 files) — bc66dda
- [x] 1.3 `e2e/actions-workflow-run.spec.ts` and the full e2e suite pass locally under `--workers=4`: spec 7 passed; full suite 213 passed, 1 skipped by design, 0 failed (5.9 min) — bc66dda
