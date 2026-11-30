# Plan review: broadcast-origin-shown

Verdict: approve (auto).

## Findings
1. Warning, migration number: PR #176 also adds `0013`. The second to merge renumbers to `0014` and its migration
   test's file name. Accepted, noted in change.md.
2. Warning, NOT NULL on production rows: the default fills existing rows inside the ALTER, then is dropped; the
   migration test rolls back, inserts old rows and reruns the file. Accepted.
3. Warning, shared e2e database: the seeded MCP broadcast must not break other broadcast tests; every assertion on the
   Sent list filters by its own title, and the panel row's "no badge" check is row-scoped. Accepted.
4. Suggestion, client name only on MCP rows: a database CHECK, not only code. Accepted (conventions: invariants as
   constraints).

## Decisions (auto)
- No separate phase for the view: the change is one thin vertical slice.
