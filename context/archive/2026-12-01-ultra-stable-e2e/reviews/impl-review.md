# Implementation review: ultra-stable-e2e

Scope: full · Date: 2026-12-01 · Commits: 050c1b0, 9ce9459, 85835cf · Gates: typecheck ✓ lint ✓ test ✓ e2e ✓ (4/4 fresh runs, 4 workers)

## Verdict
Ready. Test code and the Playwright config only. Every check that read the page once now waits for the rendered state
through one of three shared helpers (`expectLayout`/`expectNoSidewaysScroll`, `sendFormAction`, `closeEntry`/
`sendAnswer`), the one order dependency between specs is a declared project dependency, and two races the plan did
not name (answer dialogs, the group form, the hint tooltip) were found by the runs and fixed the same way.

## Dimensions
| Dimension | Verdict | Findings |
|---|---|---|
| Plan adherence | PASS | 6-worker criterion replaced, recorded in Progress 1.4 |
| Scope | PASS | grouped-projects.spec.ts touched only after PR #228 merged, on its merged version |
| Progress honesty | PASS | every red local run is recorded with its cause |
| Correctness | PASS | a form is never sent twice: a press is repeated only when no action request was seen |
| Tests | PASS | no retries, no skipped test, no assertion loosened; the Done count waits for growth because two tests add to it |
| Security | PASS | no product code |

## Findings
None.

## Decisions (auto)
- The 6-worker run is not a criterion: on 4 cores it pushes unrelated tests past the 30 s budget; CI runs 2 and 4.
- No cause found in `@softure-ai/testing` or the SOFTURE design, so no issue filed.
