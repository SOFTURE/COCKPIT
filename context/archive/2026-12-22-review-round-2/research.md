# Research: review-round-2

| # | Important finding | Where |
| --- | --- | --- |
| 1 | An answer whose request is gone without an issue shows as sending for good (made likelier by round 1) | `src/inbox/build-inbox.ts` |
| 2 | A roadmap with many goal lines is read again from each of them, in quadratic memory | `src/roadmap/parse-roadmap.ts` |
| 3 | Six more parsers of repository text take quadratic time; round 1's test missed them | `src/roadmap/`, `src/adapters/deploy/`, `src/doctor/` |
| 4 | A very large workflow file takes the YAML parser minutes on the app's event loop | `src/forge/workflow-definition.ts` |

Minor, fixed here: a lone carriage return left the quote; a session URL its column refuses; a workflow input named like
an object member; a sent run whose broadcast was deleted; another member's task id; words for "off" in
`MCP_ALLOW_WRITES`; links leaving their repository; versions that cannot be compared shown as current; an action export
the role test did not read. Tests now also pin the guards of adopting an issue, a claimed
run's record, the scan's retry, two routes' session checks and every store of repository data.
