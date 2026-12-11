# Plan review: generic-names-in-repository

Verdict: approved (auto).

## Findings
1. Warning: a token check over all tracked files could hit binary files and the lockfile. Fix: read only files
   without a NUL byte in their first 8 KB and skip `package-lock.json` (registry names only). Applied to the plan's
   test design.
2. Suggestion: the failure message must not print the matched token, or a CI log would carry it. Fix: report
   `file:line` only. Already in Done when.
3. Suggestion: the Polish dictionaries use the common word that one project is named after. Fix: match that one
   case-sensitively (upper-case spelling only). Already in change.md Decisions.
