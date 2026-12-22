# Research: review-round-3

| # | Important finding | Where |
| --- | --- | --- |
| 1 | "Later" on a package-update owner step is a dead end: the project keeps the entry, COCKPIT shows it as done and takes no other answer | `src/inbox/build-inbox.ts`, `src/decisions/answer-entry.ts` |
| 2 | An entry with a very long item id fails the Inbox of every project | `src/inbox/entry-summary.ts` |
| 3 | The Board takes time quadratic in the items of one roadmap | `src/plan/build-plan-board.ts` |

Minor, fixed here: the MCP write switch on unknown values, Grafana state names, a roadmap field of very many labels, the
number of doctor codes taken from a log.
