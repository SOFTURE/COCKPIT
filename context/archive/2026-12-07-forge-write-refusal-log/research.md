# Research: forge-write-refusal-log

## How a write runs today
- `src/projects/forge-access.ts` builds one `createForgeClient` per configured token and wraps them in
  `createTokenRouter` (one token: the router returns that client itself).
- `createTokenRouter.createIssue` / `dispatchWorkflow` call `onRepository`: the token that last read the repository
  (or the owner hint) is asked first; an answer of kind `refused`, `not_found` or `unauthorized` moves the call to the
  next token. `unavailable`, `invalid_answer` and `rate_limited` never move on (the forge may have taken the write).
- `createForgeClient.post` and `dispatchWorkflow` log every failed POST at error (`forge write failed`) inside the
  inner client, before the router decides whether to try the next token. Reads already log the router-routable kinds
  at debug for this reason (`QUIET_READ_FAILURES`).

## Cause of the two production errors (#303)
The first token reads the public repository (so the router's pick or owner hint points at it) but may not create
issues there: the forge answers 403 "Resource not accessible by personal access token". The inner client logs
`forge write failed kind=refused status=403`, the router moves on, and the repository owner's token creates the issue
in the same second. Exactly one issue is created: a 403 refusal creates nothing, and the router never re-sends a write
whose answer may have been taken. Not a secondary rate limit (that answer would carry `rate_limited` only when the
budget is 0; here the second token's write succeeded at once), not a duplicate create, not a label or routine wake.
The existing test "writes to a public repository of another owner with that owner's token when the first is refused"
(`tests/forge/token-router.test.ts`) covers the routing, not the log.

## Options
1. Inner client logs router-routable write failures at debug; the router logs the final failure once at error, and
   always wraps (also one token) so a single-token setup still logs its refusal. Recommended.
2. A client option to quiet refusals, set by `forge-access.ts` when there are several tokens: two places must agree.

## Tests touched
`tests/forge/client-logging.test.ts` (a 422 write at error through the client alone), `tests/forge/token-router.test.ts`
(the one-client identity test).
