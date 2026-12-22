# Research: review-round-1

| # | Finding | Where |
| --- | --- | --- |
| 1 | A broadcast sent again under a stored id is not checked against who sent it and what it is | `src/broadcast/send-broadcast.ts` |
| 2 | Removing a teammate leaves their planned scheduled tasks running; the removal is not atomic | `src/team/members.ts` |
| 3 | Ids and paths from a project's state enter an issue's text unescaped | `src/forge/issues.ts`, the four marker modules |
| 4 | Patterns that take quadratic time on long repository text | `src/roadmap/parse-roadmap.ts`, `src/inbox/`, `src/shell/inline-markdown.tsx`, `src/doctor/parse-failure-codes.ts` |
| 5 | A value `jsonb` refuses fails one project's write and ends the scan for the projects after it | `modules/*/reads.ts`, `modules/overview/facts.ts` |
| 6 | Packages reads "all current" when versions could not be read | `src/adapters/packages/packages-tab-status.ts` |
| 7 | `create-account` refuses a second account, against the README and the Team screen | `scripts/create-account.ts`, `scripts/ops/create-account.ts` |
| 8 | `npm run worker` fails to load outside the image (`server-only` is not installed) | `package.json` |
| 9 | No test fails when an admin's action is opened to every member | `app/**/actions.ts` |

Minor, fixed here: a possible second issue when the forge does not answer the lookup after a lost creation, a broken
address answering 500, a malformed deployment row, a status keyword naming an object property, unused copy, a test that
depended on machine speed, documentation that contradicted the code.
