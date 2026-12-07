# Plan: forge-write-refusal-log

## Approach
Option 1 of the research. In `client.ts`, a failed write of kind `refused`, `not_found` or `unauthorized` is logged at
debug (`forge write refused`) because a router may still complete it with another token; every other failed write
stays at error there. In `token-router.ts`, a write whose final answer is one of those kinds is logged once at error
(`forge write failed`, method, path, status, kind, token label); the router wraps also a single client, so one token's
refusal is still an error. A write another token completed logs only `forge issue created` / `forge workflow
dispatched`.

## Key decisions
- The router takes an optional logger (default `forge`), like the client.
- The one-client shortcut goes; one client routes through the same code (one extra function call, no extra request).

## Phase 1: Log the write's outcome, not each token's refusal (TDD)
- 1.1 Red tests in `tests/forge/token-router.test.ts`: a write refused by the first token and completed by the second
  leaves no `forge write failed` line; a write every token refuses leaves exactly one; a single token's refusal leaves
  one. Adjust `client-logging.test.ts` (refusal at debug in the client alone, `unavailable` at error) and the
  one-client identity test.
- 1.2 Implement in `client.ts` and `token-router.ts`.
- 1.3 Gates: typecheck, lint, test.
Done when: the new tests fail on master's code and pass with the change; gates green.

## Phase 2: Merge
- 2.1 PR CI green on every job (gates, e2e, deploy-dry-run, cli-package, context-doctor); merge; main CI green.

## Progress
### Phase 1: Log the write's outcome, not each token's refusal
- [x] 1.1 Red tests: 3 failed on master's code (`npx vitest run tests/forge/token-router.test.ts tests/forge/client-logging.test.ts`: the 403-then-success write, the all-refused write's single error, the client's refusal at debug)
- [x] 1.2 Implementation: `client.ts` logs a token's refused write at debug; `token-router.ts` `onWrite` logs the final refusal once at error and wraps a single client too
- [x] 1.3 Gates green: typecheck, lint, test (216 files, 1721 tests)
### Phase 2: Merge
- [x] 2.1 Pull request CI green on every job (gates, e2e, deploy-dry-run, cli-package, context-doctor), checked on the final head before the merge
