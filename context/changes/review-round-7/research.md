# Research: review-round-7

| # | Important finding | Where |
| --- | --- | --- |
| 1 | Without the Checks permission a failing doctor in its own workflow can read as "no doctor job" | `src/doctor/read-doctor.ts` |
| 2 | Over MCP and the CLI an entry comes without the steps and without what each answer starts | `src/mcp/answers.ts`, `cli/answer-schemas.ts` |

Minor, fixed here: a failed read of the last merged pull request's CI read as "no CI"; a run that never started hid the
result before it; "merged since" counted issue numbers of branch commits; the answer issue did not mention the item's
row; `ROUTINE_TOKEN_SECRET` missing from the README table; tests of what No does to a release word and of the wake-up of a
scheduled task.

Minor, left: a recurring step with the same text in a later roadmap reads as answered; a cleared workflow input runs with
its default; `send_broadcast` with a used `requestId` and another text keeps the first text; MCP leaves out drift and wake
state; no fire check for `send_broadcast` and `promote_roadmap`; one scan branch without a storage failure test; the
"Next step" section of `AGENTS.md`.
