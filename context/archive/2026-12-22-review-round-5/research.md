# Research: review-round-5

| # | Important finding | Where |
| --- | --- | --- |
| 1 | A Later or No to a release word is a dead end: the entry stays, COCKPIT takes no other answer | `src/state/kept-entries.ts`, `src/inbox/`, `src/decisions/`, `src/forge/issues.ts` |
| 2 | The step an answer leaves for the owner shows as already answered | `src/inbox/build-inbox.ts` |
| 3 | A fork's pull request can count as the main branch's CI, doctor or quality review | `src/forge/runs.ts`, `src/adapters/deploy/read-deploy.ts` |
| 4 | The release drift flag names rows that merged after the release | `src/drift/find-context-drift.ts`, `src/forge/releases.ts` |
| 5 | A site with a page of preview deployments leaves Deploys | `src/adapters/deploy/read-platform-deploys.ts` |
| 6 | Over MCP a workflow run that failed reads as dispatched | `src/mcp/broadcast-reads.ts` |
| 7 | No test fails when an answer no longer wakes the project | `tests/decisions/answer-entry.test.ts` |

Minor, fixed here: dropped items counted as open work; wrapped owner checks cut; project settings kept after another
admin's change; the forge's secondary rate limit read as a missing permission; two texts of the MCP tools; tests of the two
minute jobs; two tests that measured the clock; README and CHANGELOG.
