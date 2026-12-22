# Research: review-round-6

| # | Important finding | Where |
| --- | --- | --- |
| 1 | After a refused send, Broadcast and Run workflow send to projects the member had cleared: React resets the form and the checkboxes follow | `src/broadcast/broadcast-form.tsx`, `src/workflow-run/workflow-run-form.tsx` |
| 2 | On a busy main branch the last quality review reads as none, and a red `ci` run can leave the page | `src/forge/runs.ts` |
| 3 | A step an answer leaves in the same section shows as done once the answer's issue is closed | `src/inbox/build-inbox.ts` |
| 4 | No test fails when the inbox, MCP or a scheduled task stops handing the wake-up over | `src/mcp/`, `src/decisions/answer-entry.ts`, `src/broadcast/send-broadcast.ts` |

Minor, fixed here: a refused "Add routine" cleared the form; the health switch dropped a folder typed but not saved;
`roadmap-sync` counted as CI; wrapped checks that start with emphasis were cut; a cell ending in a code span lost a
backtick; the meaning of No on a release word; the settle text for a step that gates a release; missing tests for a fork's
deploy run and for a put-off row; the documentation of `SCAN_INTERVAL_MINUTES=off`; stale comments.
