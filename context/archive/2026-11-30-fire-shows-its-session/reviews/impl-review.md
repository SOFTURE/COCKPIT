# Implementation review: fire-shows-its-session

Verdict: approve.

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Warning | Drift from plan: item rows do not show their promotion's fires. | Accept, recorded under Decisions (auto) in plan.md: the shared row layout (CT-25) keeps state and control on one line; the item's fires are on the Routines tab. |
| 2 | Suggestion | `readBoundedText` returns `""` for a body-less success; the fire stays `sent` with no session, as the tests expect. | No change. |
| 3 | Suggestion | The session URL is shown as an external link with `rel="noreferrer"`; only `https:` URLs up to 500 characters are stored (zod at the boundary and a DB CHECK). | No change. |

Checked: the token never reaches the answer path or a log (the log names the session id only, test asserts no URL in the
logs); a refusal's body is still drained unread; the migration is forward-only with a rollback line; old fires read
`session_url` null and show no link; user-facing words go through `messages/{en,pl}.ts`; no non-English text in code.
