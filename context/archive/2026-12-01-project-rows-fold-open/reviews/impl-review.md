# Implementation review: project-rows-fold-open

Reviewed: the branch against plan.md @ 2026-12-01. Verdict: ready.
Findings: 0 critical, 0 warning, 1 suggestion.

## Lenses
| Lens | Result |
| --- | --- |
| Drift from the plan | PASS (one shared `FoldListRow`; overview only; no inbox file touched) |
| Correctness | PASS (badge words and tones unit-tested; links in the table; name and eye open the page; a click on the summary folds) |
| Tests | PASS (unit 1219/1219; e2e 31/31 on a production build, layout at 1280 and 390 px) |
| Honest Progress | PASS |
| Security | PASS (no server change) |

## Findings
- Suggestion: after the screenshot pass the doctor badge for a project without the job read "Doctor: no context-doctor
  job", too long for a badge; it now reads "No doctor job" / "Brak zadania doctor" and the full wording stays in the
  table. Applied.

## Decisions (auto)
- Rolling `FoldListRow` out to other lists is the coordinator's to schedule as roadmap items.
