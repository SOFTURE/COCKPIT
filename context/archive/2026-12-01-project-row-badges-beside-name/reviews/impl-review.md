# Implementation review: project-row-badges-beside-name

Reviewed: the branch against plan.md @ 2026-12-01. Verdict: ready.
Findings: 0 critical, 0 warning, 1 suggestion.

## Lenses
| Lens | Result |
| --- | --- |
| Drift from the plan | PASS (shared `FoldListRow` only; the overview sets the tones) |
| Correctness | PASS (badges on the name's line at 1280 px, under it at 390 px; toned values with `data-tone`) |
| Tests | PASS (unit; e2e 33/33 on a production build, layout checked at 1280 and 390 px) |
| Honest Progress | PASS |
| Security | PASS (no server change) |

## Findings
- Suggestion: a plain flex-wrap put the whole badge group on a new line under a long name; the badge group now grows
  into the room right of the name (`grow basis-64`) and wraps only below 16rem, with the name top-aligned. Applied.

## Decisions (auto)
- Unknown states (no wake routine, no active roadmap) are grey in the table as on the badges.
