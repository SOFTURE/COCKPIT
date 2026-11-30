# Plan review: workflow-broadcast-dispatch

Verdict: approve (auto).

## Findings
1. Critical, a resubmitted form takes over failed sends (today's rule for issues); for a dispatch that lost its answer
   that would run the workflow twice. Accepted: a `dispatch_unknown` send is left alone by `sendBroadcast` and only
   the Retry dispatches it; a stale `creating` workflow send becomes `dispatch_unknown`.
2. Warning, the token router moves a 422 on to the next token (it is a `refused`); the next tokens answer 404 and the
   first refusal (the 422) is returned, so the status shown is the repository's own token's. Accepted as is, covered
   by a router test.
3. Warning, `body` becomes nullable: every reader must narrow on `kind` (detail page, MCP reads). Accepted: the stored
   type is a discriminated union so the type check finds each reader.
4. Suggestion, reading every watched project's workflows on each page view of the form costs N calls. Accepted: read
   only when the owner switches to "Run workflow".
5. Suggestion, `return_run_details` may be unknown to an older forge and turn into a 422. Accepted risk: COCKPIT
   targets github.com, where it exists; a 422 names itself on the row.

## Decisions (auto)
- One more write only (the dispatch); no rerun, cancel or file write. No release, tag, publish or deploy.
- User-visible text through `messages/en.ts` and `messages/pl.ts`; theme components and tokens only; fictional fixtures.
