# Research: retry-only-watched

- `src/broadcast/send-broadcast.ts` `retryBroadcastSend`: the one rule behind the panel's action
  (`app/(app)/broadcast/actions.ts`, used by Broadcast and Actions) and the MCP tool (`src/mcp/retry-as-account.ts`).
  It reads the watched list only for the default branch and goes on without the project; a failed read is ignored too.
- `src/broadcast/dispatch-workflow.ts` asks the forge for the default branch when it is null. Only a retry of an
  unwatched project passes null, so this path has no caller left after the change.
- `src/routines/wake-issue.ts` `retryIssueWakeByNumber`: the rule behind every Retry of an issue's fires. The project
  page and a roadmap page answer 404 for an unwatched project and the inbox builds its rows from watched projects;
  only a broadcast's page still shows the button for one.
- `src/broadcast/build-broadcast-view.ts` feeds the pages and `get_broadcast`; it does not know which projects are
  watched. `findReads` is not that list: a project watched a moment ago has no read yet. `findRepositories` is.
- `broadcast.project_not_watched` speaks of "a picked project", which a retry does not have: a code of its own.
- SOFTURE modules: none covers this; the row uses theme-notion's `ListEntry` already.
- Open questions: none.
